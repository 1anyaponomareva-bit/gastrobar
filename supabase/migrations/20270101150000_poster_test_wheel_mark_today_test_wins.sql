-- Mark 1 Jan 2027 ICT wheel prizes as test wins.
-- Additive column only. Does not delete rows or reset the database.
-- Today's test prizes stop counting toward daily/weekly prize limits.

alter table public.poster_test_wheel_wins
  add column if not exists is_test boolean not null default false;

create index if not exists poster_test_wheel_wins_is_test_won_at_idx
  on public.poster_test_wheel_wins (is_test, won_at desc);

begin;

-- Tester-mode wins from any day stay visible later, but they are not real guest prizes.
update public.poster_test_wheel_wins w
set is_test = true
from public.poster_test_wheel_spins s
where s.win_id = w.id
  and coalesce((s.result->>'test')::boolean, false) = true
  and w.is_test = false;

-- Free limits consumed by today's real-path prize spins, then mark every prize won today as test.
do $$
declare
  v_from timestamptz := timestamptz '2027-01-01 00:00:00+07';
  v_to timestamptz := timestamptz '2027-01-02 00:00:00+07';
  v_day date := date '2027-01-01';
  v_week date := date '2026-12-28';
  v_tincture integer := 0;
  v_beer integer := 0;
  v_cocktail integer := 0;
  v_discount_cocktail integer := 0;
  v_discount_tincture integer := 0;
  v_jackpot integer := 0;
  v_free_cost integer := 0;
  v_discount_cost integer := 0;
  v_jackpot_cost integer := 0;
begin
  if exists (
    select 1
    from public.poster_test_wheel_ops
    where op_type = 'settings'
      and details->>'reason' = 'mark_2027_01_01_test_wins'
  ) then
    return;
  end if;

  select
    count(*) filter (where w.prize_kind = 'tincture'),
    count(*) filter (where w.prize_kind = 'beer'),
    count(*) filter (where w.prize_kind = 'cocktail'),
    count(*) filter (where w.prize_kind = 'discount_cocktail'),
    count(*) filter (where w.prize_kind = 'discount_tincture'),
    count(*) filter (where w.prize_kind = 'jackpot'),
    coalesce(sum(w.cost_vnd) filter (where w.prize_kind in ('tincture', 'beer', 'cocktail')), 0),
    coalesce(sum(w.cost_vnd) filter (where w.prize_kind in ('discount_cocktail', 'discount_tincture')), 0),
    coalesce(sum(w.cost_vnd) filter (where w.prize_kind = 'jackpot'), 0)
  into
    v_tincture,
    v_beer,
    v_cocktail,
    v_discount_cocktail,
    v_discount_tincture,
    v_jackpot,
    v_free_cost,
    v_discount_cost,
    v_jackpot_cost
  from public.poster_test_wheel_wins w
  left join public.poster_test_wheel_spins s on s.win_id = w.id
  where w.won_at >= v_from
    and w.won_at < v_to
    and w.is_test = false
    and coalesce((s.result->>'test')::boolean, false) = false;

  update public.poster_test_wheel_days
  set
    issued_tincture = greatest(issued_tincture - v_tincture, 0),
    issued_beer = greatest(issued_beer - v_beer, 0),
    issued_cocktail = greatest(issued_cocktail - v_cocktail, 0),
    issued_discount_cocktail = greatest(issued_discount_cocktail - v_discount_cocktail, 0),
    issued_discount_tincture = greatest(issued_discount_tincture - v_discount_tincture, 0),
    reserved_free_cost_vnd = greatest(reserved_free_cost_vnd - v_free_cost, 0),
    discount_cost_vnd = greatest(discount_cost_vnd - v_discount_cost, 0),
    jackpot_issued = greatest(jackpot_issued - v_jackpot, 0),
    jackpot_cost_vnd = greatest(jackpot_cost_vnd - v_jackpot_cost, 0),
    updated_at = now()
  where business_date = v_day;

  update public.poster_test_wheel_weeks
  set
    reserved_free_cost_vnd = greatest(reserved_free_cost_vnd - v_free_cost, 0),
    issued_cocktail = greatest(issued_cocktail - v_cocktail, 0),
    updated_at = now()
  where week_start = v_week;

  update public.poster_test_wheel_wins
  set
    is_test = true,
    status = case when status = 'active' then 'cancelled' else status end,
    cancelled_at = case when status = 'active' then now() else cancelled_at end
  where won_at >= v_from
    and won_at < v_to;

  update public.poster_test_wheel_spins s
  set result = coalesce(s.result, '{}'::jsonb) || jsonb_build_object('test', true)
  where s.business_date = v_day
    and s.win_id is not null;

  update public.poster_test_users u
  set
    wheel_active_bonus = null,
    updated_at = now()
  where u.wheel_active_bonus is not null
    and exists (
      select 1
      from public.poster_test_wheel_wins w
      where w.user_id = u.id
        and w.won_at >= v_from
        and w.won_at < v_to
        and w.public_id = u.wheel_active_bonus->>'id'
    );

  insert into public.poster_test_wheel_ops (op_type, amount_vnd, business_date, details)
  values (
    'settings',
    0,
    v_day,
    jsonb_build_object(
      'reason', 'mark_2027_01_01_test_wins',
      'freedTincture', v_tincture,
      'freedDiscountCocktail', v_discount_cocktail,
      'freedDiscountTincture', v_discount_tincture,
      'freedFreeCostVnd', v_free_cost
    )
  );
end;
$$;

commit;
