-- Poster-test Lucky Wheel: current economy, weekly cocktail days, wins, admin history.
-- Additive only. Does not drop or rewrite existing poster_test_users data.
-- Daily free-prize cap: 35 000 VND normal day, 65 000 VND cocktail day.
-- Weekly free-prize cap: 335 000 VND. Jackpot and discount real wins stay off by default.

create table if not exists public.poster_test_wheel_settings (
  id smallint primary key default 1 check (id = 1),
  config jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

create table if not exists public.poster_test_wheel_settings_history (
  id uuid primary key default gen_random_uuid(),
  changed_at timestamptz not null default now(),
  changed_by uuid,
  old_config jsonb,
  new_config jsonb not null
);

create table if not exists public.poster_test_wheel_weeks (
  week_start date primary key,
  cocktail_days smallint[] not null,
  generated_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  reserved_free_cost_vnd integer not null default 0,
  issued_cocktail integer not null default 0,
  constraint poster_test_wheel_weeks_days_len check (cardinality(cocktail_days) = 3)
);

create table if not exists public.poster_test_wheel_days (
  business_date date primary key,
  week_start date not null,
  cocktail_day boolean not null default false,
  reserved_free_cost_vnd integer not null default 0,
  issued_tincture integer not null default 0,
  issued_beer integer not null default 0,
  issued_cocktail integer not null default 0,
  issued_discount_cocktail integer not null default 0,
  issued_discount_tincture integer not null default 0,
  discount_cost_vnd integer not null default 0,
  jackpot_issued integer not null default 0,
  jackpot_cost_vnd integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.poster_test_wheel_wins (
  id uuid primary key default gen_random_uuid(),
  public_id text not null unique,
  confirm_token text not null unique,
  user_id uuid not null references public.poster_test_users (id) on delete cascade,
  prize_kind text not null check (
    prize_kind in (
      'tincture',
      'beer',
      'cocktail',
      'discount_cocktail',
      'discount_tincture',
      'jackpot'
    )
  ),
  sector_index smallint not null check (sector_index between 0 and 7),
  sector_id text not null,
  cost_vnd integer not null default 0,
  status text not null default 'active' check (status in ('active', 'redeemed', 'expired', 'cancelled')),
  won_at timestamptz not null default now(),
  expires_at timestamptz not null,
  redeemed_at timestamptz,
  redeemed_by uuid,
  cancelled_at timestamptz,
  visit_at timestamptz,
  paid_order_vnd integer,
  order_id uuid,
  order_number text,
  visit_kind text check (visit_kind in ('first', 'repeat', 'unknown')),
  visit_reason text check (visit_reason in ('specific', 'anyway', 'first', 'unspecified'))
);

create index if not exists poster_test_wheel_wins_user_status_idx
  on public.poster_test_wheel_wins (user_id, status, won_at desc);
create index if not exists poster_test_wheel_wins_won_at_idx
  on public.poster_test_wheel_wins (won_at desc);

create table if not exists public.poster_test_wheel_spins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.poster_test_users (id) on delete cascade,
  request_id text,
  spun_at timestamptz not null default now(),
  sector_index smallint not null check (sector_index between 0 and 7),
  sector_id text not null,
  prize_kind text,
  win_id uuid references public.poster_test_wheel_wins (id),
  business_date date not null,
  result jsonb not null default '{}'::jsonb
);

create unique index if not exists poster_test_wheel_spins_user_request_uidx
  on public.poster_test_wheel_spins (user_id, request_id)
  where request_id is not null;

create index if not exists poster_test_wheel_spins_user_spun_idx
  on public.poster_test_wheel_spins (user_id, spun_at desc);
create index if not exists poster_test_wheel_spins_date_idx
  on public.poster_test_wheel_spins (business_date, spun_at desc);

create table if not exists public.poster_test_wheel_ops (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  op_type text not null,
  user_id uuid,
  staff_id uuid,
  win_id uuid,
  business_date date,
  amount_vnd integer not null default 0,
  details jsonb not null default '{}'::jsonb
);

create index if not exists poster_test_wheel_ops_created_idx
  on public.poster_test_wheel_ops (created_at desc);

alter table public.poster_test_users
  add column if not exists wheel_last_result jsonb;

insert into public.poster_test_wheel_settings (id, config)
values (
  1,
  '{
    "promotionEnabled": true,
    "testPeriodStart": "",
    "testPeriodEnd": "",
    "dailyBudgetVnd": 35000,
    "cocktailDayBudgetVnd": 65000,
    "weeklyBudgetVnd": 335000,
    "tinctureDailyLimit": 2,
    "tinctureCostVnd": 10000,
    "beerDailyLimit": 1,
    "beerCostVnd": 15000,
    "cocktailWeeklyLimit": 3,
    "cocktailDailyLimit": 1,
    "cocktailCostVnd": 30000,
    "weightMimo": 42,
    "weightTincture": 3,
    "weightDiscountCocktail": 0,
    "weightBeer": 2,
    "weightNoBonus": 42,
    "weightDiscountTincture": 0,
    "weightCocktail": 1,
    "weightJackpot": 0,
    "discountEnabled": false,
    "discountCocktailDailyLimit": 0,
    "discountTinctureDailyLimit": 0,
    "discountCocktailCostVnd": 0,
    "discountTinctureCostVnd": 0,
    "discountFinancialLimitVnd": 0,
    "discountCocktailDrinks": [],
    "discountTinctureDrinks": [],
    "jackpotEnabled": false,
    "jackpotAmountVnd": 200000,
    "jackpotDailyLimit": 0,
    "jackpotBudgetVnd": 0,
    "spreadEnabled": true,
    "businessStartHour": 12,
    "businessDurationHours": 14,
    "spinCooldownHours": 16,
    "winExpiryHours": 24
  }'::jsonb
)
on conflict (id) do nothing;

alter table public.poster_test_wheel_settings enable row level security;
alter table public.poster_test_wheel_settings_history enable row level security;
alter table public.poster_test_wheel_weeks enable row level security;
alter table public.poster_test_wheel_days enable row level security;
alter table public.poster_test_wheel_wins enable row level security;
alter table public.poster_test_wheel_spins enable row level security;
alter table public.poster_test_wheel_ops enable row level security;

revoke all on public.poster_test_wheel_settings from anon, authenticated;
revoke all on public.poster_test_wheel_settings_history from anon, authenticated;
revoke all on public.poster_test_wheel_weeks from anon, authenticated;
revoke all on public.poster_test_wheel_days from anon, authenticated;
revoke all on public.poster_test_wheel_wins from anon, authenticated;
revoke all on public.poster_test_wheel_spins from anon, authenticated;
revoke all on public.poster_test_wheel_ops from anon, authenticated;

grant all on public.poster_test_wheel_settings to service_role;
grant all on public.poster_test_wheel_settings_history to service_role;
grant all on public.poster_test_wheel_weeks to service_role;
grant all on public.poster_test_wheel_days to service_role;
grant all on public.poster_test_wheel_wins to service_role;
grant all on public.poster_test_wheel_spins to service_role;
grant all on public.poster_test_wheel_ops to service_role;

create or replace function public.poster_test_wheel_cfg_int(p_cfg jsonb, p_key text, p_default integer)
returns integer language sql immutable as $$
  select coalesce(nullif(p_cfg->>p_key, '')::integer, p_default);
$$;

create or replace function public.poster_test_wheel_cfg_bool(p_cfg jsonb, p_key text, p_default boolean)
returns boolean language sql immutable as $$
  select coalesce((p_cfg->>p_key)::boolean, p_default);
$$;

create or replace function public.poster_test_wheel_vn_now()
returns timestamp language sql stable as $$
  select now() at time zone 'Asia/Ho_Chi_Minh';
$$;

create or replace function public.poster_test_wheel_vn_date()
returns date language sql stable as $$
  select (now() at time zone 'Asia/Ho_Chi_Minh')::date;
$$;

create or replace function public.poster_test_wheel_week_start(p_date date)
returns date language sql immutable as $$
  select (p_date - ((extract(isodow from p_date)::integer) - 1));
$$;

create or replace function public.poster_test_wheel_elapsed_fraction(p_cfg jsonb)
returns numeric language plpgsql stable as $$
declare
  v_now timestamp := public.poster_test_wheel_vn_now();
  v_start integer := public.poster_test_wheel_cfg_int(p_cfg, 'businessStartHour', 12);
  v_duration integer := greatest(public.poster_test_wheel_cfg_int(p_cfg, 'businessDurationHours', 14), 1);
  v_hour numeric := extract(hour from v_now) + extract(minute from v_now) / 60.0;
  v_elapsed numeric;
begin
  v_elapsed := v_hour - v_start;
  if v_elapsed < 0 then
    v_elapsed := v_elapsed + 24;
  end if;
  if v_elapsed <= 0 then
    return 0;
  end if;
  if v_elapsed >= v_duration then
    return 1;
  end if;
  return v_elapsed / v_duration;
end;
$$;

create or replace function public.poster_test_wheel_paced_limit(p_limit integer, p_cfg jsonb)
returns integer language plpgsql stable as $$
declare
  v_spread boolean := public.poster_test_wheel_cfg_bool(p_cfg, 'spreadEnabled', true);
  v_elapsed numeric;
begin
  if p_limit <= 0 then
    return 0;
  end if;
  if not v_spread then
    return p_limit;
  end if;
  v_elapsed := public.poster_test_wheel_elapsed_fraction(p_cfg);
  return least(p_limit, floor(p_limit * v_elapsed)::integer + 1);
end;
$$;

create or replace function public.poster_test_wheel_expire_wins()
returns integer language plpgsql as $$
declare
  v_count integer;
begin
  update public.poster_test_wheel_wins
  set status = 'expired'
  where status = 'active' and expires_at <= now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create or replace function public.poster_test_wheel_public_id()
returns text language sql as $$
  select 'GW-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
$$;

create or replace function public.poster_test_wheel_ensure_week(p_date date)
returns public.poster_test_wheel_weeks language plpgsql as $$
declare
  v_week_start date := public.poster_test_wheel_week_start(p_date);
  v_week public.poster_test_wheel_weeks%rowtype;
  v_days smallint[] := array[]::smallint[];
  v_pick smallint;
begin
  perform pg_advisory_xact_lock(87123001, extract(epoch from v_week_start)::integer);

  select * into v_week from public.poster_test_wheel_weeks where week_start = v_week_start for update;
  if found then
    return v_week;
  end if;

  while coalesce(cardinality(v_days), 0) < 3 loop
    v_pick := (1 + floor(random() * 7))::smallint;
    if not (v_pick = any (v_days)) then
      v_days := array_append(v_days, v_pick);
    end if;
  end loop;

  insert into public.poster_test_wheel_weeks (week_start, cocktail_days)
  values (v_week_start, v_days)
  on conflict (week_start) do nothing;

  select * into v_week from public.poster_test_wheel_weeks where week_start = v_week_start for update;
  return v_week;
end;
$$;

create or replace function public.poster_test_wheel_log(
  p_op text,
  p_user uuid,
  p_staff uuid,
  p_win uuid,
  p_date date,
  p_amount integer,
  p_details jsonb
) returns void language plpgsql as $$
begin
  insert into public.poster_test_wheel_ops (op_type, user_id, staff_id, win_id, business_date, amount_vnd, details)
  values (p_op, p_user, p_staff, p_win, p_date, coalesce(p_amount, 0), coalesce(p_details, '{}'::jsonb));
end;
$$;

create or replace function public.poster_test_wheel_spin(p_user_id uuid, p_request_id text default null)
returns jsonb language plpgsql as $$
declare
  v_cfg jsonb;
  v_user public.poster_test_users%rowtype;
  v_state jsonb;
  v_last_spin_at bigint;
  v_cooldown_ms bigint;
  v_now_ms bigint;
  v_ms_left bigint;
  v_date date;
  v_week public.poster_test_wheel_weeks%rowtype;
  v_day public.poster_test_wheel_days%rowtype;
  v_existing public.poster_test_wheel_spins%rowtype;
  v_weights integer[] := array[0,0,0,0,0,0,0,0];
  v_ids text[] := array['mimo','tincture','discount_cocktail','beer','no_bonus','discount_tincture','cocktail','jackpot'];
  v_kinds text[] := array[null,'tincture','discount_cocktail','beer',null,'discount_tincture','cocktail','jackpot'];
  v_total integer := 0;
  v_pick integer;
  v_cursor integer := 0;
  v_idx integer := 0;
  v_i integer;
  v_day_budget integer;
  v_cost integer := 0;
  v_kind text;
  v_win public.poster_test_wheel_wins%rowtype;
  v_win_id uuid := null;
  v_expiry_hours integer;
  v_public_id text;
  v_token text;
  v_result jsonb;
  v_bonus jsonb := null;
  v_is_loss boolean := true;
  v_today text;
  v_start text;
  v_end text;
  v_cocktail_day boolean;
  v_isodow integer;
begin
  perform public.poster_test_wheel_expire_wins();

  select config into v_cfg from public.poster_test_wheel_settings where id = 1;
  if v_cfg is null then
    return jsonb_build_object('ok', false, 'code', 'db_error');
  end if;

  if p_request_id is not null and length(trim(p_request_id)) > 0 then
    select * into v_existing
    from public.poster_test_wheel_spins
    where user_id = p_user_id and request_id = trim(p_request_id)
    limit 1;
    if found then
      return jsonb_build_object(
        'ok', true,
        'idempotent', true,
        'outcome', v_existing.result,
        'bonus', v_existing.result->'win',
        'canSpin', false,
        'msUntilNextSpin', public.poster_test_wheel_cfg_int(v_cfg, 'spinCooldownHours', 16)::bigint * 60 * 60 * 1000
      );
    end if;
  end if;

  v_date := public.poster_test_wheel_vn_date();
  v_today := to_char(v_date, 'YYYY-MM-DD');
  v_start := nullif(v_cfg->>'testPeriodStart', '');
  v_end := nullif(v_cfg->>'testPeriodEnd', '');

  if not public.poster_test_wheel_cfg_bool(v_cfg, 'promotionEnabled', true)
     or (v_start is not null and v_today < v_start)
     or (v_end is not null and v_today > v_end) then
    return jsonb_build_object('ok', false, 'code', 'inactive');
  end if;

  select * into v_user from public.poster_test_users where id = p_user_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'db_error');
  end if;

  if p_request_id is not null and length(trim(p_request_id)) > 0 then
    select * into v_existing
    from public.poster_test_wheel_spins
    where user_id = p_user_id and request_id = trim(p_request_id)
    limit 1;
    if found then
      return jsonb_build_object(
        'ok', true,
        'idempotent', true,
        'outcome', v_existing.result,
        'bonus', v_existing.result->'win',
        'canSpin', false,
        'msUntilNextSpin', public.poster_test_wheel_cfg_int(v_cfg, 'spinCooldownHours', 16)::bigint * 60 * 60 * 1000
      );
    end if;
  end if;

  v_state := coalesce(v_user.wheel_state, '{}'::jsonb);
  v_last_spin_at := coalesce((v_state->>'lastSpinAt')::bigint, 0);
  v_cooldown_ms := public.poster_test_wheel_cfg_int(v_cfg, 'spinCooldownHours', 16)::bigint * 60 * 60 * 1000;
  v_now_ms := floor(extract(epoch from clock_timestamp()) * 1000)::bigint;

  if v_last_spin_at > 0 and v_now_ms < v_last_spin_at + v_cooldown_ms then
    v_ms_left := (v_last_spin_at + v_cooldown_ms) - v_now_ms;
    return jsonb_build_object(
      'ok', false,
      'code', 'cooldown',
      'msUntilNextSpin', v_ms_left,
      'lastResult', v_user.wheel_last_result
    );
  end if;

  v_week := public.poster_test_wheel_ensure_week(v_date);
  v_isodow := extract(isodow from v_date)::integer;
  v_cocktail_day := v_isodow = any (v_week.cocktail_days);

  insert into public.poster_test_wheel_days (business_date, week_start, cocktail_day)
  values (v_date, v_week.week_start, v_cocktail_day)
  on conflict (business_date) do nothing;

  select * into v_day from public.poster_test_wheel_days where business_date = v_date for update;
  select * into v_week from public.poster_test_wheel_weeks where week_start = v_week.week_start for update;

  v_day_budget := case
    when v_cocktail_day then public.poster_test_wheel_cfg_int(v_cfg, 'cocktailDayBudgetVnd', 65000)
    else public.poster_test_wheel_cfg_int(v_cfg, 'dailyBudgetVnd', 35000)
  end;

  v_weights[1] := greatest(public.poster_test_wheel_cfg_int(v_cfg, 'weightMimo', 42), 0);

  if v_day.issued_tincture < public.poster_test_wheel_paced_limit(public.poster_test_wheel_cfg_int(v_cfg, 'tinctureDailyLimit', 2), v_cfg)
     and v_day.issued_tincture < public.poster_test_wheel_cfg_int(v_cfg, 'tinctureDailyLimit', 2)
     and v_day.reserved_free_cost_vnd + public.poster_test_wheel_cfg_int(v_cfg, 'tinctureCostVnd', 10000) <= v_day_budget
     and v_week.reserved_free_cost_vnd + public.poster_test_wheel_cfg_int(v_cfg, 'tinctureCostVnd', 10000)
         <= public.poster_test_wheel_cfg_int(v_cfg, 'weeklyBudgetVnd', 335000) then
    v_weights[2] := greatest(public.poster_test_wheel_cfg_int(v_cfg, 'weightTincture', 3), 0);
  end if;

  if public.poster_test_wheel_cfg_bool(v_cfg, 'discountEnabled', false)
     and public.poster_test_wheel_cfg_int(v_cfg, 'weightDiscountCocktail', 0) > 0
     and v_day.issued_discount_cocktail < public.poster_test_wheel_cfg_int(v_cfg, 'discountCocktailDailyLimit', 0)
     and v_day.discount_cost_vnd + public.poster_test_wheel_cfg_int(v_cfg, 'discountCocktailCostVnd', 0)
         <= public.poster_test_wheel_cfg_int(v_cfg, 'discountFinancialLimitVnd', 0) then
    v_weights[3] := public.poster_test_wheel_cfg_int(v_cfg, 'weightDiscountCocktail', 0);
  end if;

  if v_day.issued_beer < public.poster_test_wheel_paced_limit(public.poster_test_wheel_cfg_int(v_cfg, 'beerDailyLimit', 1), v_cfg)
     and v_day.issued_beer < public.poster_test_wheel_cfg_int(v_cfg, 'beerDailyLimit', 1)
     and v_day.reserved_free_cost_vnd + public.poster_test_wheel_cfg_int(v_cfg, 'beerCostVnd', 15000) <= v_day_budget
     and v_week.reserved_free_cost_vnd + public.poster_test_wheel_cfg_int(v_cfg, 'beerCostVnd', 15000)
         <= public.poster_test_wheel_cfg_int(v_cfg, 'weeklyBudgetVnd', 335000) then
    v_weights[4] := greatest(public.poster_test_wheel_cfg_int(v_cfg, 'weightBeer', 2), 0);
  end if;

  v_weights[5] := greatest(public.poster_test_wheel_cfg_int(v_cfg, 'weightNoBonus', 42), 0);

  if public.poster_test_wheel_cfg_bool(v_cfg, 'discountEnabled', false)
     and public.poster_test_wheel_cfg_int(v_cfg, 'weightDiscountTincture', 0) > 0
     and v_day.issued_discount_tincture < public.poster_test_wheel_cfg_int(v_cfg, 'discountTinctureDailyLimit', 0)
     and v_day.discount_cost_vnd + public.poster_test_wheel_cfg_int(v_cfg, 'discountTinctureCostVnd', 0)
         <= public.poster_test_wheel_cfg_int(v_cfg, 'discountFinancialLimitVnd', 0) then
    v_weights[6] := public.poster_test_wheel_cfg_int(v_cfg, 'weightDiscountTincture', 0);
  end if;

  if v_cocktail_day
     and v_day.issued_cocktail < public.poster_test_wheel_paced_limit(public.poster_test_wheel_cfg_int(v_cfg, 'cocktailDailyLimit', 1), v_cfg)
     and v_day.issued_cocktail < public.poster_test_wheel_cfg_int(v_cfg, 'cocktailDailyLimit', 1)
     and v_week.issued_cocktail < public.poster_test_wheel_cfg_int(v_cfg, 'cocktailWeeklyLimit', 3)
     and v_day.reserved_free_cost_vnd + public.poster_test_wheel_cfg_int(v_cfg, 'cocktailCostVnd', 30000) <= v_day_budget
     and v_week.reserved_free_cost_vnd + public.poster_test_wheel_cfg_int(v_cfg, 'cocktailCostVnd', 30000)
         <= public.poster_test_wheel_cfg_int(v_cfg, 'weeklyBudgetVnd', 335000) then
    v_weights[7] := greatest(public.poster_test_wheel_cfg_int(v_cfg, 'weightCocktail', 1), 0);
  end if;

  if public.poster_test_wheel_cfg_bool(v_cfg, 'jackpotEnabled', false)
     and public.poster_test_wheel_cfg_int(v_cfg, 'weightJackpot', 0) > 0
     and v_day.jackpot_issued < public.poster_test_wheel_cfg_int(v_cfg, 'jackpotDailyLimit', 0)
     and v_day.jackpot_cost_vnd + public.poster_test_wheel_cfg_int(v_cfg, 'jackpotAmountVnd', 200000)
         <= public.poster_test_wheel_cfg_int(v_cfg, 'jackpotBudgetVnd', 0) then
    v_weights[8] := public.poster_test_wheel_cfg_int(v_cfg, 'weightJackpot', 0);
  end if;

  for v_i in 1..8 loop
    v_total := v_total + v_weights[v_i];
  end loop;
  if v_total <= 0 then
    v_weights[1] := 1;
    v_weights[5] := 1;
    v_total := 2;
  end if;

  v_pick := floor(random() * v_total)::integer;
  if v_pick >= v_total then
    v_pick := v_total - 1;
  end if;
  for v_i in 1..8 loop
    v_cursor := v_cursor + v_weights[v_i];
    if v_pick < v_cursor then
      v_idx := v_i - 1;
      exit;
    end if;
  end loop;

  v_kind := v_kinds[v_idx + 1];
  v_is_loss := v_kind is null;

  if v_kind = 'tincture' then
    v_cost := public.poster_test_wheel_cfg_int(v_cfg, 'tinctureCostVnd', 10000);
    update public.poster_test_wheel_days
      set issued_tincture = issued_tincture + 1,
          reserved_free_cost_vnd = reserved_free_cost_vnd + v_cost,
          updated_at = now()
      where business_date = v_date
        and issued_tincture < public.poster_test_wheel_cfg_int(v_cfg, 'tinctureDailyLimit', 2)
        and reserved_free_cost_vnd + v_cost <= v_day_budget;
    if not found then
      v_kind := null; v_is_loss := true; v_idx := 0; v_cost := 0;
    else
      update public.poster_test_wheel_weeks
        set reserved_free_cost_vnd = reserved_free_cost_vnd + v_cost, updated_at = now()
        where week_start = v_week.week_start
          and reserved_free_cost_vnd + v_cost <= public.poster_test_wheel_cfg_int(v_cfg, 'weeklyBudgetVnd', 335000);
      if not found then
        update public.poster_test_wheel_days
          set issued_tincture = issued_tincture - 1,
              reserved_free_cost_vnd = reserved_free_cost_vnd - v_cost
          where business_date = v_date;
        v_kind := null; v_is_loss := true; v_idx := 0; v_cost := 0;
      end if;
    end if;
  elsif v_kind = 'beer' then
    v_cost := public.poster_test_wheel_cfg_int(v_cfg, 'beerCostVnd', 15000);
    update public.poster_test_wheel_days
      set issued_beer = issued_beer + 1,
          reserved_free_cost_vnd = reserved_free_cost_vnd + v_cost,
          updated_at = now()
      where business_date = v_date
        and issued_beer < public.poster_test_wheel_cfg_int(v_cfg, 'beerDailyLimit', 1)
        and reserved_free_cost_vnd + v_cost <= v_day_budget;
    if not found then
      v_kind := null; v_is_loss := true; v_idx := 4; v_cost := 0;
    else
      update public.poster_test_wheel_weeks
        set reserved_free_cost_vnd = reserved_free_cost_vnd + v_cost, updated_at = now()
        where week_start = v_week.week_start
          and reserved_free_cost_vnd + v_cost <= public.poster_test_wheel_cfg_int(v_cfg, 'weeklyBudgetVnd', 335000);
      if not found then
        update public.poster_test_wheel_days
          set issued_beer = issued_beer - 1,
              reserved_free_cost_vnd = reserved_free_cost_vnd - v_cost
          where business_date = v_date;
        v_kind := null; v_is_loss := true; v_idx := 4; v_cost := 0;
      end if;
    end if;
  elsif v_kind = 'cocktail' then
    v_cost := public.poster_test_wheel_cfg_int(v_cfg, 'cocktailCostVnd', 30000);
    update public.poster_test_wheel_days
      set issued_cocktail = issued_cocktail + 1,
          reserved_free_cost_vnd = reserved_free_cost_vnd + v_cost,
          updated_at = now()
      where business_date = v_date
        and cocktail_day
        and issued_cocktail < public.poster_test_wheel_cfg_int(v_cfg, 'cocktailDailyLimit', 1)
        and reserved_free_cost_vnd + v_cost <= v_day_budget;
    if not found then
      v_kind := null; v_is_loss := true; v_idx := 0; v_cost := 0;
    else
      update public.poster_test_wheel_weeks
        set issued_cocktail = issued_cocktail + 1,
            reserved_free_cost_vnd = reserved_free_cost_vnd + v_cost,
            updated_at = now()
        where week_start = v_week.week_start
          and issued_cocktail < public.poster_test_wheel_cfg_int(v_cfg, 'cocktailWeeklyLimit', 3)
          and reserved_free_cost_vnd + v_cost <= public.poster_test_wheel_cfg_int(v_cfg, 'weeklyBudgetVnd', 335000);
      if not found then
        update public.poster_test_wheel_days
          set issued_cocktail = issued_cocktail - 1,
              reserved_free_cost_vnd = reserved_free_cost_vnd - v_cost
          where business_date = v_date;
        v_kind := null; v_is_loss := true; v_idx := 0; v_cost := 0;
      end if;
    end if;
  elsif v_kind = 'discount_cocktail' then
    v_cost := public.poster_test_wheel_cfg_int(v_cfg, 'discountCocktailCostVnd', 0);
    update public.poster_test_wheel_days
      set issued_discount_cocktail = issued_discount_cocktail + 1,
          discount_cost_vnd = discount_cost_vnd + v_cost,
          updated_at = now()
      where business_date = v_date
        and issued_discount_cocktail < public.poster_test_wheel_cfg_int(v_cfg, 'discountCocktailDailyLimit', 0)
        and discount_cost_vnd + v_cost <= public.poster_test_wheel_cfg_int(v_cfg, 'discountFinancialLimitVnd', 0);
    if not found then
      v_kind := null; v_is_loss := true; v_idx := 4; v_cost := 0;
    end if;
  elsif v_kind = 'discount_tincture' then
    v_cost := public.poster_test_wheel_cfg_int(v_cfg, 'discountTinctureCostVnd', 0);
    update public.poster_test_wheel_days
      set issued_discount_tincture = issued_discount_tincture + 1,
          discount_cost_vnd = discount_cost_vnd + v_cost,
          updated_at = now()
      where business_date = v_date
        and issued_discount_tincture < public.poster_test_wheel_cfg_int(v_cfg, 'discountTinctureDailyLimit', 0)
        and discount_cost_vnd + v_cost <= public.poster_test_wheel_cfg_int(v_cfg, 'discountFinancialLimitVnd', 0);
    if not found then
      v_kind := null; v_is_loss := true; v_idx := 0; v_cost := 0;
    end if;
  elsif v_kind = 'jackpot' then
    v_cost := public.poster_test_wheel_cfg_int(v_cfg, 'jackpotAmountVnd', 200000);
    update public.poster_test_wheel_days
      set jackpot_issued = jackpot_issued + 1,
          jackpot_cost_vnd = jackpot_cost_vnd + v_cost,
          updated_at = now()
      where business_date = v_date
        and jackpot_issued < public.poster_test_wheel_cfg_int(v_cfg, 'jackpotDailyLimit', 0)
        and jackpot_cost_vnd + v_cost <= public.poster_test_wheel_cfg_int(v_cfg, 'jackpotBudgetVnd', 0);
    if not found then
      v_kind := null; v_is_loss := true; v_idx := 4; v_cost := 0;
    end if;
  end if;

  v_expiry_hours := greatest(public.poster_test_wheel_cfg_int(v_cfg, 'winExpiryHours', 24), 1);

  if v_kind is not null then
    v_public_id := public.poster_test_wheel_public_id();
    v_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
    insert into public.poster_test_wheel_wins (
      public_id, confirm_token, user_id, prize_kind, sector_index, sector_id, cost_vnd, status, won_at, expires_at
    ) values (
      v_public_id, v_token, p_user_id, v_kind, v_idx, v_ids[v_idx + 1], v_cost, 'active', now(),
      now() + make_interval(hours => v_expiry_hours)
    ) returning * into v_win;
    v_win_id := v_win.id;

    v_bonus := jsonb_build_object(
      'id', v_win.public_id,
      'winId', v_win.id,
      'publicId', v_win.public_id,
      'confirmToken', v_win.confirm_token,
      'type', case v_kind
        when 'tincture' then 'wheel_tincture'
        when 'beer' then 'wheel_beer'
        when 'cocktail' then 'wheel_cocktail'
        when 'discount_cocktail' then 'wheel_d50_cocktail'
        when 'discount_tincture' then 'wheel_d50_tincture'
        when 'jackpot' then 'wheel_jackpot'
      end,
      'prizeKind', v_kind,
      'createdAt', floor(extract(epoch from v_win.won_at) * 1000)::bigint,
      'expiresAt', floor(extract(epoch from v_win.expires_at) * 1000)::bigint,
      'redeemed', false,
      'status', 'active',
      'costVnd', v_win.cost_vnd
    );

    perform public.poster_test_wheel_log(
      'reserve', p_user_id, null, v_win_id, v_date, v_cost,
      jsonb_build_object('prizeKind', v_kind, 'publicId', v_public_id)
    );
  end if;

  v_result := jsonb_build_object(
    'segmentIndex', v_idx,
    'segmentId', v_ids[v_idx + 1],
    'prizeKind', v_kind,
    'isLoss', v_is_loss,
    'spunAt', v_now_ms,
    'win', v_bonus
  );

  insert into public.poster_test_wheel_spins (
    user_id, request_id, sector_index, sector_id, prize_kind, win_id, business_date, result
  ) values (
    p_user_id, nullif(trim(coalesce(p_request_id, '')), ''), v_idx, v_ids[v_idx + 1], v_kind, v_win_id, v_date, v_result
  );

  update public.poster_test_users
  set wheel_state = jsonb_build_object('lastSpinAt', v_now_ms),
      wheel_active_bonus = v_bonus,
      wheel_last_result = v_result,
      updated_at = now()
  where id = p_user_id;

  perform public.poster_test_wheel_log(
    'spin', p_user_id, null, v_win_id, v_date, coalesce(v_cost, 0),
    jsonb_build_object('segmentId', v_ids[v_idx + 1], 'prizeKind', v_kind)
  );

  return jsonb_build_object(
    'ok', true,
    'outcome', v_result,
    'bonus', v_bonus,
    'canSpin', false,
    'msUntilNextSpin', v_cooldown_ms
  );
end;
$$;

create or replace function public.poster_test_wheel_redeem(
  p_public_id text,
  p_token text,
  p_staff_id uuid,
  p_paid_order_vnd integer default 0,
  p_order_id uuid default null,
  p_order_number text default null,
  p_visit_kind text default 'unknown',
  p_visit_reason text default 'unspecified',
  p_visit_at timestamptz default now()
) returns jsonb language plpgsql as $$
declare
  v_win public.poster_test_wheel_wins%rowtype;
  v_reason text := coalesce(nullif(p_visit_reason, ''), 'unspecified');
  v_kind text := coalesce(nullif(p_visit_kind, ''), 'unknown');
begin
  perform public.poster_test_wheel_expire_wins();

  select * into v_win from public.poster_test_wheel_wins where public_id = p_public_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;
  if p_token is null or p_token = '' or v_win.confirm_token <> p_token then
    return jsonb_build_object('ok', false, 'code', 'invalid_token');
  end if;
  if v_win.status = 'redeemed' then
    return jsonb_build_object('ok', false, 'code', 'already_redeemed');
  end if;
  if v_win.status = 'expired' or v_win.expires_at <= now() then
    update public.poster_test_wheel_wins set status = 'expired' where id = v_win.id and status = 'active';
    return jsonb_build_object('ok', false, 'code', 'expired');
  end if;
  if v_win.status <> 'active' then
    return jsonb_build_object('ok', false, 'code', 'not_active');
  end if;
  if v_reason not in ('specific', 'anyway', 'first', 'unspecified') then
    v_reason := 'unspecified';
  end if;
  if v_kind not in ('first', 'repeat', 'unknown') then
    v_kind := 'unknown';
  end if;

  update public.poster_test_wheel_wins
  set status = 'redeemed',
      redeemed_at = now(),
      redeemed_by = p_staff_id,
      visit_at = coalesce(p_visit_at, now()),
      paid_order_vnd = greatest(coalesce(p_paid_order_vnd, 0), 0),
      order_id = p_order_id,
      order_number = nullif(trim(coalesce(p_order_number, '')), ''),
      visit_kind = v_kind,
      visit_reason = v_reason
  where id = v_win.id and status = 'active'
  returning * into v_win;

  if not found then
    return jsonb_build_object('ok', false, 'code', 'already_redeemed');
  end if;

  update public.poster_test_users
  set wheel_active_bonus = coalesce(wheel_active_bonus, '{}'::jsonb) || jsonb_build_object('redeemed', true, 'status', 'redeemed'),
      updated_at = now()
  where id = v_win.user_id;

  perform public.poster_test_wheel_log(
    'redeem', v_win.user_id, p_staff_id, v_win.id, public.poster_test_wheel_vn_date(),
    coalesce(v_win.cost_vnd, 0),
    jsonb_build_object(
      'paidOrderVnd', v_win.paid_order_vnd,
      'orderNumber', v_win.order_number,
      'visitKind', v_win.visit_kind,
      'visitReason', v_win.visit_reason
    )
  );

  return jsonb_build_object('ok', true, 'win', to_jsonb(v_win));
end;
$$;

revoke all on function public.poster_test_wheel_cfg_int(jsonb, text, integer) from public, anon, authenticated;
revoke all on function public.poster_test_wheel_cfg_bool(jsonb, text, boolean) from public, anon, authenticated;
revoke all on function public.poster_test_wheel_vn_now() from public, anon, authenticated;
revoke all on function public.poster_test_wheel_vn_date() from public, anon, authenticated;
revoke all on function public.poster_test_wheel_week_start(date) from public, anon, authenticated;
revoke all on function public.poster_test_wheel_elapsed_fraction(jsonb) from public, anon, authenticated;
revoke all on function public.poster_test_wheel_paced_limit(integer, jsonb) from public, anon, authenticated;
revoke all on function public.poster_test_wheel_expire_wins() from public, anon, authenticated;
revoke all on function public.poster_test_wheel_public_id() from public, anon, authenticated;
revoke all on function public.poster_test_wheel_ensure_week(date) from public, anon, authenticated;
revoke all on function public.poster_test_wheel_log(text, uuid, uuid, uuid, date, integer, jsonb) from public, anon, authenticated;
revoke all on function public.poster_test_wheel_spin(uuid, text) from public, anon, authenticated;
revoke all on function public.poster_test_wheel_redeem(text, text, uuid, integer, uuid, text, text, text, timestamptz) from public, anon, authenticated;

grant execute on function public.poster_test_wheel_cfg_int(jsonb, text, integer) to service_role;
grant execute on function public.poster_test_wheel_cfg_bool(jsonb, text, boolean) to service_role;
grant execute on function public.poster_test_wheel_vn_now() to service_role;
grant execute on function public.poster_test_wheel_vn_date() to service_role;
grant execute on function public.poster_test_wheel_week_start(date) to service_role;
grant execute on function public.poster_test_wheel_elapsed_fraction(jsonb) to service_role;
grant execute on function public.poster_test_wheel_paced_limit(integer, jsonb) to service_role;
grant execute on function public.poster_test_wheel_expire_wins() to service_role;
grant execute on function public.poster_test_wheel_public_id() to service_role;
grant execute on function public.poster_test_wheel_ensure_week(date) to service_role;
grant execute on function public.poster_test_wheel_log(text, uuid, uuid, uuid, date, integer, jsonb) to service_role;
grant execute on function public.poster_test_wheel_spin(uuid, text) to service_role;
grant execute on function public.poster_test_wheel_redeem(text, text, uuid, integer, uuid, text, text, text, timestamptz) to service_role;
