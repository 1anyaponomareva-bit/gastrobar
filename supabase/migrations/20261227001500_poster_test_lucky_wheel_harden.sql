-- Lucky Wheel follow-up: lock RPCs to service_role, start the 14-day test window,
-- and generate this week's cocktail days without exposing them to clients.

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

update public.poster_test_wheel_settings
set
  config = config
    || jsonb_build_object(
      'testPeriodStart',
      coalesce(nullif(config->>'testPeriodStart', ''), to_char(public.poster_test_wheel_vn_date(), 'YYYY-MM-DD')),
      'testPeriodEnd',
      coalesce(
        nullif(config->>'testPeriodEnd', ''),
        to_char(public.poster_test_wheel_vn_date() + 13, 'YYYY-MM-DD')
      )
    ),
  updated_at = now()
where id = 1
  and (
    coalesce(config->>'testPeriodStart', '') = ''
    or coalesce(config->>'testPeriodEnd', '') = ''
  );

insert into public.poster_test_wheel_settings_history (changed_by, old_config, new_config)
select null, null, config
from public.poster_test_wheel_settings
where id = 1
  and not exists (
    select 1 from public.poster_test_wheel_settings_history
  );

select public.poster_test_wheel_ensure_week(public.poster_test_wheel_vn_date());
