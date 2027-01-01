-- Guest wheel bonuses may drop only from 17:00 inclusive until 05:00 exclusive, Asia/Ho_Chi_Minh.
-- Outside that window a guest spin lands on a miss and does not issue a prize.
-- Free beer is limited to one real prize every 2 days.
-- Cocktail −50% is capped at 2 per day. Infusion −50% is capped at 10 per day.
-- Sector weights stay unchanged. Tester spins stay on the TypeScript path.
-- Today's already-marked test wins stay unchanged.

insert into public.poster_test_wheel_settings_history (changed_by, old_config, new_config)
select
  null,
  config,
  config || jsonb_build_object(
    'businessStartHour', 17,
    'businessDurationHours', 12,
    'beerDailyLimit', 1,
    'beerIntervalDays', 2,
    'discountCocktailDailyLimit', 2,
    'discountTinctureDailyLimit', 10
  )
from public.poster_test_wheel_settings
where id = 1;

update public.poster_test_wheel_settings
set
  config = config || jsonb_build_object(
    'businessStartHour', 17,
    'businessDurationHours', 12,
    'beerDailyLimit', 1,
    'beerIntervalDays', 2,
    'discountCocktailDailyLimit', 2,
    'discountTinctureDailyLimit', 10
  ),
  updated_at = now()
where id = 1;

create or replace function public.poster_test_wheel_bonus_hours_open(p_cfg jsonb)
returns boolean language plpgsql stable as $$
declare
  v_now timestamp := public.poster_test_wheel_vn_now();
  v_start integer := public.poster_test_wheel_cfg_int(p_cfg, 'businessStartHour', 17);
  v_duration integer := greatest(public.poster_test_wheel_cfg_int(p_cfg, 'businessDurationHours', 12), 1);
  v_hour numeric := extract(hour from v_now) + extract(minute from v_now) / 60.0;
  v_elapsed numeric;
begin
  v_elapsed := v_hour - v_start;
  if v_elapsed < 0 then
    v_elapsed := v_elapsed + 24;
  end if;
  -- Start hour is inclusive. End hour (start + duration) is exclusive.
  return v_elapsed < v_duration;
end;
$$;

create or replace function public.poster_test_wheel_beer_interval_open(p_cfg jsonb)
returns boolean language plpgsql stable as $$
declare
  v_days integer := greatest(public.poster_test_wheel_cfg_int(p_cfg, 'beerIntervalDays', 2), 1);
begin
  return not exists (
    select 1
    from public.poster_test_wheel_wins
    where prize_kind = 'beer'
      and coalesce(is_test, false) = false
      and status is distinct from 'cancelled'
      and won_at > now() - make_interval(days => v_days)
  );
end;
$$;

revoke all on function public.poster_test_wheel_bonus_hours_open(jsonb) from public, anon, authenticated;
grant execute on function public.poster_test_wheel_bonus_hours_open(jsonb) to service_role;
revoke all on function public.poster_test_wheel_beer_interval_open(jsonb) from public, anon, authenticated;
grant execute on function public.poster_test_wheel_beer_interval_open(jsonb) to service_role;

do $$
declare
  def text;
  jackpot_line text := '  v_weights[8] := 0;';
  pick_line text := '  v_is_loss := v_kind is null;';
  beer_weight_line text := '    v_weights[4] := greatest(public.poster_test_wheel_cfg_int(v_cfg, ''weightBeer'', 2), 0);';
  beer_issue_line text := '        and issued_beer < public.poster_test_wheel_cfg_int(v_cfg, ''beerDailyLimit'', 1)';
begin
  select pg_get_functiondef(p.oid)
    into def
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'poster_test_wheel_spin'
  limit 1;

  if def is null then
    raise exception 'poster_test_wheel_spin is missing';
  end if;

  def := replace(def, chr(13), '');
  def := replace(def, '''discountCocktailDailyLimit'', 4', '''discountCocktailDailyLimit'', 2');
  def := replace(def, '''discountTinctureDailyLimit'', 8', '''discountTinctureDailyLimit'', 10');
  def := replace(def, '''discountTinctureDailyLimit'', 15', '''discountTinctureDailyLimit'', 10');

  if position('poster_test_wheel_bonus_hours_open' in def) = 0 then
    if position(jackpot_line in def) = 0 then
      raise exception 'jackpot weight gate not found in poster_test_wheel_spin';
    end if;
    def := replace(
      def,
      jackpot_line,
      jackpot_line || chr(10) ||
      '  if not public.poster_test_wheel_bonus_hours_open(v_cfg) then' || chr(10) ||
      '    v_weights[2] := 0;' || chr(10) ||
      '    v_weights[3] := 0;' || chr(10) ||
      '    v_weights[4] := 0;' || chr(10) ||
      '    v_weights[6] := 0;' || chr(10) ||
      '    v_weights[7] := 0;' || chr(10) ||
      '    v_weights[8] := 0;' || chr(10) ||
      '    if v_weights[1] <= 0 and v_weights[5] <= 0 then' || chr(10) ||
      '      v_weights[1] := 1;' || chr(10) ||
      '      v_weights[5] := 1;' || chr(10) ||
      '    end if;' || chr(10) ||
      '  end if;'
    );

    if position(pick_line in def) = 0 then
      raise exception 'prize pick assignment not found in poster_test_wheel_spin';
    end if;
    def := replace(
      def,
      pick_line,
      pick_line || chr(10) ||
      '  if v_kind is not null and not public.poster_test_wheel_bonus_hours_open(v_cfg) then' || chr(10) ||
      '    v_kind := null;' || chr(10) ||
      '    v_is_loss := true;' || chr(10) ||
      '    v_idx := 0;' || chr(10) ||
      '    v_cost := 0;' || chr(10) ||
      '  end if;'
    );
  end if;

  if position('poster_test_wheel_beer_interval_open' in def) = 0 then
    if position(beer_weight_line in def) = 0 then
      raise exception 'beer weight assignment not found in poster_test_wheel_spin';
    end if;
    def := replace(
      def,
      beer_weight_line,
      beer_weight_line || chr(10) ||
      '  if not public.poster_test_wheel_beer_interval_open(v_cfg) then' || chr(10) ||
      '    v_weights[4] := 0;' || chr(10) ||
      '  end if;'
    );

    if position(beer_issue_line in def) = 0 then
      raise exception 'beer issue cap not found in poster_test_wheel_spin';
    end if;
    def := replace(
      def,
      beer_issue_line,
      beer_issue_line || chr(10) ||
      '        and public.poster_test_wheel_beer_interval_open(v_cfg)'
    );
  end if;

  execute def;
end;
$$;
