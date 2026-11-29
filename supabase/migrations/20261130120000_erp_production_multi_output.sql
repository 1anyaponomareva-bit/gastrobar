-- Multi-output production (processing) + waste metadata.
-- OWNER GATE: do NOT apply to production until explicit SQL OK.
-- Safe for local PGlite / staging. Keeps single-output documents working.

alter table public.erp_documents
  add column if not exists cost_alloc_mode text,
  add column if not exists waste_qty numeric(18,6),
  add column if not exists waste_reason text;

do $$ begin
  if not exists (
    select 1 from pg_constraint where conname = 'erp_documents_cost_alloc_mode_chk'
  ) then
    alter table public.erp_documents
      add constraint erp_documents_cost_alloc_mode_chk
      check (cost_alloc_mode is null or cost_alloc_mode in ('mass', 'manual'));
  end if;
end $$;

alter table public.erp_document_lines
  add column if not exists line_kind text,
  add column if not exists cost_share_pct numeric(12,6);

-- Do not backfill posted lines: erp_document_lines_guard locks non-draft docs.
-- NULL line_kind is treated as 'input' everywhere (coalesce). New rows get default.
alter table public.erp_document_lines
  alter column line_kind set default 'input';

do $$ begin
  if not exists (
    select 1 from pg_constraint where conname = 'erp_document_lines_line_kind_chk'
  ) then
    alter table public.erp_document_lines
      add constraint erp_document_lines_line_kind_chk
      check (line_kind is null or line_kind in ('input', 'output'));
  end if;
end $$;

comment on column public.erp_documents.cost_alloc_mode is
  'Production: mass | manual cost split across output lines.';
comment on column public.erp_document_lines.line_kind is
  'Production: input (consume) or output (receive). Other doc types stay input.';
comment on column public.erp_document_lines.cost_share_pct is
  'Production output share of total input cost (0-100).';

create or replace function public.erp_lots_touch_output_est()
returns trigger
language plpgsql
as $$
declare
  v_type text;
  v_output uuid;
  v_is_output boolean := false;
begin
  if new.source_document_id is null or new.unit_cost is null then
    return new;
  end if;
  select doc_type, output_product_id into v_type, v_output
  from public.erp_documents where id = new.source_document_id;
  if v_type is distinct from 'production' then
    return new;
  end if;
  if v_output is not null and v_output = new.product_id then
    v_is_output := true;
  else
    select exists (
      select 1 from public.erp_document_lines
      where document_id = new.source_document_id
        and product_id = new.product_id
        and coalesce(line_kind, 'input') = 'output'
    ) into v_is_output;
  end if;
  if v_is_output then
    update public.erp_products
    set est_unit_cost = new.unit_cost, est_cost_source = 'receipt', est_cost_at = now()
    where id = new.product_id;
  end if;
  return new;
end;
$$;


create or replace function public.erp_save_document(p_doc jsonb, p_actor text)
returns uuid
language plpgsql
set timezone to 'Asia/Ho_Chi_Minh'
as $$
declare
  v_id uuid := nullif(p_doc->>'id', '')::uuid;
  v_type text := p_doc->>'doc_type';
  v_key uuid := nullif(p_doc->>'client_key', '')::uuid;
  v_reason uuid := nullif(p_doc->>'reason_id', '')::uuid;
  v_existing public.erp_documents;
  v_prefix text;
  v_line jsonb;
  v_dish jsonb;
  v_i integer := 0;
  v_counted boolean;
  v_qty numeric;
  v_tz text := public.erp_business_tz();
  v_date date;
  v_at timestamptz;
  v_has_moves boolean := false;
  v_pid uuid;
begin
  if v_id is null and v_key is not null then
    select id into v_id from public.erp_documents where client_key = v_key;
  end if;
  if v_id is not null then
    select * into v_existing from public.erp_documents where id = v_id for update;
    if not found then perform public.erp_raise('ERP_NOT_FOUND'); end if;
    if v_existing.status = 'posted' and v_key is not null and v_existing.client_key is not distinct from v_key then
      perform public.erp_raise('ERP_ALREADY_POSTED', v_existing.doc_no);
    end if;
    if v_existing.status <> 'draft' then perform public.erp_raise('ERP_DOCUMENT_LOCKED', v_existing.doc_no); end if;
    if p_doc ? 'lock_version' and (p_doc->>'lock_version')::integer <> v_existing.lock_version then
      perform public.erp_raise('ERP_STALE');
    end if;
    v_type := v_existing.doc_type;
  elsif v_type not in ('opening', 'receipt', 'transfer', 'writeoff', 'count', 'production') then
    perform public.erp_raise('ERP_INVALID', 'doc_type');
  end if;

  if v_reason is not null and to_regclass('public.erp_writeoff_reasons') is not null
     and (v_id is null or v_existing.reason_id is distinct from v_reason) then
    perform 1 from public.erp_writeoff_reasons where id = v_reason and archived_at is null;
    if not found then perform public.erp_raise('ERP_REASON_ARCHIVED'); end if;
  end if;

  if v_id is null then
    v_prefix := case v_type when 'opening' then 'OB' when 'receipt' then 'RC' when 'transfer' then 'TR'
                            when 'writeoff' then 'WO' when 'count' then 'IC' else 'PR' end;
    insert into public.erp_documents (doc_no, doc_type, client_key, created_by, updated_by)
    values (v_prefix || '-' || lpad(nextval('public.erp_document_no_seq')::text, 6, '0'), v_type, v_key, p_actor, p_actor)
    returning id into v_id;
  end if;

  v_at := coalesce(public.erp_parse_at(p_doc->>'occurred_at'), public.erp_parse_at(p_doc->>'counted_at'));
  v_date := coalesce(
    nullif(p_doc->>'doc_date', '')::date,
    (v_at at time zone v_tz)::date,
    public.erp_business_today()
  );
  v_at := coalesce(v_at, v_date::timestamp at time zone v_tz);

  update public.erp_documents set
    doc_date = v_date,
    occurred_at = v_at,
    counted_at = case when v_type = 'count' then v_at else counted_at end,
    doc_time = coalesce(nullif(p_doc->>'doc_time', '')::time, (v_at at time zone v_tz)::time, doc_time),
    reason_id = v_reason,
    count_kind = case when v_type = 'count' then coalesce(nullif(p_doc->>'count_kind', ''), count_kind, 'partial') else count_kind end,
    count_scope = case when v_type = 'count' then coalesce(p_doc->'count_scope', count_scope) else count_scope end,
    accept_stale = coalesce((p_doc->>'accept_stale')::boolean, accept_stale),
    correction_of = coalesce(nullif(p_doc->>'correction_of', '')::uuid, correction_of),
    warehouse_id = nullif(p_doc->>'warehouse_id', '')::uuid,
    target_warehouse_id = nullif(p_doc->>'target_warehouse_id', '')::uuid,
    supplier_id = nullif(p_doc->>'supplier_id', '')::uuid,
    reason = nullif(btrim(p_doc->>'reason'), ''),
    comment = nullif(btrim(p_doc->>'comment'), ''),
    prices_include_vat = coalesce((p_doc->>'prices_include_vat')::boolean, false),
    supplier_tax_code = case when p_doc ? 'supplier_tax_code' then nullif(btrim(p_doc->>'supplier_tax_code'), '') else supplier_tax_code end,
    vat_invoice_number = case when p_doc ? 'vat_invoice_number' then nullif(btrim(p_doc->>'vat_invoice_number'), '') else vat_invoice_number end,
    vat_invoice_serial = case when p_doc ? 'vat_invoice_serial' then nullif(btrim(p_doc->>'vat_invoice_serial'), '') else vat_invoice_serial end,
    vat_invoice_date = case when p_doc ? 'vat_invoice_date' then nullif(p_doc->>'vat_invoice_date', '')::date else vat_invoice_date end,
    invoice_attachment_url = case when p_doc ? 'invoice_attachment_url' then nullif(btrim(p_doc->>'invoice_attachment_url'), '') else invoice_attachment_url end,
    vat_verification_status = case when p_doc ? 'vat_verification_status' then nullif(btrim(p_doc->>'vat_verification_status'), '') else vat_verification_status end,
    payment_status = case when p_doc ? 'payment_status' then nullif(btrim(p_doc->>'payment_status'), '') else payment_status end,
    recipe_id = nullif(p_doc->>'recipe_id', '')::uuid,
    output_product_id = nullif(p_doc->>'output_product_id', '')::uuid,
    plan_output_qty = nullif(p_doc->>'plan_output_qty', '')::numeric,
    output_qty = nullif(p_doc->>'output_qty', '')::numeric,
    output_pieces = nullif(p_doc->>'output_pieces', '')::integer,
    output_weight_kg = nullif(p_doc->>'output_weight_kg', '')::numeric,
    cost_alloc_mode = case when p_doc ? 'cost_alloc_mode' then nullif(btrim(p_doc->>'cost_alloc_mode'), '') else cost_alloc_mode end,
    waste_qty = case when p_doc ? 'waste_qty' then nullif(p_doc->>'waste_qty', '')::numeric else waste_qty end,
    waste_reason = case when p_doc ? 'waste_reason' then nullif(btrim(p_doc->>'waste_reason'), '') else waste_reason end,
    batch_no = nullif(btrim(p_doc->>'batch_no'), ''),
    expires_at = nullif(p_doc->>'expires_at', '')::date,
    responsible = nullif(btrim(p_doc->>'responsible'), ''),
    lock_version = lock_version + 1,
    updated_by = p_actor
  where id = v_id;

  select exists (select 1 from public.erp_movements where document_id = v_id) into v_has_moves;
  if not v_has_moves then
    delete from public.erp_document_lines where document_id = v_id;
  end if;
  for v_line in select * from jsonb_array_elements(coalesce(p_doc->'lines', '[]'::jsonb))
  loop
    v_i := v_i + 1;
    if v_type = 'count' then
      if v_line ? 'counted' then
        v_counted := coalesce((v_line->>'counted')::boolean, false);
      elsif v_line ? 'fact_qty' then
        v_counted := nullif(v_line->>'fact_qty', '') is not null;
      elsif v_line ? 'qty' then
        v_counted := true;
      else
        v_counted := false;
      end if;
      v_qty := case
        when v_line ? 'fact_qty' then coalesce(nullif(v_line->>'fact_qty', '')::numeric, 0)
        else coalesce(nullif(v_line->>'qty', '')::numeric, 0)
      end;
    else
      v_counted := true;
      v_qty := coalesce(nullif(v_line->>'qty', '')::numeric, 0);
    end if;
    v_pid := (v_line->>'product_id')::uuid;
    if v_has_moves then
      update public.erp_document_lines set
        line_no = v_i, qty = v_qty, counted = v_counted,
        planned_qty = nullif(v_line->>'planned_qty', '')::numeric,
        pack_id = nullif(v_line->>'pack_id', '')::uuid,
        pack_qty = nullif(v_line->>'pack_qty', '')::numeric,
        unit_price = nullif(v_line->>'unit_price', '')::numeric,
        vat_rate = nullif(v_line->>'vat_rate', '')::numeric,
        vat_included = case when v_line ? 'vat_included' then (v_line->>'vat_included')::boolean else vat_included end,
        vat_deduction_status = case when v_line ? 'vat_deduction_status' then nullif(v_line->>'vat_deduction_status', '') else vat_deduction_status end,
        deductible_vat_pct = case when v_line ? 'deductible_vat_pct' then nullif(v_line->>'deductible_vat_pct', '')::numeric else deductible_vat_pct end,
        batch_no = nullif(btrim(v_line->>'batch_no'), ''),
        expires_at = nullif(v_line->>'expires_at', '')::date,
        reason = nullif(btrim(v_line->>'reason'), ''),
        count_mode = nullif(v_line->>'count_mode', ''),
        line_kind = coalesce(nullif(v_line->>'line_kind', ''), line_kind, 'input'),
        cost_share_pct = case when v_line ? 'cost_share_pct' then nullif(v_line->>'cost_share_pct', '')::numeric else cost_share_pct end
      where document_id = v_id and product_id = v_pid;
      if not found then
        insert into public.erp_document_lines (document_id, line_no, product_id, qty, counted, planned_qty, pack_id, pack_qty,
                                               unit_price, vat_rate, vat_included, vat_deduction_status, deductible_vat_pct,
                                               batch_no, expires_at, reason, count_mode, line_kind, cost_share_pct)
        values (v_id, v_i, v_pid, v_qty, v_counted,
                nullif(v_line->>'planned_qty', '')::numeric, nullif(v_line->>'pack_id', '')::uuid,
                nullif(v_line->>'pack_qty', '')::numeric, nullif(v_line->>'unit_price', '')::numeric,
                nullif(v_line->>'vat_rate', '')::numeric,
                case when v_line ? 'vat_included' then (v_line->>'vat_included')::boolean else null end,
                coalesce(nullif(v_line->>'vat_deduction_status', ''), case when v_type = 'receipt' then 'pending' else null end),
                nullif(v_line->>'deductible_vat_pct', '')::numeric,
                nullif(btrim(v_line->>'batch_no'), ''),
                nullif(v_line->>'expires_at', '')::date, nullif(btrim(v_line->>'reason'), ''),
                nullif(v_line->>'count_mode', ''),
                coalesce(nullif(v_line->>'line_kind', ''), 'input'),
                nullif(v_line->>'cost_share_pct', '')::numeric);
      end if;
    else
      insert into public.erp_document_lines (document_id, line_no, product_id, qty, counted, planned_qty, pack_id, pack_qty,
                                             unit_price, vat_rate, vat_included, vat_deduction_status, deductible_vat_pct,
                                             batch_no, expires_at, reason, count_mode, line_kind, cost_share_pct)
      values (v_id, v_i, v_pid, v_qty, v_counted,
              nullif(v_line->>'planned_qty', '')::numeric, nullif(v_line->>'pack_id', '')::uuid,
              nullif(v_line->>'pack_qty', '')::numeric, nullif(v_line->>'unit_price', '')::numeric,
              nullif(v_line->>'vat_rate', '')::numeric,
              case when v_line ? 'vat_included' then (v_line->>'vat_included')::boolean else null end,
              coalesce(nullif(v_line->>'vat_deduction_status', ''), case when v_type = 'receipt' then 'pending' else null end),
              nullif(v_line->>'deductible_vat_pct', '')::numeric,
              nullif(btrim(v_line->>'batch_no'), ''),
              nullif(v_line->>'expires_at', '')::date, nullif(btrim(v_line->>'reason'), ''),
              nullif(v_line->>'count_mode', ''),
              coalesce(nullif(v_line->>'line_kind', ''), 'input'),
              nullif(v_line->>'cost_share_pct', '')::numeric);
    end if;
  end loop;

  if v_type = 'count' then
    delete from public.erp_count_dish_lines where document_id = v_id;
    for v_dish in select * from jsonb_array_elements(coalesce(p_doc->'dish_lines', '[]'::jsonb))
    loop
      insert into public.erp_count_dish_lines (document_id, dish_id, counted, qty)
      values (
        v_id, (v_dish->>'dish_id')::uuid,
        coalesce((v_dish->>'counted')::boolean, nullif(v_dish->>'qty', '') is not null),
        coalesce(nullif(v_dish->>'qty', '')::numeric, 0)
      )
      on conflict (document_id, dish_id) do update set counted = excluded.counted, qty = excluded.qty;
    end loop;
    perform public.erp_count_rebuild_components(v_id);
    perform public.erp_count_sync(v_id, coalesce((p_doc->>'rebuild_lines')::boolean, false));
  end if;

  if v_type = 'receipt' and p_doc ? 'acquisition_costs' then
    perform public.erp_save_document_acquisition_costs(v_id, p_doc->'acquisition_costs');
  end if;
  perform public.erp_apply_receipt_supplier(v_id);
  perform public.erp_audit(p_actor, 'document', v_id, 'save');
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Post: allocate acquisition, write lot tax snapshots, effective FIFO unit_cost
-- ---------------------------------------------------------------------------

create or replace function public.erp_post_document(p_id uuid, p_actor text)
returns jsonb
language plpgsql
as $$
declare
  v_doc public.erp_documents;
  v_settings public.erp_settings;
  v_line public.erp_document_lines;
  v_product public.erp_products;
  v_out public.erp_products;
  v_taken record;
  v_now timestamptz := now();
  v_qty numeric;
  v_net numeric;
  v_vat numeric;
  v_gross numeric;
  v_rate numeric;
  v_unit_cost numeric;
  v_line_cost numeric;
  v_line_known boolean;
  v_total numeric := 0;
  v_known boolean := true;
  v_current numeric;
  v_diff numeric;
  v_lines integer := 0;
  v_batch text;
  v_expires date;
  v_at timestamptz;
  v_status text;
  v_eff numeric;
  v_ded numeric;
  v_nonded numeric;
  v_pending numeric;
  v_acq numeric;
  v_acq_total numeric := 0;
  v_net_sum numeric := 0;
  v_snapshot jsonb;
  v_include boolean;
  v_line_rec record;
  v_out_line public.erp_document_lines;
  v_out_count integer := 0;
  v_share_sum numeric := 0;
  v_assigned numeric := 0;
  v_share numeric;
  v_i integer := 0;
begin
  select * into v_doc from public.erp_documents where id = p_id for update;
  if not found then perform public.erp_raise('ERP_NOT_FOUND'); end if;
  if v_doc.doc_type = 'count' then
    return public.erp_post_count(p_id, p_actor);
  end if;
  if v_doc.status = 'posted' then perform public.erp_raise('ERP_ALREADY_POSTED', v_doc.doc_no); end if;
  if v_doc.status <> 'draft' then perform public.erp_raise('ERP_DOCUMENT_LOCKED', v_doc.doc_no); end if;
  select * into v_settings from public.erp_settings where id = 1;
  v_at := coalesce(v_doc.occurred_at, v_doc.doc_date::timestamp at time zone public.erp_business_tz(), v_now);

  perform public.erp_check_warehouse(v_doc.warehouse_id, 'warehouse');
  if v_doc.doc_type in ('transfer', 'production') then
    perform public.erp_check_warehouse(v_doc.target_warehouse_id, 'target_warehouse');
  end if;
  if v_doc.doc_type = 'transfer' and v_doc.warehouse_id = v_doc.target_warehouse_id then
    perform public.erp_raise('ERP_SAME_WAREHOUSE');
  end if;
  if v_doc.doc_type = 'production' then
    select count(*) into v_out_count
    from public.erp_document_lines
    where document_id = p_id and coalesce(line_kind, 'input') = 'output' and qty > 0 and product_id is not null;
    if v_out_count = 0 then
      if v_doc.output_product_id is null then perform public.erp_raise('ERP_INVALID', 'output_product_id'); end if;
      if v_doc.output_qty is null or v_doc.output_qty <= 0 then perform public.erp_raise('ERP_INVALID', 'output_qty'); end if;
      v_out := public.erp_check_product(v_doc.output_product_id);
    else
      if v_doc.output_product_id is not null then
        v_out := public.erp_check_product(v_doc.output_product_id);
      else
        select p.* into v_out
        from public.erp_document_lines l
        join public.erp_products p on p.id = l.product_id
        where l.document_id = p_id and coalesce(l.line_kind, 'input') = 'output' and l.qty > 0
        order by l.line_no
        limit 1;
      end if;
    end if;
  end if;

  -- Phase 8C: allocate document acquisition inventory amounts by line net weight (receipt only)
  if v_doc.doc_type = 'receipt' and coalesce(v_settings.input_vat_enabled, false) then
    select coalesce(sum(inventory_amount), 0) into v_acq_total
    from public.erp_document_acquisition_costs where document_id = p_id;
    if v_acq_total > 0 then
      v_net_sum := 0;
      for v_line_rec in
        select id, qty, unit_price, vat_rate, vat_included, vat_deduction_status, deductible_vat_pct, product_id
        from public.erp_document_lines where document_id = p_id
      loop
        if v_line_rec.unit_price is null or v_line_rec.qty is null or v_line_rec.qty <= 0 then continue; end if;
        v_rate := coalesce(v_line_rec.vat_rate, public.erp_effective_input_vat_rate(v_line_rec.product_id), 8);
        v_include := coalesce(v_line_rec.vat_included, v_doc.prices_include_vat);
        if v_include then
          v_gross := round(v_line_rec.qty * v_line_rec.unit_price, 4);
          v_net := round(v_gross / (1 + v_rate / 100), 4);
        else
          v_net := round(v_line_rec.qty * v_line_rec.unit_price, 4);
        end if;
        v_net_sum := v_net_sum + v_net;
        update public.erp_document_lines set allocated_acquisition_cost = v_net where id = v_line_rec.id; -- temp store net
      end loop;
      if v_net_sum > 0 then
        for v_line_rec in select id, allocated_acquisition_cost as line_net from public.erp_document_lines where document_id = p_id
        loop
          update public.erp_document_lines set
            allocated_acquisition_cost = case
              when coalesce(v_line_rec.line_net, 0) > 0
                then round(v_acq_total * v_line_rec.line_net / v_net_sum, 4)
              else 0
            end
          where id = v_line_rec.id;
        end loop;
        -- Fix rounding drift on last positive line
        select coalesce(sum(allocated_acquisition_cost), 0) into v_acq from public.erp_document_lines where document_id = p_id;
        if v_acq is distinct from v_acq_total then
          update public.erp_document_lines set
            allocated_acquisition_cost = allocated_acquisition_cost + (v_acq_total - v_acq)
          where id = (
            select id from public.erp_document_lines
            where document_id = p_id and coalesce(allocated_acquisition_cost, 0) > 0
            order by line_no desc limit 1
          );
        end if;
      end if;
    else
      update public.erp_document_lines set allocated_acquisition_cost = 0 where document_id = p_id;
    end if;
  end if;

  for v_line in select * from public.erp_document_lines where document_id = p_id order by line_no for update
  loop
    v_lines := v_lines + 1;
    v_product := public.erp_check_product(v_line.product_id);
    v_qty := v_line.qty;
    v_line_cost := 0;
    v_line_known := true;
    v_net := null; v_vat := null; v_gross := null; v_current := null; v_diff := null;
    v_ded := null; v_nonded := null; v_pending := null; v_acq := null; v_eff := null; v_snapshot := null;

    if v_doc.doc_type in ('opening', 'receipt') then
      if v_qty <= 0 then perform public.erp_raise('ERP_INVALID_QTY', v_product.name_en); end if;
      if v_line.unit_price is null then
        v_unit_cost := null;
      else
        v_rate := coalesce(v_line.vat_rate, public.erp_effective_input_vat_rate(v_line.product_id), 8);
        v_include := coalesce(v_line.vat_included, v_doc.prices_include_vat);
        if v_settings.input_vat_enabled and v_doc.doc_type = 'receipt' then
          if v_include then
            v_gross := round(v_qty * v_line.unit_price, 4);
            v_net := round(v_gross / (1 + v_rate / 100), 4);
          else
            v_net := round(v_qty * v_line.unit_price, 4);
            v_gross := round(v_net * (1 + v_rate / 100), 4);
          end if;
          v_vat := v_gross - v_net;
          v_status := coalesce(nullif(v_line.vat_deduction_status, ''), 'pending');
          select s.deductible, s.non_deductible, s.pending
            into v_ded, v_nonded, v_pending
          from public.erp_split_purchase_vat(v_vat, v_status, v_line.deductible_vat_pct) s;
          v_acq := coalesce(v_line.allocated_acquisition_cost, 0);
          v_eff := public.erp_effective_inventory_cost(v_net, v_vat, v_status, v_line.deductible_vat_pct, v_acq);
          v_unit_cost := v_eff / v_qty;
          v_line_cost := v_eff;
          v_snapshot := jsonb_build_object(
            'base_unit', v_product.base_unit,
            'original_net_cost', v_net,
            'original_vat_amount', v_vat,
            'original_gross_cost', v_gross,
            'vat_rate_snapshot', v_rate,
            'vat_deduction_status', v_status,
            'deductible_vat_amount', v_ded,
            'non_deductible_vat_amount', v_nonded,
            'pending_vat_amount', v_pending,
            'allocated_acquisition_cost', v_acq,
            'effective_inventory_cost', v_eff,
            'tax_status_known', true
          );
        else
          v_net := round(v_qty * v_line.unit_price, 4);
          v_gross := v_net;
          v_vat := 0;
          v_unit_cost := v_net / v_qty;
          v_line_cost := v_net;
          v_eff := v_net;
          v_ded := 0; v_nonded := 0;
        end if;
      end if;
      perform public.erp_receive_lot(p_id, v_line.id, v_product.id, v_doc.warehouse_id, v_qty, v_unit_cost,
                                     coalesce(v_line.batch_no, v_doc.doc_no), v_line.expires_at, v_at, null, p_actor,
                                     v_snapshot);
      v_line_known := v_unit_cost is not null;
      if v_doc.doc_type = 'receipt' and v_unit_cost is not null then
        update public.erp_products
        set est_unit_cost = v_unit_cost, est_cost_source = 'receipt', est_cost_at = v_now, updated_by = p_actor
        where id = v_product.id;
      end if;

    elsif v_doc.doc_type in ('transfer', 'writeoff', 'production') then
      if v_doc.doc_type = 'production' and coalesce(v_line.line_kind, 'input') = 'output' then
        continue;
      end if;
      if v_qty <= 0 then
        if v_doc.doc_type = 'production' then continue; end if;
        perform public.erp_raise('ERP_INVALID_QTY', v_product.name_en);
      end if;
      for v_taken in select * from public.erp_consume(p_id, v_line.id, v_product.id, v_doc.warehouse_id, v_qty, p_actor)
      loop
        if v_taken.unit_cost is null then v_line_known := false;
        else v_line_cost := v_line_cost + v_taken.qty * v_taken.unit_cost; end if;
        if v_doc.doc_type = 'transfer' then
          perform public.erp_receive_lot(p_id, v_line.id, v_product.id, v_doc.target_warehouse_id, v_taken.qty,
                                         v_taken.unit_cost, v_taken.batch_no, v_taken.expires_at,
                                         v_taken.received_at, v_taken.origin_lot_id, p_actor);
        end if;
      end loop;
    end if;

    v_line_cost := round(v_line_cost, 4);
    update public.erp_document_lines set
      net_amount = v_net, vat_amount = v_vat, gross_amount = v_gross,
      net_unit_price = case when v_net is not null and v_qty > 0 then round(v_net / v_qty, 6) else null end,
      gross_unit_price = case when v_gross is not null and v_qty > 0 then round(v_gross / v_qty, 6) else null end,
      deductible_vat_amount = v_ded,
      non_deductible_vat_amount = v_nonded,
      pending_vat_amount = v_pending,
      allocated_acquisition_cost = coalesce(v_acq, allocated_acquisition_cost),
      effective_inventory_cost = coalesce(v_eff, case when v_line_known then v_line_cost else null end),
      vat_deduction_status = coalesce(vat_deduction_status, case when v_doc.doc_type = 'receipt' then 'pending' else vat_deduction_status end),
      system_qty = v_current, diff_qty = v_diff,
      cost_amount = case when v_line_known then v_line_cost else null end,
      unit_cost = case when v_line_known and v_qty > 0 then round(v_line_cost / v_qty, 6) else null end,
      cost_known = v_line_known
    where id = v_line.id;

    if v_line_known then v_total := v_total + v_line_cost; else v_known := false; end if;
  end loop;

  if v_lines = 0 then perform public.erp_raise('ERP_EMPTY_DOCUMENT', v_doc.doc_no); end if;
  if v_doc.doc_type = 'production' and not exists (
    select 1 from public.erp_document_lines
    where document_id = p_id and qty > 0 and coalesce(line_kind, 'input') = 'input'
  ) then
    perform public.erp_raise('ERP_EMPTY_DOCUMENT', v_doc.doc_no);
  end if;

  if v_doc.doc_type = 'production' then
    v_batch := coalesce(v_doc.batch_no, v_doc.doc_no);
    select count(*) into v_out_count
    from public.erp_document_lines
    where document_id = p_id and coalesce(line_kind, 'input') = 'output' and qty > 0 and product_id is not null;

    if v_out_count = 0 then
      v_expires := coalesce(v_doc.expires_at,
                            case when v_out.shelf_life_days is null then null else v_doc.doc_date + v_out.shelf_life_days end);
      v_unit_cost := case when v_known then round(v_total / v_doc.output_qty, 6) else null end;
      perform public.erp_receive_lot(p_id, null, v_out.id, v_doc.target_warehouse_id, v_doc.output_qty, v_unit_cost,
                                     v_batch, v_expires, v_at, null, p_actor);
      update public.erp_documents set output_unit_cost = v_unit_cost, batch_no = v_batch, expires_at = v_expires
      where id = p_id;
    else
      select coalesce(sum(coalesce(cost_share_pct, 0)), 0) into v_share_sum
      from public.erp_document_lines
      where document_id = p_id and coalesce(line_kind, 'input') = 'output' and qty > 0;
      if v_share_sum <= 0 then
        update public.erp_document_lines l
        set cost_share_pct = round(100.0 / v_out_count, 6)
        where document_id = p_id and coalesce(line_kind, 'input') = 'output' and qty > 0;
        with ordered as (
          select id, row_number() over (order by line_no) as rn
          from public.erp_document_lines
          where document_id = p_id and coalesce(line_kind, 'input') = 'output' and qty > 0
        )
        update public.erp_document_lines l
        set cost_share_pct = round(
          100 - coalesce((
            select sum(cost_share_pct) from public.erp_document_lines x
            where x.document_id = p_id and coalesce(x.line_kind,'input')='output' and x.qty > 0 and x.id <> l.id
          ), 0), 6)
        from ordered o where l.id = o.id and o.rn = v_out_count;
      elsif abs(v_share_sum - 100) > 0.05 then
        perform public.erp_raise('ERP_INVALID', 'cost_share_pct');
      end if;

      v_assigned := 0;
      v_i := 0;
      for v_out_line in
        select * from public.erp_document_lines
        where document_id = p_id and coalesce(line_kind, 'input') = 'output' and qty > 0
        order by line_no
        for update
      loop
        v_i := v_i + 1;
        v_product := public.erp_check_product(v_out_line.product_id);
        v_share := coalesce(v_out_line.cost_share_pct, 0);
        if v_known then
          if v_i = v_out_count then
            v_line_cost := round(v_total - v_assigned, 4);
          else
            v_line_cost := round(v_total * v_share / 100.0, 4);
            v_assigned := v_assigned + v_line_cost;
          end if;
          v_unit_cost := case when v_out_line.qty > 0 then round(v_line_cost / v_out_line.qty, 6) else null end;
          v_line_known := true;
        else
          v_line_cost := null;
          v_unit_cost := null;
          v_line_known := false;
        end if;
        v_expires := coalesce(v_doc.expires_at,
                              case when v_product.shelf_life_days is null then null else v_doc.doc_date + v_product.shelf_life_days end);
        perform public.erp_receive_lot(p_id, v_out_line.id, v_product.id, v_doc.target_warehouse_id, v_out_line.qty, v_unit_cost,
                                       v_batch, v_expires, v_at, null, p_actor);
        update public.erp_document_lines set
          cost_amount = v_line_cost,
          unit_cost = v_unit_cost,
          cost_known = v_line_known,
          cost_share_pct = v_share
        where id = v_out_line.id;
      end loop;

      select * into v_out_line
      from public.erp_document_lines
      where document_id = p_id and coalesce(line_kind, 'input') = 'output' and qty > 0
      order by line_no limit 1;
      update public.erp_documents set
        output_product_id = coalesce(output_product_id, v_out_line.product_id),
        output_qty = coalesce(output_qty, v_out_line.qty),
        plan_output_qty = coalesce(plan_output_qty, v_out_line.qty),
        output_unit_cost = v_out_line.unit_cost,
        batch_no = v_batch,
        expires_at = coalesce(expires_at, v_expires)
      where id = p_id;
    end if;
  end if;

  -- Missing invoice does not block posting; mark verification missing when empty.
  update public.erp_documents set
    status = 'posted', posted_at = v_now, posted_by = p_actor,
    occurred_at = coalesce(occurred_at, v_at),
    total_cost = case when v_known then round(v_total, 4) else null end,
    cost_known = v_known,
    vat_verification_status = case
      when doc_type = 'receipt' and vat_verification_status is null
           and vat_invoice_number is null then 'missing'
      else vat_verification_status
    end
  where id = p_id;

  perform public.erp_audit(p_actor, 'document', p_id, 'post', null,
    jsonb_build_object('doc_no', v_doc.doc_no, 'total_cost', case when v_known then v_total end, 'cost_known', v_known));
  return jsonb_build_object('id', p_id, 'doc_no', v_doc.doc_no, 'total_cost',
                            case when v_known then round(v_total, 4) end, 'cost_known', v_known);
end;
$$;


do $$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in (
      'erp_save_document', 'erp_post_document', 'erp_lots_touch_output_est'
    )
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
    execute format('grant execute on function %s to service_role', r.sig);
  end loop;
end;
$$;
