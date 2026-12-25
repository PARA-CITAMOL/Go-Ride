-- Phase 2 · Step 1
-- Account profiles, role guard rails, and Row Level Security.
-- Apply this file before the shops migrations.

begin;

do $$
begin
  create type public.app_role as enum ('customer', 'shop_owner', 'admin');
exception
  when duplicate_object then null;
end
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  email text not null default '',
  phone text,
  avatar_url text,
  role public.app_role not null default 'customer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_full_name_length check (char_length(full_name) <= 120),
  constraint profiles_email_length check (char_length(email) <= 320),
  constraint profiles_phone_length check (phone is null or char_length(phone) <= 32)
);

create index if not exists profiles_role_idx on public.profiles (role);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $fn$
begin
  new.updated_at := now();
  return new;
end;
$fn$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Security-definer helper: reading profiles inside a profiles policy would otherwise recurse.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $fn$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
  );
$fn$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- Every new auth user gets a customer profile. Role comes from the table default,
-- never from user-supplied metadata.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  metadata jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, full_name, email, phone, avatar_url, role)
  values (
    new.id,
    left(coalesce(nullif(trim(metadata ->> 'full_name'), ''), ''), 120),
    left(coalesce(new.email, ''), 320),
    nullif(left(trim(coalesce(metadata ->> 'phone', '')), 32), ''),
    nullif(trim(metadata ->> 'avatar_url'), ''),
    'customer'
  )
  on conflict (id) do nothing;

  return new;
end;
$fn$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Role escalation guard. RLS controls who can update a row; this trigger controls
-- which columns may change, including when a row is updated through a helper RPC.
create or replace function public.enforce_profile_write_rules()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  is_platform_admin boolean := public.is_admin();
begin
  if tg_op = 'INSERT' then
    if actor is not null and not is_platform_admin then
      new.role := 'customer';
    end if;
    return new;
  end if;

  if new.id is distinct from old.id then
    raise exception 'Profile ids cannot be changed.' using errcode = '42501';
  end if;

  if actor is not null and not is_platform_admin then
    if new.role is distinct from old.role then
      raise exception 'Only RideLocal admins can change account roles.' using errcode = '42501';
    end if;
    if new.email is distinct from old.email then
      raise exception 'Email addresses are managed by authentication.' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$fn$;

drop trigger if exists profiles_enforce_write_rules on public.profiles;
create trigger profiles_enforce_write_rules
  before insert or update on public.profiles
  for each row execute function public.enforce_profile_write_rules();

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  to authenticated
  using (id = auth.uid());

drop policy if exists "profiles_select_admin" on public.profiles;
create policy "profiles_select_admin"
  on public.profiles for select
  to authenticated
  using (public.is_admin());

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  to authenticated
  with check (id = auth.uid() and role = 'customer');

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin"
  on public.profiles for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

revoke all on public.profiles from anon;
grant select, insert, update on public.profiles to authenticated;

commit;
