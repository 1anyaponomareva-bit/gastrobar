-- Enable poster-test percentage discounts, keep discount odds above free prizes,
-- and ban jackpot wins even if later settings try to turn jackpot on.

insert into public.poster_test_wheel_settings_history (changed_by, old_config, new_config)
select null, config, config || jsonb_build_object(
    'discountEnabled', true,
    'weightDiscountCocktail', 3,
    'weightDiscountTincture', 6,
    'discountCocktailDailyLimit', 1,
    'discountTinctureDailyLimit', 2,
    'discountCocktailCostVnd', 70000,
    'discountTinctureCostVnd', 30000,
    'discountFinancialLimitVnd', 70000,
    'discountCocktailDrinks', jsonb_build_array(
      'daiquiri', 'gimlet', 'white-russian', 'whisky-cola', 'gin-tonic', 'mojito'
    ),
    'discountTinctureDrinks', jsonb_build_array(
      'pineapple-ginger-honey', 'limoncello', 'pineapple-vanilla', 'orange-cinnamon',
      'grapefruit-rosemary', 'cranberry', 'coffee-chocolate', 'raspberry-rose',
      'mango-passionfruit', 'passionfruit', 'apple-strudel', 'blueberry',
      'cherry-chocolate', 'strawberry-cream', 'applekivi', 'dragonfrukt', 'lichi'
    ),
    'jackpotEnabled', false,
    'weightJackpot', 0,
    'jackpotDailyLimit', 0,
    'jackpotBudgetVnd', 0
  )
from public.poster_test_wheel_settings
where id = 1;

update public.poster_test_wheel_settings
set
  config = config || jsonb_build_object(
    'discountEnabled', true,
    'weightDiscountCocktail', 3,
    'weightDiscountTincture', 6,
    'discountCocktailDailyLimit', 1,
    'discountTinctureDailyLimit', 2,
    'discountCocktailCostVnd', 70000,
    'discountTinctureCostVnd', 30000,
    'discountFinancialLimitVnd', 70000,
    'discountCocktailDrinks', jsonb_build_array(
      'daiquiri', 'gimlet', 'white-russian', 'whisky-cola', 'gin-tonic', 'mojito'
    ),
    'discountTinctureDrinks', jsonb_build_array(
      'pineapple-ginger-honey', 'limoncello', 'pineapple-vanilla', 'orange-cinnamon',
      'grapefruit-rosemary', 'cranberry', 'coffee-chocolate', 'raspberry-rose',
      'mango-passionfruit', 'passionfruit', 'apple-strudel', 'blueberry',
      'cherry-chocolate', 'strawberry-cream', 'applekivi', 'dragonfrukt', 'lichi'
    ),
    'jackpotEnabled', false,
    'weightJackpot', 0,
    'jackpotDailyLimit', 0,
    'jackpotBudgetVnd', 0
  ),
  updated_at = now()
where id = 1;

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

  -- Jackpot stays on the wheel face, but it must never be selected.
  v_weights[8] := 0;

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

  if v_kind = 'jackpot' then
    v_kind := null;
    v_is_loss := true;
    v_idx := 4;
    v_cost := 0;
  end if;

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
    v_kind := null; v_is_loss := true; v_idx := 4; v_cost := 0;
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

revoke all on function public.poster_test_wheel_spin(uuid, text) from public, anon, authenticated;
grant execute on function public.poster_test_wheel_spin(uuid, text) to service_role;
