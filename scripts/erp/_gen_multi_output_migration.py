from pathlib import Path

post = Path("scripts/erp/_post_document_base.sql").read_text(encoding="utf-8")
save = Path("scripts/erp/_save_document_base.sql").read_text(encoding="utf-8")

if "cost_alloc_mode" not in save:
    save = save.replace(
        "output_weight_kg = nullif(p_doc->>'output_weight_kg', '')::numeric,\n    batch_no = nullif(btrim(p_doc->>'batch_no'), ''),",
        "output_weight_kg = nullif(p_doc->>'output_weight_kg', '')::numeric,\n"
        "    cost_alloc_mode = case when p_doc ? 'cost_alloc_mode' then nullif(btrim(p_doc->>'cost_alloc_mode'), '') else cost_alloc_mode end,\n"
        "    waste_qty = case when p_doc ? 'waste_qty' then nullif(p_doc->>'waste_qty', '')::numeric else waste_qty end,\n"
        "    waste_reason = case when p_doc ? 'waste_reason' then nullif(btrim(p_doc->>'waste_reason'), '') else waste_reason end,\n"
        "    batch_no = nullif(btrim(p_doc->>'batch_no'), ''),",
    )

old_cols = (
    "insert into public.erp_document_lines (document_id, line_no, product_id, qty, counted, planned_qty, pack_id, pack_qty,\n"
    "                                               unit_price, vat_rate, vat_included, vat_deduction_status, deductible_vat_pct,\n"
    "                                               batch_no, expires_at, reason, count_mode)"
)
new_cols = (
    "insert into public.erp_document_lines (document_id, line_no, product_id, qty, counted, planned_qty, pack_id, pack_qty,\n"
    "                                               unit_price, vat_rate, vat_included, vat_deduction_status, deductible_vat_pct,\n"
    "                                               batch_no, expires_at, reason, count_mode, line_kind, cost_share_pct)"
)
save = save.replace(old_cols, new_cols)

old_cols2 = (
    "insert into public.erp_document_lines (document_id, line_no, product_id, qty, counted, planned_qty, pack_id, pack_qty,\n"
    "                                             unit_price, vat_rate, vat_included, vat_deduction_status, deductible_vat_pct,\n"
    "                                             batch_no, expires_at, reason, count_mode)"
)
new_cols2 = (
    "insert into public.erp_document_lines (document_id, line_no, product_id, qty, counted, planned_qty, pack_id, pack_qty,\n"
    "                                             unit_price, vat_rate, vat_included, vat_deduction_status, deductible_vat_pct,\n"
    "                                             batch_no, expires_at, reason, count_mode, line_kind, cost_share_pct)"
)
save = save.replace(old_cols2, new_cols2)

old_vals = """values (v_id, v_i, v_pid, v_qty, v_counted,
                nullif(v_line->>'planned_qty', '')::numeric, nullif(v_line->>'pack_id', '')::uuid,
                nullif(v_line->>'pack_qty', '')::numeric, nullif(v_line->>'unit_price', '')::numeric,
                nullif(v_line->>'vat_rate', '')::numeric,
                case when v_line ? 'vat_included' then (v_line->>'vat_included')::boolean else null end,
                coalesce(nullif(v_line->>'vat_deduction_status', ''), case when v_type = 'receipt' then 'pending' else null end),
                nullif(v_line->>'deductible_vat_pct', '')::numeric,
                nullif(btrim(v_line->>'batch_no'), ''),
                nullif(v_line->>'expires_at', '')::date, nullif(btrim(v_line->>'reason'), ''),
                nullif(v_line->>'count_mode', ''));"""

new_vals = """values (v_id, v_i, v_pid, v_qty, v_counted,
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
                nullif(v_line->>'cost_share_pct', '')::numeric);"""

print("vals count", save.count(old_vals))
save2 = save.replace(old_vals, new_vals)
old_vals_b = old_vals.replace("\n                ", "\n              ")
new_vals_b = new_vals.replace("\n                ", "\n              ")
save2 = save2.replace(old_vals_b, new_vals_b)
print("after replace inserts with line_kind", save2.count("line_kind"))

save2 = save2.replace(
    """      update public.erp_document_lines set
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
        count_mode = nullif(v_line->>'count_mode', '')
      where document_id = v_id and product_id = v_pid;""",
    """      update public.erp_document_lines set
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
      where document_id = v_id and product_id = v_pid;""",
)

post = post.replace(
    """  v_include boolean;
  v_line_rec record;
begin""",
    """  v_include boolean;
  v_line_rec record;
  v_out_line public.erp_document_lines;
  v_out_count integer := 0;
  v_share_sum numeric := 0;
  v_assigned numeric := 0;
  v_share numeric;
  v_i integer := 0;
begin""",
)

old_prod_check = """  if v_doc.doc_type = 'production' then
    if v_doc.output_product_id is null then perform public.erp_raise('ERP_INVALID', 'output_product_id'); end if;
    if v_doc.output_qty is null or v_doc.output_qty <= 0 then perform public.erp_raise('ERP_INVALID', 'output_qty'); end if;
    v_out := public.erp_check_product(v_doc.output_product_id);
  end if;"""

new_prod_check = """  if v_doc.doc_type = 'production' then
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
  end if;"""

if old_prod_check not in post:
    raise SystemExit("prod check not found")
post = post.replace(old_prod_check, new_prod_check)

old_consume = """    elsif v_doc.doc_type in ('transfer', 'writeoff', 'production') then
      if v_qty <= 0 then
        if v_doc.doc_type = 'production' then continue; end if;
        perform public.erp_raise('ERP_INVALID_QTY', v_product.name_en);
      end if;"""

new_consume = """    elsif v_doc.doc_type in ('transfer', 'writeoff', 'production') then
      if v_doc.doc_type = 'production' and coalesce(v_line.line_kind, 'input') = 'output' then
        continue;
      end if;
      if v_qty <= 0 then
        if v_doc.doc_type = 'production' then continue; end if;
        perform public.erp_raise('ERP_INVALID_QTY', v_product.name_en);
      end if;"""

if old_consume not in post:
    raise SystemExit("consume block not found")
post = post.replace(old_consume, new_consume)

old_empty = """  if v_doc.doc_type = 'production' and not exists (
    select 1 from public.erp_document_lines where document_id = p_id and qty > 0
  ) then
    perform public.erp_raise('ERP_EMPTY_DOCUMENT', v_doc.doc_no);
  end if;"""

new_empty = """  if v_doc.doc_type = 'production' and not exists (
    select 1 from public.erp_document_lines
    where document_id = p_id and qty > 0 and coalesce(line_kind, 'input') = 'input'
  ) then
    perform public.erp_raise('ERP_EMPTY_DOCUMENT', v_doc.doc_no);
  end if;"""
post = post.replace(old_empty, new_empty)

old_receive = """  if v_doc.doc_type = 'production' then
    v_batch := coalesce(v_doc.batch_no, v_doc.doc_no);
    v_expires := coalesce(v_doc.expires_at,
                          case when v_out.shelf_life_days is null then null else v_doc.doc_date + v_out.shelf_life_days end);
    v_unit_cost := case when v_known then round(v_total / v_doc.output_qty, 6) else null end;
    perform public.erp_receive_lot(p_id, null, v_out.id, v_doc.target_warehouse_id, v_doc.output_qty, v_unit_cost,
                                   v_batch, v_expires, v_at, null, p_actor);
    update public.erp_documents set output_unit_cost = v_unit_cost, batch_no = v_batch, expires_at = v_expires
    where id = p_id;
  end if;"""

new_receive = """  if v_doc.doc_type = 'production' then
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
  end if;"""

if old_receive not in post:
    raise SystemExit("receive block not found")
post = post.replace(old_receive, new_receive)

header = """-- Multi-output production (processing) + waste metadata.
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

"""

footer = """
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
"""

out = header + "\n" + save2 + "\n" + post + "\n" + footer
path = Path("supabase/migrations/20261130120000_erp_production_multi_output.sql")
path.write_text(out, encoding="utf-8")
print("wrote", path, "bytes", len(out))
print("save has cost_alloc_mode", "cost_alloc_mode" in save2)
print("post has multi", "v_out_count" in post)
