-- Additive poster-test login: phone + hashed PIN on the existing user table.
-- Does not drop users, bonuses, orders, or wheel state.

alter table public.poster_test_users
  add column if not exists phone text,
  add column if not exists pin_hash text;

alter table public.poster_test_users
  drop constraint if exists poster_test_users_provider_check;

alter table public.poster_test_users
  add constraint poster_test_users_provider_check
  check (provider in ('google', 'telegram', 'phone'));

alter table public.poster_test_users
  drop constraint if exists poster_test_users_provider_identity;

alter table public.poster_test_users
  add constraint poster_test_users_provider_identity check (
    email is not null
    or telegram_id is not null
    or (phone is not null and pin_hash is not null)
  );

alter table public.poster_test_users
  drop constraint if exists poster_test_users_phone_pin;

alter table public.poster_test_users
  add constraint poster_test_users_phone_pin check (
    (phone is null and pin_hash is null)
    or (phone is not null and pin_hash is not null)
  );

create unique index if not exists poster_test_users_phone_key
  on public.poster_test_users (phone)
  where phone is not null;
