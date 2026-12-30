-- Poster-test wheel prizes last 2 hours after the win, not 24 hours.
-- Prize odds, discount caps, free-prize limits, and the jackpot ban stay unchanged.

insert into public.poster_test_wheel_settings_history (changed_by, old_config, new_config)
select
  null,
  config,
  jsonb_set(config, '{winExpiryHours}', '2'::jsonb, true)
from public.poster_test_wheel_settings
where id = 1
  and coalesce((config->>'winExpiryHours')::integer, 24) is distinct from 2;

update public.poster_test_wheel_settings
set
  config = jsonb_set(config, '{winExpiryHours}', '2'::jsonb, true),
  updated_at = now()
where id = 1
  and coalesce((config->>'winExpiryHours')::integer, 24) is distinct from 2;

do $$
declare
  def text;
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

  if position($expiry$'winExpiryHours', 24$expiry$ in def) = 0
     and position($expiry$'winExpiryHours', 2$expiry$ in def) = 0 then
    raise exception 'winExpiryHours fallback not found in poster_test_wheel_spin';
  end if;

  def := replace(def, $expiry$'winExpiryHours', 24$expiry$, $expiry$'winExpiryHours', 2$expiry$);
  execute def;
end;
$$;

-- Shorten only still-active unredeemed wins whose stored expiry is longer than 2 hours after the win.
-- Wins already older than 2 hours become expired rather than getting extra time.
update public.poster_test_wheel_wins
set expires_at = won_at + interval '2 hours'
where status = 'active'
  and redeemed_at is null
  and expires_at > won_at + interval '2 hours';

select public.poster_test_wheel_expire_wins();

update public.poster_test_users u
set
  wheel_active_bonus = u.wheel_active_bonus || jsonb_build_object(
    'expiresAt', floor(extract(epoch from w.expires_at) * 1000)::bigint,
    'status', w.status,
    'redeemed', w.status = 'redeemed'
  ),
  updated_at = now()
from public.poster_test_wheel_wins w
where w.user_id = u.id
  and u.wheel_active_bonus is not null
  and (
    u.wheel_active_bonus->>'publicId' = w.public_id
    or u.wheel_active_bonus->>'id' = w.public_id
  );

update public.poster_test_users u
set
  wheel_last_result = jsonb_set(
    u.wheel_last_result,
    '{win}',
    (u.wheel_last_result->'win') || jsonb_build_object(
      'expiresAt', floor(extract(epoch from w.expires_at) * 1000)::bigint,
      'status', w.status,
      'redeemed', w.status = 'redeemed'
    )
  ),
  updated_at = now()
from public.poster_test_wheel_wins w
where w.user_id = u.id
  and u.wheel_last_result is not null
  and u.wheel_last_result->'win' is not null
  and u.wheel_last_result->'win' <> 'null'::jsonb
  and (
    u.wheel_last_result->'win'->>'publicId' = w.public_id
    or u.wheel_last_result->'win'->>'id' = w.public_id
  );

update public.poster_test_wheel_spins s
set result = jsonb_set(
  s.result,
  '{win}',
  (s.result->'win') || jsonb_build_object(
    'expiresAt', floor(extract(epoch from w.expires_at) * 1000)::bigint,
    'status', w.status,
    'redeemed', w.status = 'redeemed'
  )
)
from public.poster_test_wheel_wins w
where s.win_id = w.id
  and s.result ? 'win'
  and s.result->'win' is not null
  and s.result->'win' <> 'null'::jsonb;
