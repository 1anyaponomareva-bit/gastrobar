-- Global reusable dish modifier groups (catalog) + per-dish attachment/overrides.
-- Additive. Does NOT replace erp_modifier_product_maps (external Poster/Grab keys).
-- Soft-archive only — no physical delete when referenced by sales BOM / orders.
-- NOT applied to production until explicit owner OK.

-- ---------------------------------------------------------------------------
-- Catalog: groups → options → components
-- ---------------------------------------------------------------------------

create table if not exists public.erp_modifier_groups (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  name_en text not null,
  name_vn text not null default '',
  names jsonb not null default '{}'::jsonb,
  selection_type text not null default 'single_select'
    check (selection_type in ('single_select', 'multi_select', 'quantity_select')),
  is_required boolean not null default false,
  min_select integer not null default 0 check (min_select >= 0),
  max_select integer check (max_select is null or max_select >= 0),
  allow_multiple_quantity boolean not null default false,
  is_active boolean not null default true,
  sort integer not null default 100,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  created_by text,
  updated_at timestamptz not null default now(),
  updated_by text,
  constraint erp_modifier_groups_code_uidx unique (code),
  constraint erp_modifier_groups_minmax_chk
    check (max_select is null or max_select >= min_select)
);

create index if not exists erp_modifier_groups_sort_idx
  on public.erp_modifier_groups (sort, code)
  where archived_at is null;

create table if not exists public.erp_modifier_options (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.erp_modifier_groups (id) on delete cascade,
  code text not null,
  name_en text not null,
  name_vn text not null default '',
  names jsonb not null default '{}'::jsonb,
  operation_type text not null default 'add'
    check (operation_type in ('add', 'replace', 'remove', 'preference')),
  price_adjustment numeric(18,4) not null default 0,
  is_default boolean not null default false,
  max_quantity integer check (max_quantity is null or max_quantity > 0),
  is_active boolean not null default true,
  sort integer not null default 100,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  created_by text,
  updated_at timestamptz not null default now(),
  updated_by text,
  constraint erp_modifier_options_group_code_uidx unique (group_id, code)
);

create index if not exists erp_modifier_options_group_idx
  on public.erp_modifier_options (group_id, sort)
  where archived_at is null;

create table if not exists public.erp_modifier_option_components (
  id uuid primary key default gen_random_uuid(),
  option_id uuid not null references public.erp_modifier_options (id) on delete cascade,
  product_id uuid not null references public.erp_products (id),
  qty numeric(18,6) not null check (qty >= 0),
  unit text,
  operation_type text
    check (operation_type is null or operation_type in ('add', 'replace', 'remove', 'preference')),
  replacement_target_product_id uuid references public.erp_products (id),
  sort integer not null default 100,
  created_at timestamptz not null default now(),
  constraint erp_modifier_option_components_replace_chk
    check (
      replacement_target_product_id is null
      or operation_type is null
      or operation_type in ('replace', 'remove')
    )
);

create index if not exists erp_modifier_option_components_option_idx
  on public.erp_modifier_option_components (option_id, sort);

create index if not exists erp_modifier_option_components_product_idx
  on public.erp_modifier_option_components (product_id);

-- ---------------------------------------------------------------------------
-- Dish attachment + option overrides
-- ---------------------------------------------------------------------------

create table if not exists public.erp_dish_modifier_groups (
  id uuid primary key default gen_random_uuid(),
  dish_id uuid not null references public.erp_dishes (id) on delete cascade,
  group_id uuid not null references public.erp_modifier_groups (id),
  sort integer not null default 100,
  is_active boolean not null default true,
  is_required boolean,
  min_select integer check (min_select is null or min_select >= 0),
  max_select integer check (max_select is null or max_select >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint erp_dish_modifier_groups_dish_group_uidx unique (dish_id, group_id),
  constraint erp_dish_modifier_groups_minmax_chk
    check (max_select is null or min_select is null or max_select >= min_select)
);

create index if not exists erp_dish_modifier_groups_dish_idx
  on public.erp_dish_modifier_groups (dish_id, sort);

create table if not exists public.erp_dish_modifier_option_overrides (
  id uuid primary key default gen_random_uuid(),
  dish_id uuid not null references public.erp_dishes (id) on delete cascade,
  option_id uuid not null references public.erp_modifier_options (id) on delete cascade,
  is_available boolean,
  price_adjustment numeric(18,4),
  is_default boolean,
  qty_overrides jsonb not null default '{}'::jsonb,
  component_overrides jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint erp_dish_modifier_option_overrides_uidx unique (dish_id, option_id)
);

create index if not exists erp_dish_modifier_option_overrides_dish_idx
  on public.erp_dish_modifier_option_overrides (dish_id);

-- RSP / CM cost base for dishes with modifier groups (Phase D finance wiring).
alter table public.erp_dishes
  add column if not exists rsp_cost_base text
    check (rsp_cost_base is null or rsp_cost_base in (
      'default_cost',
      'maximum_included_cost',
      'selected_cost'
    ));

comment on column public.erp_dishes.rsp_cost_base is
  'Which modifier cost metric feeds recommendSellingPrice / channel CM. Null = inherit (maximum_included_cost when required free groups exist).';

-- Additive forecast snapshot fields (do not rewrite history).
alter table public.erp_dish_cost_snapshots
  add column if not exists modifier_selection jsonb not null default '[]'::jsonb,
  add column if not exists modifier_costs jsonb not null default '{}'::jsonb;

comment on column public.erp_dish_cost_snapshots.modifier_selection is
  'Optional selected option ids/quantities at snapshot time. Empty for dishes without modifiers.';
comment on column public.erp_dish_cost_snapshots.modifier_costs is
  'Optional additive cost metrics: base/default/min/max_included/max_configured/selected.';

do $$
declare t text;
begin
  foreach t in array array[
    'erp_modifier_groups',
    'erp_modifier_options',
    'erp_modifier_option_components',
    'erp_dish_modifier_groups',
    'erp_dish_modifier_option_overrides'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    execute format('grant all on table public.%I to service_role', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.erp_modifier_selection_type(p text)
returns text
language plpgsql
immutable
as $$
declare
  v text := lower(btrim(coalesce(p, '')));
begin
  if v in ('single', 'single_select', 'single-select') then
    return 'single_select';
  end if;
  if v in ('multi', 'multi_select', 'multi-select') then
    return 'multi_select';
  end if;
  if v in ('quantity', 'qty', 'quantity_select', 'quantity-select') then
    return 'quantity_select';
  end if;
  perform public.erp_raise('ERP_INVALID', 'selection_type');
end;
$$;

create or replace function public.erp_modifier_operation_type(p text)
returns text
language plpgsql
immutable
as $$
declare
  v text := lower(btrim(coalesce(p, '')));
begin
  if v in ('add', 'extra') then
    return 'add';
  end if;
  if v in ('replace', 'choose') then
    return 'replace';
  end if;
  if v in ('remove', 'exclude') then
    return 'remove';
  end if;
  if v = 'preference' then
    return 'preference';
  end if;
  perform public.erp_raise('ERP_INVALID', 'operation_type');
end;
$$;

create or replace function public.erp_modifier_rsp_cost_base(p text)
returns text
language plpgsql
immutable
as $$
declare
  v text := lower(btrim(coalesce(p, '')));
begin
  if v = '' then
    return null;
  end if;
  if v in ('default_cost', 'default') then
    return 'default_cost';
  end if;
  if v in ('maximum_included_cost', 'max_included', 'maximum_included') then
    return 'maximum_included_cost';
  end if;
  if v in ('selected_cost', 'selected') then
    return 'selected_cost';
  end if;
  perform public.erp_raise('ERP_INVALID', 'rsp_cost_base');
end;
$$;

-- ---------------------------------------------------------------------------
-- Validate a selected configuration against dish-attached groups
-- ---------------------------------------------------------------------------

create or replace function public.erp_validate_dish_modifier_selection(
  p_dish uuid,
  p_selection jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
stable
as $$
declare
  v_errors jsonb := '[]'::jsonb;
  v_link public.erp_dish_modifier_groups%rowtype;
  v_group public.erp_modifier_groups%rowtype;
  v_req boolean;
  v_min integer;
  v_max integer;
  v_sel_count integer;
  v_opt uuid;
  v_qty numeric;
  v_option public.erp_modifier_options%rowtype;
  v_available boolean;
  v_item jsonb;
  v_seen uuid[] := '{}';
begin
  if p_dish is null or not exists (select 1 from public.erp_dishes where id = p_dish) then
    perform public.erp_raise('ERP_NOT_FOUND', 'dish');
  end if;

  for v_link in
    select *
    from public.erp_dish_modifier_groups
    where dish_id = p_dish and is_active
    order by sort, id
  loop
    select * into v_group from public.erp_modifier_groups where id = v_link.group_id;
    if not found or v_group.archived_at is not null or not v_group.is_active then
      continue;
    end if;

    v_req := coalesce(v_link.is_required, v_group.is_required);
    v_min := coalesce(v_link.min_select, v_group.min_select, 0);
    v_max := coalesce(v_link.max_select, v_group.max_select);

    select coalesce(sum(greatest(coalesce(nullif(x->>'qty', '')::numeric, 1), 0)), 0)
      into v_qty
      from jsonb_array_elements(coalesce(p_selection, '[]'::jsonb)) x
      join public.erp_modifier_options o on o.id = nullif(x->>'option_id', '')::uuid
     where o.group_id = v_group.id
       and o.archived_at is null
       and o.is_active;

    v_sel_count := ceil(coalesce(v_qty, 0))::integer;

    if v_group.selection_type = 'single_select' then
      v_max := 1;
      if v_min > 1 then v_min := 1; end if;
    end if;

    if v_req and v_sel_count < greatest(v_min, 1) then
      v_errors := v_errors || jsonb_build_array(jsonb_build_object(
        'code', 'required_group',
        'group_id', v_group.id,
        'min', greatest(v_min, 1),
        'selected', v_sel_count
      ));
    elsif v_sel_count < v_min then
      v_errors := v_errors || jsonb_build_array(jsonb_build_object(
        'code', 'below_min',
        'group_id', v_group.id,
        'min', v_min,
        'selected', v_sel_count
      ));
    end if;

    if v_max is not null and v_sel_count > v_max then
      v_errors := v_errors || jsonb_build_array(jsonb_build_object(
        'code', 'above_max',
        'group_id', v_group.id,
        'max', v_max,
        'selected', v_sel_count
      ));
    end if;
  end loop;

  for v_item in select * from jsonb_array_elements(coalesce(p_selection, '[]'::jsonb))
  loop
    v_opt := nullif(v_item->>'option_id', '')::uuid;
    if v_opt is null then
      v_errors := v_errors || jsonb_build_array(jsonb_build_object('code', 'missing_option_id'));
      continue;
    end if;
    if v_opt = any (v_seen) then
      v_errors := v_errors || jsonb_build_array(jsonb_build_object(
        'code', 'duplicate_option',
        'option_id', v_opt
      ));
      continue;
    end if;
    v_seen := array_append(v_seen, v_opt);

    select * into v_option from public.erp_modifier_options where id = v_opt;
    if not found or v_option.archived_at is not null or not v_option.is_active then
      v_errors := v_errors || jsonb_build_array(jsonb_build_object(
        'code', 'unknown_option',
        'option_id', v_opt
      ));
      continue;
    end if;

    if not exists (
      select 1
      from public.erp_dish_modifier_groups g
      where g.dish_id = p_dish
        and g.group_id = v_option.group_id
        and g.is_active
    ) then
      v_errors := v_errors || jsonb_build_array(jsonb_build_object(
        'code', 'option_not_on_dish',
        'option_id', v_opt,
        'group_id', v_option.group_id
      ));
      continue;
    end if;

    select coalesce(o.is_available, true)
      into v_available
      from public.erp_dish_modifier_option_overrides o
     where o.dish_id = p_dish and o.option_id = v_opt;
    if not found then
      v_available := true;
    end if;
    if not v_available then
      v_errors := v_errors || jsonb_build_array(jsonb_build_object(
        'code', 'option_unavailable',
        'option_id', v_opt
      ));
    end if;

    v_qty := coalesce(nullif(v_item->>'qty', '')::numeric, 1);
    if v_qty <= 0 then
      v_errors := v_errors || jsonb_build_array(jsonb_build_object(
        'code', 'invalid_qty',
        'option_id', v_opt
      ));
    elsif v_option.max_quantity is not null and v_qty > v_option.max_quantity then
      v_errors := v_errors || jsonb_build_array(jsonb_build_object(
        'code', 'qty_above_max',
        'option_id', v_opt,
        'max', v_option.max_quantity,
        'qty', v_qty
      ));
    end if;
  end loop;

  return jsonb_build_object(
    'ok', jsonb_array_length(v_errors) = 0,
    'errors', v_errors
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Save / archive modifier group (with options + components)
-- ---------------------------------------------------------------------------

create or replace function public.erp_save_modifier_group(p jsonb, p_actor text)
returns uuid
language plpgsql
as $$
declare
  v_id uuid := nullif(p->>'id', '')::uuid;
  v_code text := lower(btrim(coalesce(p->>'code', '')));
  v_en text := btrim(coalesce(p->>'name_en', p->>'nameEn', ''));
  v_vn text := btrim(coalesce(p->>'name_vn', p->>'nameVn', ''));
  v_names jsonb := public.erp_extra_names(coalesce(p->'names', '{}'::jsonb));
  v_sel text := public.erp_modifier_selection_type(coalesce(p->>'selection_type', 'single_select'));
  v_req boolean := coalesce(public.erp_json_bool(p->'is_required'), false);
  v_min integer := coalesce(nullif(p->>'min_select', '')::integer, case when v_req then 1 else 0 end);
  v_max integer := nullif(p->>'max_select', '')::integer;
  v_allow_qty boolean := coalesce(public.erp_json_bool(p->'allow_multiple_quantity'), v_sel = 'quantity_select');
  v_active boolean := coalesce(public.erp_json_bool(p->'is_active'), true);
  v_sort integer := coalesce(nullif(p->>'sort', '')::integer, 100);
  v_opt jsonb;
  v_comp jsonb;
  v_opt_id uuid;
  v_opt_ids uuid[] := '{}';
  v_i integer;
  v_j integer;
  v_opt_code text;
  v_opt_en text;
  v_op text;
  v_product uuid;
  v_unit text;
  v_comp_op text;
  v_replace uuid;
begin
  if v_en = '' then
    v_en := coalesce(nullif(btrim(coalesce(v_names->>'ru', '')), ''), nullif(v_vn, ''), 'modifier group');
  end if;
  if v_code = '' then
    v_code := regexp_replace(lower(v_en), '[^a-z0-9]+', '-', 'g');
    v_code := trim(both '-' from v_code);
  end if;
  if v_code = '' or v_code !~ '^[a-z][a-z0-9_-]{0,63}$' then
    perform public.erp_raise('ERP_INVALID', 'code');
  end if;
  if v_min < 0 then perform public.erp_raise('ERP_INVALID', 'min_select'); end if;
  if v_max is not null and v_max < v_min then perform public.erp_raise('ERP_INVALID', 'max_select'); end if;
  if v_sel = 'single_select' then
    v_max := coalesce(v_max, 1);
    if v_max <> 1 then perform public.erp_raise('ERP_INVALID', 'max_select'); end if;
  end if;

  if v_id is null then
    insert into public.erp_modifier_groups (
      code, name_en, name_vn, names, selection_type, is_required, min_select, max_select,
      allow_multiple_quantity, is_active, sort, created_by, updated_by
    ) values (
      v_code, v_en, v_vn, v_names, v_sel, v_req, v_min, v_max,
      v_allow_qty, v_active, v_sort, p_actor, p_actor
    )
    returning id into v_id;
  else
    update public.erp_modifier_groups set
      code = v_code,
      name_en = v_en,
      name_vn = v_vn,
      names = v_names,
      selection_type = v_sel,
      is_required = v_req,
      min_select = v_min,
      max_select = v_max,
      allow_multiple_quantity = v_allow_qty,
      is_active = v_active,
      sort = v_sort,
      archived_at = case when v_active then null else archived_at end,
      updated_at = now(),
      updated_by = p_actor
    where id = v_id;
    if not found then perform public.erp_raise('ERP_NOT_FOUND', 'modifier_group'); end if;
  end if;

  if p ? 'options' then
    v_i := 0;
    for v_opt in select * from jsonb_array_elements(coalesce(p->'options', '[]'::jsonb))
    loop
      v_i := v_i + 1;
      v_opt_id := nullif(v_opt->>'id', '')::uuid;
      v_opt_code := lower(btrim(coalesce(v_opt->>'code', '')));
      v_opt_en := btrim(coalesce(v_opt->>'name_en', v_opt->>'nameEn', ''));
      if v_opt_en = '' then
        v_opt_en := coalesce(
          nullif(btrim(coalesce((v_opt->'names')->>'ru', '')), ''),
          nullif(btrim(coalesce(v_opt->>'name_vn', '')), ''),
          'option'
        );
      end if;
      if v_opt_code = '' then
        v_opt_code := regexp_replace(lower(v_opt_en), '[^a-z0-9]+', '-', 'g');
        v_opt_code := trim(both '-' from v_opt_code);
      end if;
      if v_opt_code = '' then
        v_opt_code := 'opt-' || v_i::text;
      end if;
      v_op := public.erp_modifier_operation_type(coalesce(v_opt->>'operation_type', 'add'));

      if v_opt_id is null then
        insert into public.erp_modifier_options (
          group_id, code, name_en, name_vn, names, operation_type, price_adjustment,
          is_default, max_quantity, is_active, sort, created_by, updated_by
        ) values (
          v_id,
          v_opt_code,
          v_opt_en,
          coalesce(btrim(v_opt->>'name_vn'), ''),
          public.erp_extra_names(coalesce(v_opt->'names', '{}'::jsonb)),
          v_op,
          coalesce(nullif(v_opt->>'price_adjustment', '')::numeric, 0),
          coalesce(public.erp_json_bool(v_opt->'is_default'), false),
          nullif(v_opt->>'max_quantity', '')::integer,
          coalesce(public.erp_json_bool(v_opt->'is_active'), true),
          coalesce(nullif(v_opt->>'sort', '')::integer, v_i * 10),
          p_actor, p_actor
        )
        returning id into v_opt_id;
      else
        update public.erp_modifier_options set
          group_id = v_id,
          code = v_opt_code,
          name_en = v_opt_en,
          name_vn = coalesce(btrim(v_opt->>'name_vn'), ''),
          names = public.erp_extra_names(coalesce(v_opt->'names', '{}'::jsonb)),
          operation_type = v_op,
          price_adjustment = coalesce(nullif(v_opt->>'price_adjustment', '')::numeric, 0),
          is_default = coalesce(public.erp_json_bool(v_opt->'is_default'), false),
          max_quantity = nullif(v_opt->>'max_quantity', '')::integer,
          is_active = coalesce(public.erp_json_bool(v_opt->'is_active'), true),
          sort = coalesce(nullif(v_opt->>'sort', '')::integer, v_i * 10),
          archived_at = case
            when coalesce(public.erp_json_bool(v_opt->'is_active'), true) then null
            else archived_at
          end,
          updated_at = now(),
          updated_by = p_actor
        where id = v_opt_id;
        if not found then perform public.erp_raise('ERP_NOT_FOUND', 'modifier_option'); end if;
      end if;

      v_opt_ids := array_append(v_opt_ids, v_opt_id);

      if v_opt ? 'components' then
        delete from public.erp_modifier_option_components where option_id = v_opt_id;
        v_j := 0;
        for v_comp in select * from jsonb_array_elements(coalesce(v_opt->'components', '[]'::jsonb))
        loop
          v_j := v_j + 1;
          v_product := nullif(v_comp->>'product_id', '')::uuid;
          if v_product is null then
            perform public.erp_raise('ERP_INVALID', 'component.product_id');
          end if;
          v_unit := public.erp_assert_recipe_component(v_product, v_comp->>'unit');
          v_comp_op := case
            when nullif(v_comp->>'operation_type', '') is null then null
            else public.erp_modifier_operation_type(v_comp->>'operation_type')
          end;
          v_replace := nullif(v_comp->>'replacement_target_product_id', '')::uuid;
          if v_replace is not null and not exists (select 1 from public.erp_products where id = v_replace) then
            perform public.erp_raise('ERP_NOT_FOUND', 'replacement_target_product_id');
          end if;
          insert into public.erp_modifier_option_components (
            option_id, product_id, qty, unit, operation_type, replacement_target_product_id, sort
          ) values (
            v_opt_id,
            v_product,
            coalesce(nullif(v_comp->>'qty', '')::numeric, 0),
            v_unit,
            v_comp_op,
            v_replace,
            coalesce(nullif(v_comp->>'sort', '')::integer, v_j * 10)
          );
        end loop;
      end if;
    end loop;

    -- Soft-archive options removed from payload (keep rows for sales history references).
    update public.erp_modifier_options
       set archived_at = coalesce(archived_at, now()),
           is_active = false,
           updated_at = now(),
           updated_by = p_actor
     where group_id = v_id
       and archived_at is null
       and (cardinality(v_opt_ids) = 0 or not (id = any (v_opt_ids)));
  end if;

  perform public.erp_audit(p_actor, 'modifier_group', v_id, 'save', null, jsonb_build_object('code', v_code));
  return v_id;
end;
$$;

create or replace function public.erp_archive_modifier_group(p_id uuid, p_actor text, p_archived boolean default true)
returns void
language plpgsql
as $$
begin
  update public.erp_modifier_groups set
    archived_at = case when p_archived then coalesce(archived_at, now()) else null end,
    is_active = case when p_archived then false else is_active end,
    updated_at = now(),
    updated_by = p_actor
  where id = p_id;
  if not found then perform public.erp_raise('ERP_NOT_FOUND', 'modifier_group'); end if;

  if p_archived then
    update public.erp_modifier_options set
      archived_at = coalesce(archived_at, now()),
      is_active = false,
      updated_at = now(),
      updated_by = p_actor
    where group_id = p_id and archived_at is null;
  end if;

  perform public.erp_audit(
    p_actor, 'modifier_group', p_id,
    case when p_archived then 'archive' else 'restore' end
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Save dish ↔ modifier group links + option overrides (+ optional rsp_cost_base)
-- ---------------------------------------------------------------------------

create or replace function public.erp_save_dish_modifier_links(p jsonb, p_actor text)
returns uuid
language plpgsql
as $$
declare
  v_dish uuid := nullif(p->>'dish_id', '')::uuid;
  v_group jsonb;
  v_ov jsonb;
  v_group_id uuid;
  v_option_id uuid;
  v_link_ids uuid[] := '{}';
  v_ov_ids uuid[] := '{}';
  v_i integer := 0;
  v_rsp text;
begin
  if v_dish is null then
    perform public.erp_raise('ERP_BAD_REQUEST', 'dish_id required');
  end if;
  if not exists (select 1 from public.erp_dishes where id = v_dish) then
    perform public.erp_raise('ERP_NOT_FOUND', 'dish');
  end if;

  if p ? 'rsp_cost_base' then
    v_rsp := public.erp_modifier_rsp_cost_base(p->>'rsp_cost_base');
    update public.erp_dishes set
      rsp_cost_base = v_rsp,
      updated_by = p_actor
    where id = v_dish;
  end if;

  if p ? 'groups' then
    for v_group in select * from jsonb_array_elements(coalesce(p->'groups', '[]'::jsonb))
    loop
      v_i := v_i + 1;
      v_group_id := nullif(v_group->>'group_id', '')::uuid;
      if v_group_id is null then
        perform public.erp_raise('ERP_INVALID', 'group_id');
      end if;
      if not exists (
        select 1 from public.erp_modifier_groups
        where id = v_group_id and archived_at is null
      ) then
        perform public.erp_raise('ERP_NOT_FOUND', 'modifier_group');
      end if;

      insert into public.erp_dish_modifier_groups (
        dish_id, group_id, sort, is_active, is_required, min_select, max_select, updated_at
      ) values (
        v_dish,
        v_group_id,
        coalesce(nullif(v_group->>'sort', '')::integer, v_i * 10),
        coalesce(public.erp_json_bool(v_group->'is_active'), true),
        case when v_group ? 'is_required' then public.erp_json_bool(v_group->'is_required') else null end,
        nullif(v_group->>'min_select', '')::integer,
        nullif(v_group->>'max_select', '')::integer,
        now()
      )
      on conflict (dish_id, group_id) do update set
        sort = excluded.sort,
        is_active = excluded.is_active,
        is_required = excluded.is_required,
        min_select = excluded.min_select,
        max_select = excluded.max_select,
        updated_at = now();

      v_link_ids := array_append(v_link_ids, (
        select id from public.erp_dish_modifier_groups
        where dish_id = v_dish and group_id = v_group_id
      ));

      for v_ov in select * from jsonb_array_elements(coalesce(v_group->'option_overrides', '[]'::jsonb))
      loop
        v_option_id := nullif(v_ov->>'option_id', '')::uuid;
        if v_option_id is null then
          perform public.erp_raise('ERP_INVALID', 'option_id');
        end if;
        if not exists (
          select 1 from public.erp_modifier_options
          where id = v_option_id
            and group_id = v_group_id
        ) then
          perform public.erp_raise('ERP_NOT_FOUND', 'modifier_option');
        end if;

        insert into public.erp_dish_modifier_option_overrides (
          dish_id, option_id, is_available, price_adjustment, is_default,
          qty_overrides, component_overrides, updated_at
        ) values (
          v_dish,
          v_option_id,
          case when v_ov ? 'is_available' then public.erp_json_bool(v_ov->'is_available') else null end,
          nullif(v_ov->>'price_adjustment', '')::numeric,
          case when v_ov ? 'is_default' then public.erp_json_bool(v_ov->'is_default') else null end,
          coalesce(v_ov->'qty_overrides', '{}'::jsonb),
          coalesce(v_ov->'component_overrides', '{}'::jsonb),
          now()
        )
        on conflict (dish_id, option_id) do update set
          is_available = excluded.is_available,
          price_adjustment = excluded.price_adjustment,
          is_default = excluded.is_default,
          qty_overrides = excluded.qty_overrides,
          component_overrides = excluded.component_overrides,
          updated_at = now();

        v_ov_ids := array_append(v_ov_ids, v_option_id);
      end loop;
    end loop;

    delete from public.erp_dish_modifier_groups
    where dish_id = v_dish
      and (cardinality(v_link_ids) = 0 or not (id = any (v_link_ids)));

    -- Drop overrides for options no longer referenced and groups no longer linked.
    delete from public.erp_dish_modifier_option_overrides o
    where o.dish_id = v_dish
      and (
        (cardinality(v_ov_ids) = 0 or not (o.option_id = any (v_ov_ids)))
        or not exists (
          select 1
          from public.erp_modifier_options mo
          join public.erp_dish_modifier_groups dg
            on dg.dish_id = v_dish and dg.group_id = mo.group_id
          where mo.id = o.option_id
        )
      );
  end if;

  perform public.erp_audit(p_actor, 'dish', v_dish, 'save_modifier_links');
  return v_dish;
end;
$$;

-- Extend erp_save_dish: optional rsp_cost_base + optional modifier_links patch.
create or replace function public.erp_save_dish(p jsonb, p_actor text)
returns uuid
language plpgsql
as $$
declare
  v_id uuid := nullif(p->>'id', '')::uuid;
  v_line jsonb;
  v_price jsonb;
  v_i integer := 0;
  v_unit text;
  v_component uuid;
  v_prep boolean;
  v_links jsonb;
begin
  if v_id is null then
    insert into public.erp_dishes (code, name_en, created_by)
    values (public.erp_unique_code('erp_dishes', p->>'name_en'), btrim(p->>'name_en'), p_actor)
    returning id into v_id;
  elsif not exists (select 1 from public.erp_dishes where id = v_id) then
    perform public.erp_raise('ERP_NOT_FOUND');
  end if;

  update public.erp_dishes set
    name_en = btrim(p->>'name_en'),
    name_vn = coalesce(btrim(p->>'name_vn'), ''),
    category_id = nullif(p->>'category_id', '')::uuid,
    sale_price = nullif(p->>'sale_price', '')::numeric,
    vat_rate = nullif(p->>'vat_rate', '')::numeric,
    note = nullif(btrim(p->>'note'), ''),
    rsp_cost_base = case
      when p ? 'rsp_cost_base' then public.erp_modifier_rsp_cost_base(p->>'rsp_cost_base')
      else rsp_cost_base
    end,
    updated_by = p_actor
  where id = v_id;

  delete from public.erp_dish_lines where dish_id = v_id;
  for v_line in select * from jsonb_array_elements(coalesce(p->'lines', '[]'::jsonb))
  loop
    v_i := v_i + 1;
    v_component := (v_line->>'product_id')::uuid;
    v_unit := public.erp_assert_recipe_component(v_component, v_line->>'raw_unit');
    v_prep := public.erp_component_is_prep(v_component);
    insert into public.erp_dish_lines (dish_id, line_no, product_id, qty, note, methods, net_qty, parts, is_main)
    values (v_id, v_i, v_component, (v_line->>'qty')::numeric, nullif(btrim(v_line->>'note'), ''),
            case when v_prep then '{}'::text[] else public.erp_line_methods(v_line->'methods') end,
            nullif(v_line->>'net_qty', '')::numeric,
            case when v_prep then '[]'::jsonb
                 else public.erp_line_parts(v_line->'parts', (v_line->>'qty')::numeric,
                                            nullif(v_line->>'net_qty', '')::numeric, v_unit) end,
            public.erp_json_bool(v_line->'is_main'));
  end loop;

  if (select count(*) from public.erp_dish_lines where dish_id = v_id and is_main) > 4 then
    perform public.erp_raise('ERP_INVALID', 'is_main');
  end if;

  delete from public.erp_dish_channel_prices where dish_id = v_id;
  for v_price in select * from jsonb_array_elements(coalesce(p->'channel_prices', '[]'::jsonb))
  loop
    if nullif(v_price->>'sale_price', '') is not null then
      insert into public.erp_dish_channel_prices (dish_id, channel_id, sale_price)
      values (v_id, (v_price->>'channel_id')::uuid, (v_price->>'sale_price')::numeric);
    end if;
  end loop;

  if p ? 'modifier_links' then
    v_links := coalesce(p->'modifier_links', '{}'::jsonb);
    if jsonb_typeof(v_links) = 'object' then
      v_links := v_links || jsonb_build_object('dish_id', v_id);
      perform public.erp_save_dish_modifier_links(v_links, p_actor);
    end if;
  end if;

  perform public.erp_audit(p_actor, 'dish', v_id, 'save');
  return v_id;
end;
$$;

-- Extend snapshot recorder with additive modifier fields (history-safe).
create or replace function public.erp_record_dish_cost_snapshot(p jsonb, p_actor text)
returns bigint
language plpgsql
as $$
declare
  v_id bigint;
  v_dish uuid := nullif(p->>'dish_id', '')::uuid;
  v_prev numeric;
begin
  if v_dish is null then
    perform public.erp_raise('ERP_BAD_REQUEST', 'dish_id required');
  end if;
  if not exists (select 1 from public.erp_dishes where id = v_dish) then
    perform public.erp_raise('ERP_NOT_FOUND', 'dish');
  end if;

  select s.total_product_cost into v_prev
  from public.erp_dish_cost_snapshots s
  where s.dish_id = v_dish
  order by s.calculated_at desc, s.id desc
  limit 1;

  insert into public.erp_dish_cost_snapshots (
    dish_id, calculated_by, cost_source,
    food_cost, packaging_cost, total_product_cost, cost_complete,
    change_reason, changed_ingredients, line_breakdown, previous_total, notes,
    modifier_selection, modifier_costs
  ) values (
    v_dish,
    p_actor,
    nullif(p->>'cost_source', ''),
    nullif(p->>'food_cost', '')::numeric,
    nullif(p->>'packaging_cost', '')::numeric,
    nullif(p->>'total_product_cost', '')::numeric,
    coalesce((p->>'cost_complete')::boolean, false),
    nullif(p->>'change_reason', ''),
    coalesce(p->'changed_ingredients', '[]'::jsonb),
    coalesce(p->'line_breakdown', '[]'::jsonb),
    coalesce(nullif(p->>'previous_total', '')::numeric, v_prev),
    nullif(p->>'notes', ''),
    coalesce(p->'modifier_selection', '[]'::jsonb),
    coalesce(p->'modifier_costs', '{}'::jsonb)
  )
  returning id into v_id;

  return v_id;
end;
$$;

-- Extra names kinds for modifier catalog (optional; save RPC already writes names).
create or replace function public.erp_set_extra_names(p_kind text, p_id uuid, p_names jsonb)
returns void
language plpgsql
as $$
declare
  v_names jsonb := public.erp_extra_names(p_names);
begin
  if p_kind = 'product' then
    update public.erp_products set names = v_names where id = p_id;
  elsif p_kind = 'dish' then
    update public.erp_dishes set names = v_names where id = p_id;
  elsif p_kind = 'category' then
    update public.erp_categories set names = v_names where id = p_id;
  elsif p_kind = 'modifier_group' then
    update public.erp_modifier_groups set names = v_names, updated_at = now() where id = p_id;
  elsif p_kind = 'modifier_option' then
    update public.erp_modifier_options set names = v_names, updated_at = now() where id = p_id;
  else
    perform public.erp_raise('ERP_INVALID', 'names_kind');
  end if;
  if not found then
    perform public.erp_raise('ERP_NOT_FOUND');
  end if;
end;
$$;

do $$
declare
  r record;
begin
  for r in
    select p.oid::regprocedure as sig
      from pg_proc p
      join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and p.proname in (
         'erp_modifier_selection_type',
         'erp_modifier_operation_type',
         'erp_modifier_rsp_cost_base',
         'erp_validate_dish_modifier_selection',
         'erp_save_modifier_group',
         'erp_archive_modifier_group',
         'erp_save_dish_modifier_links',
         'erp_save_dish',
         'erp_record_dish_cost_snapshot',
         'erp_set_extra_names'
       )
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
    execute format('grant execute on function %s to service_role', r.sig);
  end loop;
end;
$$;
