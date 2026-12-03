-- Phase E: preference modifiers are audit-only (no stock lines) in erp_sales_bom_explode.
-- Requires R3 sales BOM (20261127131000). Safe no-op when that RPC is absent (localDb without R3).
-- NOT applied to production until explicit owner OK.

do $$
begin
  if to_regprocedure('public.erp_sales_bom_explode(uuid, numeric, jsonb, uuid[], timestamptz)') is null then
    raise notice 'erp_sales_bom_explode missing — skip preference patch (apply R3 sales BOM first)';
    return;
  end if;

  execute $fn$
create or replace function public.erp_sales_bom_explode(
  p_dish_id uuid,
  p_qty numeric,
  p_modifiers jsonb default '[]'::jsonb,
  p_prep_product_ids uuid[] default '{}',
  p_at timestamptz default now()
)
returns jsonb
language plpgsql
stable
as $body$
declare
  v_lines jsonb := '[]'::jsonb;
  v_warn jsonb := '[]'::jsonb;
  v_status text := 'complete';
  v_row record;
  v_mod jsonb;
  v_map public.erp_modifier_product_maps%rowtype;
  v_pid uuid;
  v_qty numeric;
  v_from uuid;
  v_to uuid;
  v_op text;
  v_ext text;
  v_name text;
  v_agg jsonb;
  v_has_prep boolean := coalesce(array_length(p_prep_product_ids, 1), 0) > 0;
  v_prep uuid;
  v_pack record;
begin
  if p_qty is null or p_qty <= 0 then
    perform public.erp_raise('ERP_INVALID', 'qty');
  end if;
  if p_dish_id is null then
    perform public.erp_raise('ERP_INVALID', 'dish_id');
  end if;
  if not exists (select 1 from public.erp_dishes where id = p_dish_id) then
    perform public.erp_raise('ERP_RECIPE_MISSING', 'dish');
  end if;
  if not exists (select 1 from public.erp_dish_lines where dish_id = p_dish_id) then
    perform public.erp_raise('ERP_RECIPE_MISSING', p_dish_id::text);
  end if;

  if v_has_prep then
    foreach v_prep in array p_prep_product_ids
    loop
      if v_prep is null then continue; end if;
      v_lines := v_lines || jsonb_build_array(jsonb_build_object(
        'product_id', v_prep,
        'qty', round(p_qty, 6),
        'cogs_kind', public.erp_sales_cogs_kind(v_prep),
        'source_kind', 'prep_choice',
        'source_id', p_dish_id,
        'mapping_status', 'mapped'
      ));
    end loop;
    for v_pack in
      select dl.product_id, dl.qty
      from public.erp_dish_lines dl
      join public.erp_products p on p.id = dl.product_id
      where dl.dish_id = p_dish_id
        and p.type in ('packaging', 'consumable')
    loop
      v_lines := v_lines || jsonb_build_array(jsonb_build_object(
        'product_id', v_pack.product_id,
        'qty', round(v_pack.qty * p_qty, 6),
        'cogs_kind', public.erp_sales_cogs_kind(v_pack.product_id),
        'source_kind', 'dish_packaging',
        'source_id', p_dish_id,
        'mapping_status', 'mapped'
      ));
    end loop;
  else
    begin
      for v_row in
        select * from public.erp_count_explode('dish', p_dish_id, p_qty, p_at, '{}'::uuid[])
      loop
        v_lines := v_lines || jsonb_build_array(jsonb_build_object(
          'product_id', v_row.product_id,
          'qty', round(v_row.qty, 6),
          'cogs_kind', public.erp_sales_cogs_kind(v_row.product_id),
          'source_kind', v_row.source_kind,
          'source_id', v_row.source_id,
          'recipe_id', v_row.recipe_id,
          'mapping_status', 'mapped'
        ));
      end loop;
    exception when others then
      v_status := 'error';
      v_warn := v_warn || jsonb_build_array(jsonb_build_object('code', 'explode_error', 'detail', SQLERRM));
    end;
  end if;

  for v_mod in select * from jsonb_array_elements(coalesce(p_modifiers, '[]'::jsonb))
  loop
    v_op := lower(coalesce(v_mod->>'op', v_mod->>'action', 'add'));
    v_ext := nullif(v_mod->>'external_key', '');
    v_name := nullif(v_mod->>'external_name', '');
    v_pid := nullif(v_mod->>'product_id', '')::uuid;
    v_from := nullif(coalesce(v_mod->>'from_product_id', v_mod->>'replace_from'), '')::uuid;
    v_to := nullif(coalesce(v_mod->>'to_product_id', v_mod->>'replace_to', v_mod->>'product_id'), '')::uuid;
    v_qty := coalesce(nullif(v_mod->>'qty', '')::numeric, 1) * p_qty;

    -- Preference: keep in modifiers_snapshot via caller; no stock movement.
    if v_op = 'preference' then
      v_warn := v_warn || jsonb_build_array(jsonb_build_object(
        'code', 'preference_noop',
        'option_id', nullif(v_mod->>'option_id', ''),
        'name', coalesce(v_name, v_mod->>'name')
      ));
      continue;
    end if;

    if v_pid is null and v_ext is not null then
      select * into v_map
      from public.erp_modifier_product_maps
      where is_active and source_system = coalesce(nullif(v_mod->>'source_system', ''), 'poster')
        and external_key = v_ext
      limit 1;
      if found and v_map.product_id is not null then
        v_pid := v_map.product_id;
        v_qty := coalesce(nullif(v_mod->>'qty', '')::numeric, v_map.default_qty) * p_qty;
        v_op := coalesce(nullif(v_mod->>'op', ''), v_map.op_hint, v_op);
      else
        v_status := 'mapping_required';
        v_warn := v_warn || jsonb_build_array(jsonb_build_object(
          'code', 'mapping_required', 'external_key', v_ext, 'external_name', v_name
        ));
        v_lines := v_lines || jsonb_build_array(jsonb_build_object(
          'product_id', null,
          'qty', v_qty,
          'cogs_kind', 'other',
          'source_kind', 'modifier',
          'mapping_status', 'mapping_required',
          'external_key', v_ext,
          'external_name', v_name
        ));
        continue;
      end if;
    end if;

    if v_op in ('exclude', 'remove') then
      if v_pid is null then
        v_status := 'mapping_required';
        v_warn := v_warn || jsonb_build_array(jsonb_build_object('code', 'mapping_required_exclude', 'external_key', v_ext));
        continue;
      end if;
      select coalesce(jsonb_agg(
        case when (x->>'product_id') = v_pid::text
          then x || jsonb_build_object('qty', 0, 'mapping_status', 'excluded')
          else x end
      ), '[]'::jsonb) into v_lines
      from jsonb_array_elements(v_lines) x;
    elsif v_op in ('replace', 'choose') then
      if v_from is null or v_to is null then
        if v_ext is not null and v_to is null then
          v_status := 'mapping_required';
          v_warn := v_warn || jsonb_build_array(jsonb_build_object('code', 'mapping_required_replace', 'external_key', v_ext));
        else
          v_warn := v_warn || jsonb_build_array(jsonb_build_object('code', 'replace_incomplete'));
          if v_status = 'complete' then v_status := 'partial'; end if;
        end if;
        continue;
      end if;
      select coalesce(jsonb_agg(
        case when (x->>'product_id') = v_from::text
          then jsonb_build_object(
            'product_id', v_to,
            'qty', coalesce(nullif(v_mod->>'qty', '')::numeric, (x->>'qty')::numeric),
            'cogs_kind', public.erp_sales_cogs_kind(v_to),
            'source_kind', 'modifier_replace',
            'source_id', p_dish_id,
            'mapping_status', 'replaced',
            'meta', jsonb_build_object('replaced_from', v_from)
          )
          else x end
      ), '[]'::jsonb) into v_lines
      from jsonb_array_elements(v_lines) x;
    else
      if v_pid is null then
        v_status := 'mapping_required';
        continue;
      end if;
      v_lines := v_lines || jsonb_build_array(jsonb_build_object(
        'product_id', v_pid,
        'qty', round(v_qty, 6),
        'cogs_kind', public.erp_sales_cogs_kind(v_pid),
        'source_kind', 'modifier_add',
        'source_id', p_dish_id,
        'mapping_status', 'mapped',
        'external_key', v_ext,
        'external_name', v_name
      ));
    end if;
  end loop;

  select coalesce(jsonb_agg(jsonb_build_object(
      'product_id', g.product_id,
      'qty', round(g.qty, 6),
      'cogs_kind', g.cogs_kind,
      'source_kind', g.source_kind,
      'source_id', g.source_id,
      'recipe_id', g.recipe_id,
      'mapping_status', g.mapping_status,
      'external_key', g.external_key,
      'external_name', g.external_name,
      'meta', g.meta
    ) order by g.cogs_kind, g.product_id::text), '[]'::jsonb)
  into v_agg
  from (
    select
      nullif(x->>'product_id', '')::uuid as product_id,
      sum((x->>'qty')::numeric) as qty,
      min(x->>'cogs_kind') as cogs_kind,
      min(x->>'source_kind') as source_kind,
      (array_agg(nullif(x->>'source_id', '')::uuid))[1] as source_id,
      (array_agg(nullif(x->>'recipe_id', '')::uuid))[1] as recipe_id,
      case when bool_or(x->>'mapping_status' = 'mapping_required') then 'mapping_required'
           when bool_or(x->>'mapping_status' = 'excluded') and sum((x->>'qty')::numeric) = 0 then 'excluded'
           when bool_or(x->>'mapping_status' = 'replaced') then 'replaced'
           else 'mapped' end as mapping_status,
      min(x->>'external_key') as external_key,
      min(x->>'external_name') as external_name,
      (array_agg(x->'meta'))[1] as meta
    from jsonb_array_elements(v_lines) x
    group by nullif(x->>'product_id', '')::uuid
  ) g
  where g.qty > 0 or g.mapping_status = 'mapping_required';

  return jsonb_build_object(
    'dish_id', p_dish_id,
    'quantity', p_qty,
    'status', v_status,
    'lines', coalesce(v_agg, '[]'::jsonb),
    'warnings', v_warn,
    'rule_ref', 'erp_sales_bom_explode@9f+preference',
    'prep_product_ids', to_jsonb(coalesce(p_prep_product_ids, '{}'::uuid[])),
    'note', 'preference modifiers are audit-only (no stock). Stocked prep stops nested raw explode.'
  );
end;
$body$;
$fn$;

  execute 'revoke all on function public.erp_sales_bom_explode(uuid, numeric, jsonb, uuid[], timestamptz) from public, anon, authenticated';
  execute 'grant execute on function public.erp_sales_bom_explode(uuid, numeric, jsonb, uuid[], timestamptz) to service_role';
end $$;
