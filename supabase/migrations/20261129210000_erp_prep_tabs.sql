-- Prep card tabs (Вкладка): built-in sauce/prep + user-created categories for Recipes.

create table if not exists public.erp_prep_tabs (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name_en text not null,
  name_vn text not null default '',
  name_ru text not null default '',
  sort int not null default 100,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  created_by text,
  updated_at timestamptz not null default now(),
  updated_by text
);

create index if not exists erp_prep_tabs_sort_idx on public.erp_prep_tabs (sort, code);

insert into public.erp_prep_tabs (code, name_en, name_vn, name_ru, sort)
values
  ('sauce', 'Sauces', 'Sốt', 'Соусы', 10),
  ('prep', 'Semi-finished', 'Bán thành phẩm', 'Полуфабрикаты', 20)
on conflict (code) do nothing;

alter table public.erp_recipes drop constraint if exists erp_recipes_kind_chk;

update public.erp_recipes
   set kind = 'prep'
 where kind is null or btrim(kind) = '';

alter table public.erp_recipes
  alter column kind set default 'prep';

alter table public.erp_recipes
  add constraint erp_recipes_kind_chk check (kind ~ '^[a-z][a-z0-9_-]{0,63}$');

create or replace function public.erp_recipe_kind(p text)
returns text
language plpgsql
as $$
declare
  v text := lower(btrim(coalesce(p, '')));
begin
  if v = 'dish' then
    return 'sauce';
  end if;
  if v ~ '^[a-z][a-z0-9_-]{0,63}$' then
    return v;
  end if;
  perform public.erp_raise('ERP_INVALID', 'kind');
end;
$$;

create or replace function public.erp_save_prep_tab(p jsonb, p_actor text)
returns jsonb
language plpgsql
as $$
declare
  v_id uuid := nullif(p->>'id', '')::uuid;
  v_code text := lower(btrim(coalesce(p->>'code', '')));
  v_en text := btrim(coalesce(p->>'name_en', p->>'nameEn', ''));
  v_vn text := btrim(coalesce(p->>'name_vn', p->>'nameVn', ''));
  v_ru text := btrim(coalesce(p->>'name_ru', p->>'nameRu', ''));
  v_sort int := coalesce(nullif(p->>'sort', '')::int, 100);
  v_row public.erp_prep_tabs;
begin
  if v_en = '' and v_ru = '' and v_vn = '' then
    perform public.erp_raise('ERP_INVALID', 'name');
  end if;
  if v_en = '' then v_en := coalesce(nullif(v_ru, ''), nullif(v_vn, ''), 'tab'); end if;
  if v_code = '' then
    v_code := regexp_replace(lower(v_en), '[^a-z0-9]+', '-', 'g');
    v_code := trim(both '-' from v_code);
  end if;
  if v_code = '' or v_code !~ '^[a-z][a-z0-9_-]{0,63}$' then
    perform public.erp_raise('ERP_INVALID', 'code');
  end if;
  if v_code in ('dish') then
    perform public.erp_raise('ERP_INVALID', 'code');
  end if;

  if v_id is null then
    select * into v_row from public.erp_prep_tabs where code = v_code;
    if found then
      if v_row.archived_at is not null then
        update public.erp_prep_tabs
           set archived_at = null,
               name_en = v_en,
               name_vn = v_vn,
               name_ru = v_ru,
               sort = v_sort,
               updated_at = now(),
               updated_by = p_actor
         where id = v_row.id
         returning * into v_row;
      end if;
    else
      insert into public.erp_prep_tabs (code, name_en, name_vn, name_ru, sort, created_by, updated_by)
      values (v_code, v_en, v_vn, v_ru, v_sort, p_actor, p_actor)
      returning * into v_row;
    end if;
  else
    update public.erp_prep_tabs
       set name_en = v_en,
           name_vn = v_vn,
           name_ru = v_ru,
           sort = v_sort,
           updated_at = now(),
           updated_by = p_actor
     where id = v_id
     returning * into v_row;
    if not found then perform public.erp_raise('ERP_NOT_FOUND'); end if;
  end if;

  return jsonb_build_object(
    'id', v_row.id,
    'code', v_row.code,
    'name_en', v_row.name_en,
    'name_vn', v_row.name_vn,
    'name_ru', v_row.name_ru,
    'sort', v_row.sort
  );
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
       and p.proname in ('erp_recipe_kind', 'erp_save_prep_tab')
  loop
    execute format('revoke all on function %s from public, anon, authenticated', r.sig);
    execute format('grant execute on function %s to service_role', r.sig);
  end loop;
end;
$$;

grant select on public.erp_prep_tabs to service_role;
grant insert, update on public.erp_prep_tabs to service_role;
