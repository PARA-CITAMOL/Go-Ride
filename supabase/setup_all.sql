-- RideLocal Phase 2 · one-shot bootstrap (generated from supabase/migrations)
-- Paste this whole file into the Supabase SQL Editor and press Run.
-- The files in supabase/migrations/ remain the source of truth.

begin;
-- Phase 2 · Step 1
-- Account profiles, role guard rails, and Row Level Security.
-- Apply this file before the shops migrations.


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

-- Phase 2 · Step 2
-- Rental shops and shop team members, with verification guard rails and RLS.
-- Apply after 20251124100000_phase2_profiles_and_roles.sql.


do $$
begin
  create type public.verification_status as enum ('pending', 'approved', 'rejected', 'suspended');
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  create type public.shop_member_role as enum ('owner', 'manager', 'staff');
exception
  when duplicate_object then null;
end
$$;

create table if not exists public.shops (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  phone text,
  email text,
  address text,
  city text,
  latitude double precision,
  longitude double precision,
  logo_url text,
  verification_status public.verification_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint shops_name_length check (char_length(name) between 2 and 120),
  constraint shops_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  constraint shops_description_length check (description is null or char_length(description) <= 2000),
  constraint shops_phone_length check (phone is null or char_length(phone) <= 32),
  constraint shops_email_length check (email is null or char_length(email) <= 320),
  constraint shops_address_length check (address is null or char_length(address) <= 240),
  constraint shops_city_length check (city is null or char_length(city) <= 120),
  constraint shops_latitude_range check (latitude is null or latitude between -90 and 90),
  constraint shops_longitude_range check (longitude is null or longitude between -180 and 180)
);

create index if not exists shops_owner_id_idx on public.shops (owner_id);
create index if not exists shops_verification_status_idx on public.shops (verification_status);
create index if not exists shops_city_idx on public.shops (city);

create table if not exists public.shop_members (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  member_role public.shop_member_role not null default 'staff',
  created_at timestamptz not null default now(),
  unique (shop_id, user_id)
);

create index if not exists shop_members_user_id_idx on public.shop_members (user_id);
create index if not exists shop_members_shop_id_idx on public.shop_members (shop_id);

drop trigger if exists shops_set_updated_at on public.shops;
create trigger shops_set_updated_at
  before update on public.shops
  for each row execute function public.set_updated_at();

-- Membership helpers are security definer so shop policies can reference
-- shop_members without recursive RLS evaluation.
create or replace function public.is_shop_member(target_shop uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $fn$
  select exists (
    select 1
    from public.shop_members m
    where m.shop_id = target_shop
      and m.user_id = auth.uid()
  );
$fn$;

create or replace function public.is_shop_owner(target_shop uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $fn$
  select exists (
    select 1
    from public.shops s
    where s.id = target_shop
      and s.owner_id = auth.uid()
  );
$fn$;

revoke all on function public.is_shop_member(uuid) from public;
revoke all on function public.is_shop_owner(uuid) from public;
grant execute on function public.is_shop_member(uuid) to authenticated;
grant execute on function public.is_shop_owner(uuid) to authenticated;

-- Owners may edit business details but never their own status, ownership or handle.
create or replace function public.enforce_shop_write_rules()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  is_platform_admin boolean := public.is_admin();
begin
  new.name := trim(new.name);
  new.slug := lower(trim(new.slug));
  new.description := nullif(trim(coalesce(new.description, '')), '');
  new.phone := nullif(trim(coalesce(new.phone, '')), '');
  new.email := nullif(trim(coalesce(new.email, '')), '');
  new.address := nullif(trim(coalesce(new.address, '')), '');
  new.city := nullif(trim(coalesce(new.city, '')), '');

  if tg_op = 'INSERT' then
    if actor is not null and not is_platform_admin then
      new.owner_id := actor;
      new.verification_status := 'pending';
    end if;
    return new;
  end if;

  if actor is not null and not is_platform_admin then
    if new.verification_status is distinct from old.verification_status then
      raise exception 'Only RideLocal admins can change shop verification status.' using errcode = '42501';
    end if;
    if new.owner_id is distinct from old.owner_id then
      raise exception 'Shop ownership cannot be changed from the dashboard.' using errcode = '42501';
    end if;
    if new.slug is distinct from old.slug then
      raise exception 'Shop handles are managed by RideLocal.' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$fn$;

drop trigger if exists shops_enforce_write_rules on public.shops;
create trigger shops_enforce_write_rules
  before insert or update on public.shops
  for each row execute function public.enforce_shop_write_rules();

-- Approval promotes the owner account once, through a trusted path.
create or replace function public.sync_shop_owner_role()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
begin
  if new.verification_status = 'approved' and old.verification_status is distinct from 'approved' then
    update public.profiles
    set role = 'shop_owner'
    where id = new.owner_id
      and role = 'customer';
  end if;

  return new;
end;
$fn$;

drop trigger if exists shops_sync_owner_role on public.shops;
create trigger shops_sync_owner_role
  after update of verification_status on public.shops
  for each row execute function public.sync_shop_owner_role();

alter table public.shops enable row level security;
alter table public.shop_members enable row level security;

drop policy if exists "shops_select_public" on public.shops;
create policy "shops_select_public"
  on public.shops for select
  to anon, authenticated
  using (verification_status = 'approved');

drop policy if exists "shops_select_owner" on public.shops;
create policy "shops_select_owner"
  on public.shops for select
  to authenticated
  using (owner_id = auth.uid());

drop policy if exists "shops_select_member" on public.shops;
create policy "shops_select_member"
  on public.shops for select
  to authenticated
  using (public.is_shop_member(id));

drop policy if exists "shops_select_admin" on public.shops;
create policy "shops_select_admin"
  on public.shops for select
  to authenticated
  using (public.is_admin());

drop policy if exists "shops_insert_own_pending" on public.shops;
create policy "shops_insert_own_pending"
  on public.shops for insert
  to authenticated
  with check (owner_id = auth.uid() and verification_status = 'pending');

drop policy if exists "shops_insert_admin" on public.shops;
create policy "shops_insert_admin"
  on public.shops for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "shops_update_owner" on public.shops;
create policy "shops_update_owner"
  on public.shops for update
  to authenticated
  using (owner_id = auth.uid())
  with check (owner_id = auth.uid());

drop policy if exists "shops_update_admin" on public.shops;
create policy "shops_update_admin"
  on public.shops for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "shops_delete_admin" on public.shops;
create policy "shops_delete_admin"
  on public.shops for delete
  to authenticated
  using (public.is_admin());

drop policy if exists "shop_members_select_authorized" on public.shop_members;
create policy "shop_members_select_authorized"
  on public.shop_members for select
  to authenticated
  using (
    public.is_shop_member(shop_id)
    or public.is_shop_owner(shop_id)
    or public.is_admin()
  );

-- Nobody can add themselves; only the shop owner or an admin manages the team.
drop policy if exists "shop_members_insert_owner" on public.shop_members;
create policy "shop_members_insert_owner"
  on public.shop_members for insert
  to authenticated
  with check (
    public.is_admin()
    or (
      public.is_shop_owner(shop_id)
      and user_id <> auth.uid()
      and member_role <> 'owner'
    )
  );

drop policy if exists "shop_members_update_admin" on public.shop_members;
create policy "shop_members_update_admin"
  on public.shop_members for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "shop_members_delete_owner" on public.shop_members;
create policy "shop_members_delete_owner"
  on public.shop_members for delete
  to authenticated
  using (
    public.is_admin()
    or (
      public.is_shop_owner(shop_id)
      and user_id <> auth.uid()
      and member_role <> 'owner'
    )
  );

grant select on public.shops to anon, authenticated;
grant insert, update, delete on public.shops to authenticated;
revoke all on public.shop_members from anon;
grant select, insert, update, delete on public.shop_members to authenticated;

-- Phase 2 · Step 3
-- Atomic shop application + admin verification RPCs.
-- Apply after 20251124101000_phase2_shops_and_members.sql.


create or replace function public.create_shop_application(
  p_name text,
  p_phone text,
  p_address text,
  p_city text,
  p_email text default null,
  p_description text default null
)
returns public.shops
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  applicant uuid := auth.uid();
  v_name text := nullif(trim(p_name), '');
  v_phone text := nullif(trim(p_phone), '');
  v_address text := nullif(trim(p_address), '');
  v_city text := nullif(trim(p_city), '');
  v_email text := nullif(trim(p_email), '');
  v_description text := nullif(trim(p_description), '');
  v_base_slug text;
  v_slug text;
  v_suffix integer := 0;
  existing public.shops;
  shop_row public.shops;
begin
  if applicant is null then
    raise exception 'You must be signed in to apply as a rental shop.' using errcode = '42501';
  end if;

  if v_name is null or char_length(v_name) < 2 then
    raise exception 'Enter a shop name with at least 2 characters.' using errcode = '22023';
  end if;
  if char_length(v_name) > 120 then
    raise exception 'Shop names must be 120 characters or fewer.' using errcode = '22023';
  end if;
  if v_phone is null or char_length(v_phone) < 5 then
    raise exception 'Enter a shop contact phone number.' using errcode = '22023';
  end if;
  if char_length(v_phone) > 32 then
    raise exception 'Phone numbers must be 32 characters or fewer.' using errcode = '22023';
  end if;
  if v_address is null or char_length(v_address) < 5 then
    raise exception 'Enter the shop street address.' using errcode = '22023';
  end if;
  if char_length(v_address) > 240 then
    raise exception 'Addresses must be 240 characters or fewer.' using errcode = '22023';
  end if;
  if v_city is null or char_length(v_city) < 2 then
    raise exception 'Enter the city where the shop operates.' using errcode = '22023';
  end if;
  if char_length(v_city) > 120 then
    raise exception 'City names must be 120 characters or fewer.' using errcode = '22023';
  end if;
  if v_email is not null and (char_length(v_email) > 320 or position('@' in v_email) < 2) then
    raise exception 'Enter a valid shop email address.' using errcode = '22023';
  end if;
  if v_description is not null and char_length(v_description) > 2000 then
    raise exception 'Descriptions must be 2000 characters or fewer.' using errcode = '22023';
  end if;

  -- Replaying the application (for example after email confirmation) is safe.
  select *
  into existing
  from public.shops s
  where s.owner_id = applicant
    and lower(s.name) = lower(v_name)
  order by s.created_at
  limit 1;

  if existing.id is not null then
    return existing;
  end if;

  v_base_slug := lower(regexp_replace(v_name, '[^a-zA-Z0-9]+', '-', 'g'));
  v_base_slug := trim(both '-' from v_base_slug);
  if v_base_slug = '' then
    v_base_slug := 'shop';
  end if;
  v_base_slug := left(v_base_slug, 48);

  loop
    v_slug := v_base_slug || case when v_suffix = 0 then '' else '-' || v_suffix::text end;
    exit when not exists (select 1 from public.shops s where s.slug = v_slug);
    v_suffix := v_suffix + 1;
  end loop;

  insert into public.shops (
    name,
    slug,
    description,
    owner_id,
    phone,
    email,
    address,
    city,
    verification_status
  )
  values (
    v_name,
    v_slug,
    v_description,
    applicant,
    v_phone,
    v_email,
    v_address,
    v_city,
    'pending'
  )
  returning * into shop_row;

  insert into public.shop_members (shop_id, user_id, member_role)
  values (shop_row.id, applicant, 'owner')
  on conflict (shop_id, user_id) do nothing;

  return shop_row;
end;
$fn$;

create or replace function public.review_shop_application(
  p_shop_id uuid,
  p_status public.verification_status
)
returns public.shops
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  shop_row public.shops;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Only RideLocal admins can review shop applications.' using errcode = '42501';
  end if;

  update public.shops
  set verification_status = p_status
  where id = p_shop_id
  returning * into shop_row;

  if shop_row.id is null then
    raise exception 'Shop not found.' using errcode = 'P0002';
  end if;

  return shop_row;
end;
$fn$;

revoke all on function public.create_shop_application(text, text, text, text, text, text) from public;
revoke all on function public.review_shop_application(uuid, public.verification_status) from public;
grant execute on function public.create_shop_application(text, text, text, text, text, text) to authenticated;
grant execute on function public.review_shop_application(uuid, public.verification_status) to authenticated;

commit;

-- ===========================================================================
-- Phase 3 · Rental shop management
-- Mirrors supabase/migrations/20251124110000_phase3_shop_profiles_and_storage.sql
-- ===========================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Shop profile columns
-- ---------------------------------------------------------------------------

alter table public.shops
  add column if not exists region text,
  add column if not exists cover_image_url text,
  add column if not exists rejection_reason text,
  add column if not exists reviewed_by uuid references public.profiles (id) on delete set null,
  add column if not exists reviewed_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'shops_region_length'
  ) then
    alter table public.shops
      add constraint shops_region_length check (region is null or char_length(region) <= 120);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'shops_logo_url_length'
  ) then
    alter table public.shops
      add constraint shops_logo_url_length check (logo_url is null or char_length(logo_url) <= 2048);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'shops_cover_image_url_length'
  ) then
    alter table public.shops
      add constraint shops_cover_image_url_length check (
        cover_image_url is null or char_length(cover_image_url) <= 2048
      );
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'shops_rejection_reason_length'
  ) then
    alter table public.shops
      add constraint shops_rejection_reason_length check (
        rejection_reason is null or char_length(rejection_reason) <= 1000
      );
  end if;
end
$$;

create index if not exists shops_region_idx on public.shops (region);
create index if not exists shops_name_lower_idx on public.shops (lower(name));

-- ---------------------------------------------------------------------------
-- 2. Write guard rails
--    Owners may edit business details. Status, review metadata, ownership and
--    the public handle stay under admin control. Workflow RPCs raise
--    ridelocal.shop_workflow for the single transaction they run in.
-- ---------------------------------------------------------------------------

create or replace function public.enforce_shop_write_rules()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  is_platform_admin boolean := public.is_admin();
  workflow_active boolean := coalesce(current_setting('ridelocal.shop_workflow', true), '') = 'on';
begin
  new.name := trim(new.name);
  new.slug := lower(trim(new.slug));
  new.description := nullif(trim(coalesce(new.description, '')), '');
  new.phone := nullif(trim(coalesce(new.phone, '')), '');
  new.email := nullif(trim(coalesce(new.email, '')), '');
  new.address := nullif(trim(coalesce(new.address, '')), '');
  new.city := nullif(trim(coalesce(new.city, '')), '');
  new.region := nullif(trim(coalesce(new.region, '')), '');
  new.cover_image_url := nullif(trim(coalesce(new.cover_image_url, '')), '');
  new.logo_url := nullif(trim(coalesce(new.logo_url, '')), '');

  if tg_op = 'INSERT' then
    if actor is not null and not is_platform_admin then
      new.owner_id := actor;
      new.verification_status := 'pending';
      new.rejection_reason := null;
      new.reviewed_by := null;
      new.reviewed_at := null;
    end if;
    return new;
  end if;

  if actor is not null and not is_platform_admin and not workflow_active then
    if new.verification_status is distinct from old.verification_status then
      raise exception 'Only RideLocal admins can change shop verification status.' using errcode = '42501';
    end if;
    if new.rejection_reason is distinct from old.rejection_reason then
      raise exception 'Review notes are managed by RideLocal admins.' using errcode = '42501';
    end if;
    if new.reviewed_by is distinct from old.reviewed_by
      or new.reviewed_at is distinct from old.reviewed_at then
      raise exception 'Review metadata is managed by RideLocal admins.' using errcode = '42501';
    end if;
    if new.owner_id is distinct from old.owner_id then
      raise exception 'Shop ownership cannot be changed from the dashboard.' using errcode = '42501';
    end if;
    if new.slug is distinct from old.slug then
      raise exception 'Shop handles are managed by RideLocal.' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$fn$;

drop trigger if exists shops_enforce_write_rules on public.shops;
create trigger shops_enforce_write_rules
  before insert or update on public.shops
  for each row execute function public.enforce_shop_write_rules();

-- ---------------------------------------------------------------------------
-- 3. Application RPCs
-- ---------------------------------------------------------------------------

drop function if exists public.create_shop_application(text, text, text, text, text, text);

create or replace function public.create_shop_application(
  p_name text,
  p_phone text,
  p_address text,
  p_city text,
  p_email text default null,
  p_description text default null,
  p_region text default null
)
returns public.shops
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  applicant uuid := auth.uid();
  v_name text := nullif(trim(p_name), '');
  v_phone text := nullif(trim(p_phone), '');
  v_address text := nullif(trim(p_address), '');
  v_city text := nullif(trim(p_city), '');
  v_email text := nullif(trim(p_email), '');
  v_description text := nullif(trim(p_description), '');
  v_region text := nullif(trim(p_region), '');
  v_base_slug text;
  v_slug text;
  v_suffix integer := 0;
  existing public.shops;
  shop_row public.shops;
begin
  if applicant is null then
    raise exception 'You must be signed in to apply as a rental shop.' using errcode = '42501';
  end if;

  if v_name is null or char_length(v_name) < 2 then
    raise exception 'Enter a shop name with at least 2 characters.' using errcode = '22023';
  end if;
  if char_length(v_name) > 120 then
    raise exception 'Shop names must be 120 characters or fewer.' using errcode = '22023';
  end if;
  if v_phone is null or char_length(v_phone) < 5 then
    raise exception 'Enter a shop contact phone number.' using errcode = '22023';
  end if;
  if char_length(v_phone) > 32 then
    raise exception 'Phone numbers must be 32 characters or fewer.' using errcode = '22023';
  end if;
  if v_address is null or char_length(v_address) < 5 then
    raise exception 'Enter the shop street address.' using errcode = '22023';
  end if;
  if char_length(v_address) > 240 then
    raise exception 'Addresses must be 240 characters or fewer.' using errcode = '22023';
  end if;
  if v_city is null or char_length(v_city) < 2 then
    raise exception 'Enter the city where the shop operates.' using errcode = '22023';
  end if;
  if char_length(v_city) > 120 then
    raise exception 'City names must be 120 characters or fewer.' using errcode = '22023';
  end if;
  if v_region is not null and char_length(v_region) > 120 then
    raise exception 'Region names must be 120 characters or fewer.' using errcode = '22023';
  end if;
  if v_email is not null and (char_length(v_email) > 320 or position('@' in v_email) < 2) then
    raise exception 'Enter a valid shop email address.' using errcode = '22023';
  end if;
  if v_description is not null and char_length(v_description) > 2000 then
    raise exception 'Descriptions must be 2000 characters or fewer.' using errcode = '22023';
  end if;

  -- One active application per owner. Replaying after login returns the same row.
  select *
  into existing
  from public.shops s
  where s.owner_id = applicant
    and s.verification_status in ('pending', 'approved', 'suspended')
  order by s.created_at
  limit 1;

  if existing.id is not null then
    return existing;
  end if;

  v_base_slug := lower(regexp_replace(v_name, '[^a-zA-Z0-9]+', '-', 'g'));
  v_base_slug := trim(both '-' from v_base_slug);
  if v_base_slug = '' then
    v_base_slug := 'shop';
  end if;
  v_base_slug := left(v_base_slug, 48);

  loop
    v_slug := v_base_slug || case when v_suffix = 0 then '' else '-' || v_suffix::text end;
    exit when not exists (select 1 from public.shops s where s.slug = v_slug);
    v_suffix := v_suffix + 1;
  end loop;

  insert into public.shops (
    name,
    slug,
    description,
    owner_id,
    phone,
    email,
    address,
    city,
    region,
    verification_status
  )
  values (
    v_name,
    v_slug,
    v_description,
    applicant,
    v_phone,
    v_email,
    v_address,
    v_city,
    v_region,
    'pending'
  )
  returning * into shop_row;

  insert into public.shop_members (shop_id, user_id, member_role)
  values (shop_row.id, applicant, 'owner')
  on conflict (shop_id, user_id) do nothing;

  return shop_row;
end;
$fn$;

drop function if exists public.review_shop_application(uuid, public.verification_status);

create or replace function public.review_shop_application(
  p_shop_id uuid,
  p_status public.verification_status,
  p_rejection_reason text default null
)
returns public.shops
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  shop_row public.shops;
  v_reason text := nullif(trim(coalesce(p_rejection_reason, '')), '');
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Only RideLocal admins can review shop applications.' using errcode = '42501';
  end if;

  if v_reason is not null and char_length(v_reason) > 1000 then
    raise exception 'Review notes must be 1000 characters or fewer.' using errcode = '22023';
  end if;

  update public.shops
  set
    verification_status = p_status,
    rejection_reason = case when p_status = 'rejected' then v_reason else null end,
    reviewed_by = auth.uid(),
    reviewed_at = now()
  where id = p_shop_id
  returning * into shop_row;

  if shop_row.id is null then
    raise exception 'Shop not found.' using errcode = 'P0002';
  end if;

  return shop_row;
end;
$fn$;

-- Owners can send a rejected application back for review. This never approves.
create or replace function public.resubmit_shop_application(p_shop_id uuid)
returns public.shops
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  shop_row public.shops;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to resubmit an application.' using errcode = '42501';
  end if;

  perform set_config('ridelocal.shop_workflow', 'on', true);

  update public.shops
  set
    verification_status = 'pending',
    rejection_reason = null,
    reviewed_by = null,
    reviewed_at = null
  where id = p_shop_id
    and owner_id = auth.uid()
    and verification_status = 'rejected'
  returning * into shop_row;

  if shop_row.id is null then
    raise exception 'Only a rejected application can be resubmitted.' using errcode = 'P0002';
  end if;

  return shop_row;
end;
$fn$;

revoke all on function public.create_shop_application(text, text, text, text, text, text, text) from public;
revoke all on function public.review_shop_application(uuid, public.verification_status, text) from public;
revoke all on function public.resubmit_shop_application(uuid) from public;
grant execute on function public.create_shop_application(text, text, text, text, text, text, text) to authenticated;
grant execute on function public.review_shop_application(uuid, public.verification_status, text) to authenticated;
grant execute on function public.resubmit_shop_application(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Public read hardening
--    Signed-out visitors read approved shops only, and only public columns.
-- ---------------------------------------------------------------------------

revoke select on public.shops from anon;
grant select (
  id,
  name,
  slug,
  description,
  phone,
  email,
  address,
  city,
  region,
  logo_url,
  cover_image_url,
  verification_status,
  created_at,
  updated_at
) on public.shops to anon;

-- ---------------------------------------------------------------------------
-- 5. Shop image storage
--    Bucket: shop-images (public read, 5 MB, JPEG/PNG/WebP).
--    Writes: a signed-in owner may only manage files inside their own shop id.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'shop-images',
  'shop-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.owns_shop_storage_path(object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $fn$
declare
  shop_segment text := split_part(coalesce(object_name, ''), '/', 1);
begin
  if auth.uid() is null then
    return false;
  end if;

  if shop_segment !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    return false;
  end if;

  return exists (
    select 1
    from public.shops s
    where s.id = shop_segment::uuid
      and s.owner_id = auth.uid()
  );
end;
$fn$;

revoke all on function public.owns_shop_storage_path(text) from public;
grant execute on function public.owns_shop_storage_path(text) to authenticated;

drop policy if exists "shop_images_public_read" on storage.objects;
create policy "shop_images_public_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'shop-images');

drop policy if exists "shop_images_owner_insert" on storage.objects;
create policy "shop_images_owner_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'shop-images'
    and public.owns_shop_storage_path(name)
  );

drop policy if exists "shop_images_owner_update" on storage.objects;
create policy "shop_images_owner_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'shop-images'
    and public.owns_shop_storage_path(name)
  )
  with check (
    bucket_id = 'shop-images'
    and public.owns_shop_storage_path(name)
  );

drop policy if exists "shop_images_owner_delete" on storage.objects;
create policy "shop_images_owner_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'shop-images'
    and public.owns_shop_storage_path(name)
  );

commit;
-- Phase 4 · Step 1
-- Vehicle inventory, listing workflow, public catalog and vehicle media.
-- Apply after 20251124110000_phase3_shop_profiles_and_storage.sql.

begin;

-- ---------------------------------------------------------------------------
-- 1. Enums
-- ---------------------------------------------------------------------------

do $$
begin
  create type public.vehicle_category as enum ('scooter', 'motorcycle', 'premium_motorcycle', 'other');
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  create type public.vehicle_transmission as enum ('automatic', 'manual');
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  create type public.vehicle_status as enum ('draft', 'published', 'unpublished', 'under_review', 'rejected');
exception
  when duplicate_object then null;
end
$$;

-- ---------------------------------------------------------------------------
-- 2. Vehicles table
-- ---------------------------------------------------------------------------

create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  name text not null,
  brand text not null,
  model text not null,
  category public.vehicle_category not null default 'scooter',
  custom_category_name text,
  description text,
  vehicle_type text,
  transmission public.vehicle_transmission not null default 'automatic',
  engine_capacity_cc integer,
  model_year integer,
  color text,
  registration_number text,
  daily_price numeric(10, 2) not null,
  security_deposit numeric(12, 2),
  images text[] not null default '{}',
  primary_image_url text,
  status public.vehicle_status not null default 'draft',
  rejection_reason text,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vehicles_name_length check (char_length(name) between 2 and 120),
  constraint vehicles_brand_length check (char_length(brand) between 1 and 80),
  constraint vehicles_model_length check (char_length(model) between 1 and 80),
  constraint vehicles_custom_category_name_length check (custom_category_name is null or char_length(custom_category_name) between 2 and 40),
  constraint vehicles_description_length check (description is null or char_length(description) <= 2000),
  constraint vehicles_type_length check (vehicle_type is null or char_length(vehicle_type) <= 80),
  constraint vehicles_color_length check (color is null or char_length(color) <= 40),
  constraint vehicles_registration_length check (registration_number is null or char_length(registration_number) <= 40),
  constraint vehicles_engine_range check (engine_capacity_cc is null or engine_capacity_cc between 25 and 3000),
  constraint vehicles_model_year_range check (model_year is null or model_year between 1950 and 2100),
  constraint vehicles_daily_price_positive check (daily_price > 0),
  constraint vehicles_deposit_non_negative check (security_deposit is null or security_deposit >= 0),
  constraint vehicles_images_limit check (cardinality(images) <= 10),
  constraint vehicles_primary_image_length check (primary_image_url is null or char_length(primary_image_url) <= 2048),
  constraint vehicles_rejection_reason_length check (rejection_reason is null or char_length(rejection_reason) <= 1000)
);

create index if not exists vehicles_shop_id_idx on public.vehicles (shop_id);
create index if not exists vehicles_shop_status_idx on public.vehicles (shop_id, status);
create index if not exists vehicles_status_idx on public.vehicles (status);
create index if not exists vehicles_category_idx on public.vehicles (category);
create index if not exists vehicles_created_at_idx on public.vehicles (created_at desc);
create index if not exists vehicles_name_lower_idx on public.vehicles (lower(name));

drop trigger if exists vehicles_set_updated_at on public.vehicles;
create trigger vehicles_set_updated_at
  before update on public.vehicles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Shop helpers
-- ---------------------------------------------------------------------------

-- Any shop team member (owner, manager or staff) may manage the inventory.
create or replace function public.manages_shop(target_shop uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $fn$
  select
    exists (
      select 1
      from public.shops s
      where s.id = target_shop
        and s.owner_id = auth.uid()
    )
    or exists (
      select 1
      from public.shop_members m
      where m.shop_id = target_shop
        and m.user_id = auth.uid()
    );
$fn$;

revoke all on function public.manages_shop(uuid) from public;
grant execute on function public.manages_shop(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Write guard rails
--    Owners may edit listing details. Status, ownership and review metadata
--    only change through the workflow RPCs below or an admin session.
-- ---------------------------------------------------------------------------

create or replace function public.enforce_vehicle_write_rules()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  is_platform_admin boolean := public.is_admin();
  workflow_active boolean := coalesce(current_setting('ridelocal.vehicle_workflow', true), '') = 'on';
begin
  new.name := trim(new.name);
  new.brand := trim(new.brand);
  new.model := trim(new.model);
  new.description := nullif(trim(coalesce(new.description, '')), '');
  new.vehicle_type := nullif(trim(coalesce(new.vehicle_type, '')), '');
  new.color := nullif(trim(coalesce(new.color, '')), '');
  new.registration_number := nullif(trim(coalesce(new.registration_number, '')), '');
  new.rejection_reason := nullif(trim(coalesce(new.rejection_reason, '')), '');
  new.custom_category_name := nullif(trim(coalesce(new.custom_category_name, '')), '');

  if new.category::text = 'other' then
    if new.custom_category_name is null or char_length(new.custom_category_name) < 2 then
      raise exception 'Enter a custom category name when the category is Other.' using errcode = '22023';
    end if;
  else
    new.custom_category_name := null;
  end if;

  if new.images is not null then
    new.images := array(
      select image_url
      from unnest(new.images) as image_url
      where trim(image_url) <> ''
    );
  end if;

  -- The first gallery image is always the primary image.
  new.primary_image_url := case
    when new.images is null or cardinality(new.images) = 0 then null
    else new.images[1]
  end;

  if tg_op = 'INSERT' then
    if actor is not null and not is_platform_admin then
      if new.status not in ('draft', 'under_review') then
        new.status := 'draft';
      end if;
      new.rejection_reason := null;
      new.reviewed_by := null;
      new.reviewed_at := null;
    end if;
    return new;
  end if;

  if actor is not null and not is_platform_admin and not workflow_active then
    if new.status is distinct from old.status then
      raise exception 'Listing status is managed through the publishing workflow.' using errcode = '42501';
    end if;
    if new.shop_id is distinct from old.shop_id then
      raise exception 'Vehicle ownership cannot be changed.' using errcode = '42501';
    end if;
    if new.rejection_reason is distinct from old.rejection_reason then
      raise exception 'Review notes are managed by RideLocal admins.' using errcode = '42501';
    end if;
    if new.reviewed_by is distinct from old.reviewed_by
      or new.reviewed_at is distinct from old.reviewed_at then
      raise exception 'Review metadata is managed by RideLocal admins.' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$fn$;

drop trigger if exists vehicles_enforce_write_rules on public.vehicles;
create trigger vehicles_enforce_write_rules
  before insert or update on public.vehicles
  for each row execute function public.enforce_vehicle_write_rules();

-- ---------------------------------------------------------------------------
-- 5. Listing workflow RPCs
-- ---------------------------------------------------------------------------

-- Owner submits a draft, unpublished or rejected listing for admin review.
create or replace function public.submit_vehicle_listing(p_vehicle_id uuid)
returns public.vehicles
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  vehicle_row public.vehicles;
  shop_status public.verification_status;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to submit a listing.' using errcode = '42501';
  end if;

  select *
  into vehicle_row
  from public.vehicles v
  where v.id = p_vehicle_id;

  if vehicle_row.id is null then
    raise exception 'Vehicle not found.' using errcode = 'P0002';
  end if;

  if not public.manages_shop(vehicle_row.shop_id) then
    raise exception 'You can only manage vehicles for your own shop.' using errcode = '42501';
  end if;

  select s.verification_status
  into shop_status
  from public.shops s
  where s.id = vehicle_row.shop_id;

  if shop_status is distinct from 'approved' then
    raise exception 'Only approved shops can submit listings for review.' using errcode = '42501';
  end if;

  if vehicle_row.status not in ('draft', 'unpublished', 'rejected') then
    raise exception 'This listing cannot be submitted from its current status.' using errcode = '22023';
  end if;

  perform set_config('ridelocal.vehicle_workflow', 'on', true);

  update public.vehicles
  set
    status = 'under_review',
    rejection_reason = null,
    reviewed_by = null,
    reviewed_at = null
  where id = p_vehicle_id
  returning * into vehicle_row;

  return vehicle_row;
end;
$fn$;

-- Owner withdraws a published or in-review listing from the public catalog.
create or replace function public.unpublish_vehicle_listing(p_vehicle_id uuid)
returns public.vehicles
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  vehicle_row public.vehicles;
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to update a listing.' using errcode = '42501';
  end if;

  select *
  into vehicle_row
  from public.vehicles v
  where v.id = p_vehicle_id;

  if vehicle_row.id is null then
    raise exception 'Vehicle not found.' using errcode = 'P0002';
  end if;

  if not public.manages_shop(vehicle_row.shop_id) then
    raise exception 'You can only manage vehicles for your own shop.' using errcode = '42501';
  end if;

  if vehicle_row.status not in ('published', 'under_review') then
    raise exception 'Only a published or in-review listing can be unpublished.' using errcode = '22023';
  end if;

  perform set_config('ridelocal.vehicle_workflow', 'on', true);

  update public.vehicles
  set
    status = 'unpublished',
    rejection_reason = null
  where id = p_vehicle_id
  returning * into vehicle_row;

  return vehicle_row;
end;
$fn$;

-- Admin moderation: approve (publish), reject with a reason, or take down.
create or replace function public.review_vehicle_listing(
  p_vehicle_id uuid,
  p_status public.vehicle_status,
  p_rejection_reason text default null
)
returns public.vehicles
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  vehicle_row public.vehicles;
  shop_status public.verification_status;
  v_reason text := nullif(trim(coalesce(p_rejection_reason, '')), '');
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Only RideLocal admins can moderate vehicle listings.' using errcode = '42501';
  end if;

  if p_status not in ('published', 'rejected', 'unpublished') then
    raise exception 'Unsupported moderation status.' using errcode = '22023';
  end if;

  if p_status = 'rejected' and v_reason is null then
    raise exception 'Add a reason before rejecting a listing.' using errcode = '22023';
  end if;

  if v_reason is not null and char_length(v_reason) > 1000 then
    raise exception 'Review notes must be 1000 characters or fewer.' using errcode = '22023';
  end if;

  select *
  into vehicle_row
  from public.vehicles v
  where v.id = p_vehicle_id;

  if vehicle_row.id is null then
    raise exception 'Vehicle not found.' using errcode = 'P0002';
  end if;

  select s.verification_status
  into shop_status
  from public.shops s
  where s.id = vehicle_row.shop_id;

  if p_status = 'published' and shop_status is distinct from 'approved' then
    raise exception 'Only vehicles from approved shops can be published.' using errcode = '42501';
  end if;

  perform set_config('ridelocal.vehicle_workflow', 'on', true);

  update public.vehicles
  set
    status = p_status,
    rejection_reason = case when p_status = 'rejected' then v_reason else null end,
    reviewed_by = auth.uid(),
    reviewed_at = now()
  where id = p_vehicle_id
  returning * into vehicle_row;

  return vehicle_row;
end;
$fn$;

revoke all on function public.submit_vehicle_listing(uuid) from public;
revoke all on function public.unpublish_vehicle_listing(uuid) from public;
revoke all on function public.review_vehicle_listing(uuid, public.vehicle_status, text) from public;
grant execute on function public.submit_vehicle_listing(uuid) to authenticated;
grant execute on function public.unpublish_vehicle_listing(uuid) to authenticated;
grant execute on function public.review_vehicle_listing(uuid, public.vehicle_status, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Row Level Security
-- ---------------------------------------------------------------------------

alter table public.vehicles enable row level security;

drop policy if exists "vehicles_select_public" on public.vehicles;
create policy "vehicles_select_public"
  on public.vehicles for select
  to anon, authenticated
  using (
    status = 'published'
    and exists (
      select 1
      from public.shops s
      where s.id = shop_id
        and s.verification_status = 'approved'
    )
  );

drop policy if exists "vehicles_select_shop" on public.vehicles;
create policy "vehicles_select_shop"
  on public.vehicles for select
  to authenticated
  using (public.manages_shop(shop_id));

drop policy if exists "vehicles_select_admin" on public.vehicles;
create policy "vehicles_select_admin"
  on public.vehicles for select
  to authenticated
  using (public.is_admin());

drop policy if exists "vehicles_insert_shop" on public.vehicles;
create policy "vehicles_insert_shop"
  on public.vehicles for insert
  to authenticated
  with check (
    public.manages_shop(shop_id)
    and status in ('draft', 'under_review')
    and exists (
      select 1
      from public.shops s
      where s.id = shop_id
        and s.verification_status = 'approved'
    )
  );

drop policy if exists "vehicles_insert_admin" on public.vehicles;
create policy "vehicles_insert_admin"
  on public.vehicles for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "vehicles_update_shop" on public.vehicles;
create policy "vehicles_update_shop"
  on public.vehicles for update
  to authenticated
  using (public.manages_shop(shop_id))
  with check (public.manages_shop(shop_id));

drop policy if exists "vehicles_update_admin" on public.vehicles;
create policy "vehicles_update_admin"
  on public.vehicles for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "vehicles_delete_shop" on public.vehicles;
create policy "vehicles_delete_shop"
  on public.vehicles for delete
  to authenticated
  using (public.manages_shop(shop_id));

drop policy if exists "vehicles_delete_admin" on public.vehicles;
create policy "vehicles_delete_admin"
  on public.vehicles for delete
  to authenticated
  using (public.is_admin());

-- Signed-out visitors may read public listing columns only. Internal review
-- fields and registration details stay behind authenticated access.
revoke all on public.vehicles from anon;
grant select (
  id,
  shop_id,
  name,
  brand,
  model,
  category,
  custom_category_name,
  description,
  vehicle_type,
  transmission,
  engine_capacity_cc,
  model_year,
  color,
  daily_price,
  security_deposit,
  images,
  primary_image_url,
  status,
  created_at,
  updated_at
) on public.vehicles to anon;

grant select, insert, update, delete on public.vehicles to authenticated;

-- ---------------------------------------------------------------------------
-- 7. Vehicle image storage
--    Bucket: vehicle-images (public read, 5 MB, JPEG/PNG/WebP).
--    Writes: signed-in shop team members inside their own shop folder only.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'vehicle-images',
  'vehicle-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create or replace function public.owns_vehicle_storage_path(object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $fn$
declare
  shop_segment text := split_part(coalesce(object_name, ''), '/', 1);
begin
  if auth.uid() is null then
    return false;
  end if;

  if shop_segment !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    return false;
  end if;

  return public.manages_shop(shop_segment::uuid);
end;
$fn$;

revoke all on function public.owns_vehicle_storage_path(text) from public;
grant execute on function public.owns_vehicle_storage_path(text) to authenticated;

drop policy if exists "vehicle_images_public_read" on storage.objects;
create policy "vehicle_images_public_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'vehicle-images');

drop policy if exists "vehicle_images_shop_insert" on storage.objects;
create policy "vehicle_images_shop_insert"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'vehicle-images'
    and public.owns_vehicle_storage_path(name)
  );

drop policy if exists "vehicle_images_shop_update" on storage.objects;
create policy "vehicle_images_shop_update"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'vehicle-images'
    and public.owns_vehicle_storage_path(name)
  )
  with check (
    bucket_id = 'vehicle-images'
    and public.owns_vehicle_storage_path(name)
  );

drop policy if exists "vehicle_images_shop_delete" on storage.objects;
create policy "vehicle_images_shop_delete"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'vehicle-images'
    and public.owns_vehicle_storage_path(name)
  );

commit;

-- ===========================================================================
-- Phase 5 · Booking requests, rental workflow and notifications
-- ===========================================================================

begin;

do $$
begin
  create type public.booking_status as enum ('pending', 'confirmed', 'rejected', 'cancelled', 'completed');
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  create type public.notification_kind as enum (
    'booking_requested',
    'booking_confirmed',
    'booking_rejected',
    'booking_cancelled',
    'booking_completed'
  );
exception
  when duplicate_object then null;
end
$$;

create or replace function public.generate_booking_reference()
returns text
language sql
volatile
as $fn$
  select 'RL-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
$fn$;

revoke all on function public.generate_booking_reference() from public;
grant execute on function public.generate_booking_reference() to authenticated;

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  booking_reference text not null default public.generate_booking_reference(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  shop_id uuid not null references public.shops (id) on delete cascade,
  vehicle_id uuid references public.vehicles (id) on delete set null,
  pickup_date date not null,
  return_date date not null,
  pickup_time time not null default '09:00',
  return_time time,
  customer_name text not null,
  customer_phone text not null,
  customer_email text not null,
  customer_notes text,
  rental_duration integer not null,
  estimated_rental_price numeric(10, 2) not null,
  estimated_deposit numeric(12, 2),
  currency text not null default 'BDT',
  booking_status public.booking_status not null default 'pending',
  shop_response_note text,
  rejection_reason text,
  cancellation_reason text,
  vehicle_name text not null,
  vehicle_image_url text,
  vehicle_category public.vehicle_category,
  vehicle_custom_category text,
  shop_name text not null,
  shop_slug text,
  shop_phone text,
  shop_email text,
  shop_city text,
  shop_region text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint bookings_reference_unique unique (booking_reference),
  constraint bookings_reference_format check (booking_reference ~ '^RL-[A-Z0-9]{8}$'),
  constraint bookings_dates_order check (return_date > pickup_date),
  constraint bookings_duration_range check (rental_duration between 1 and 90),
  constraint bookings_duration_matches_dates check (rental_duration = (return_date - pickup_date)),
  constraint bookings_price_non_negative check (estimated_rental_price >= 0),
  constraint bookings_deposit_non_negative check (estimated_deposit is null or estimated_deposit >= 0),
  constraint bookings_currency_bdt check (currency = 'BDT'),
  constraint bookings_customer_name_length check (char_length(customer_name) between 2 and 120),
  constraint bookings_customer_phone_length check (char_length(customer_phone) between 6 and 32),
  constraint bookings_customer_email_length check (char_length(customer_email) between 3 and 320),
  constraint bookings_customer_email_format check (customer_email like '%@%.%'),
  constraint bookings_notes_length check (customer_notes is null or char_length(customer_notes) <= 1000),
  constraint bookings_response_note_length check (shop_response_note is null or char_length(shop_response_note) <= 1000),
  constraint bookings_rejection_reason_length check (rejection_reason is null or char_length(rejection_reason) <= 500),
  constraint bookings_cancellation_reason_length check (cancellation_reason is null or char_length(cancellation_reason) <= 500),
  constraint bookings_vehicle_name_length check (char_length(vehicle_name) between 2 and 120),
  constraint bookings_vehicle_custom_category_length check (vehicle_custom_category is null or char_length(vehicle_custom_category) between 2 and 40),
  constraint bookings_shop_name_length check (char_length(shop_name) between 2 and 120)
);

create index if not exists bookings_customer_idx on public.bookings (customer_id, created_at desc);
create index if not exists bookings_shop_idx on public.bookings (shop_id, created_at desc);
create index if not exists bookings_vehicle_idx on public.bookings (vehicle_id);
create index if not exists bookings_status_idx on public.bookings (booking_status);
create index if not exists bookings_pickup_date_idx on public.bookings (pickup_date);
create index if not exists bookings_confirmed_window_idx
  on public.bookings (vehicle_id, pickup_date, return_date)
  where booking_status = 'confirmed';

drop trigger if exists bookings_set_updated_at on public.bookings;
create trigger bookings_set_updated_at
  before update on public.bookings
  for each row execute function public.set_updated_at();

create or replace function public.booking_window_overlaps(
  p_vehicle_id uuid,
  p_pickup_date date,
  p_pickup_time time,
  p_return_date date,
  p_return_time time,
  p_exclude_booking uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $fn$
  select exists (
    select 1
    from public.bookings b
    where b.vehicle_id = p_vehicle_id
      and b.booking_status = 'confirmed'
      and (p_exclude_booking is null or b.id <> p_exclude_booking)
      and (b.pickup_date + b.pickup_time)
          < (p_return_date + coalesce(p_return_time, time '23:59'))
      and (b.return_date + coalesce(b.return_time, time '23:59'))
          > (p_pickup_date + p_pickup_time)
  );
$fn$;

revoke all on function public.booking_window_overlaps(uuid, date, time, date, time, uuid) from public;

create or replace function public.enforce_booking_write_rules()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  workflow_active boolean := coalesce(current_setting('ridelocal.booking_workflow', true), '') = 'on';
  is_platform_admin boolean := public.is_admin();
begin
  new.customer_name := trim(new.customer_name);
  new.customer_phone := trim(new.customer_phone);
  new.customer_email := trim(new.customer_email);
  new.customer_notes := nullif(trim(coalesce(new.customer_notes, '')), '');
  new.shop_response_note := nullif(trim(coalesce(new.shop_response_note, '')), '');
  new.rejection_reason := nullif(trim(coalesce(new.rejection_reason, '')), '');
  new.cancellation_reason := nullif(trim(coalesce(new.cancellation_reason, '')), '');

  if tg_op = 'INSERT' then
    if auth.uid() is not null and not is_platform_admin then
      new.customer_id := auth.uid();
      new.booking_status := 'pending';
      new.shop_response_note := null;
      new.rejection_reason := null;
      new.cancellation_reason := null;
    end if;
    return new;
  end if;

  if not workflow_active then
    raise exception 'Bookings are managed through the rental request workflow.'
      using errcode = '42501';
  end if;

  if new.booking_reference is distinct from old.booking_reference
    or new.customer_id is distinct from old.customer_id
    or new.shop_id is distinct from old.shop_id
    or new.vehicle_id is distinct from old.vehicle_id
    or new.pickup_date is distinct from old.pickup_date
    or new.return_date is distinct from old.return_date
    or new.pickup_time is distinct from old.pickup_time
    or new.return_time is distinct from old.return_time
    or new.rental_duration is distinct from old.rental_duration
    or new.estimated_rental_price is distinct from old.estimated_rental_price
    or new.estimated_deposit is distinct from old.estimated_deposit
    or new.currency is distinct from old.currency then
    raise exception 'Booking dates, pricing and ownership cannot be changed.'
      using errcode = '42501';
  end if;

  if new.booking_status is distinct from old.booking_status then
    if not (
      (old.booking_status = 'pending' and new.booking_status in ('confirmed', 'rejected', 'cancelled'))
      or (old.booking_status = 'confirmed' and new.booking_status in ('completed', 'cancelled'))
    ) then
      raise exception 'This booking status change is not allowed.' using errcode = '22023';
    end if;
  end if;

  return new;
end;
$fn$;

drop trigger if exists bookings_enforce_write_rules on public.bookings;
create trigger bookings_enforce_write_rules
  before insert or update on public.bookings
  for each row execute function public.enforce_booking_write_rules();

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  booking_id uuid references public.bookings (id) on delete cascade,
  kind public.notification_kind not null,
  title text not null,
  body text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint notifications_title_length check (char_length(title) between 2 and 160),
  constraint notifications_body_length check (body is null or char_length(body) <= 500)
);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);
create index if not exists notifications_unread_idx
  on public.notifications (user_id)
  where read_at is null;

alter table public.notifications enable row level security;

drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own"
  on public.notifications for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own"
  on public.notifications for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

revoke all on public.notifications from anon;
revoke insert, update, delete on public.notifications from authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

create or replace function public.create_booking_request(
  p_vehicle_id uuid,
  p_pickup_date date,
  p_return_date date,
  p_pickup_time time,
  p_customer_name text,
  p_customer_phone text,
  p_customer_email text,
  p_customer_notes text default null,
  p_return_time time default null
)
returns public.bookings
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  local_today date := (now() at time zone 'Asia/Dhaka')::date;
  v_name text := nullif(trim(coalesce(p_customer_name, '')), '');
  v_phone text := nullif(trim(coalesce(p_customer_phone, '')), '');
  v_email text := nullif(trim(coalesce(p_customer_email, '')), '');
  v_notes text := nullif(trim(coalesce(p_customer_notes, '')), '');
  v_duration integer;
  vehicle_row public.vehicles;
  shop_row public.shops;
  booking_row public.bookings;
  attempts integer := 0;
begin
  if actor is null then
    raise exception 'Sign in to request this ride.' using errcode = '42501';
  end if;

  if v_name is null or char_length(v_name) < 2 then
    raise exception 'Enter your full name.' using errcode = '22023';
  end if;
  if v_phone is null or char_length(v_phone) < 6 then
    raise exception 'Enter a reachable phone number.' using errcode = '22023';
  end if;
  if v_email is null or char_length(v_email) < 5 or position('@' in v_email) = 0 then
    raise exception 'Enter a valid email address.' using errcode = '22023';
  end if;
  if v_notes is not null and char_length(v_notes) > 1000 then
    raise exception 'Messages must be 1000 characters or fewer.' using errcode = '22023';
  end if;

  if p_pickup_date < local_today then
    raise exception 'Pickup date cannot be in the past.' using errcode = '22023';
  end if;
  if p_return_date <= p_pickup_date then
    raise exception 'Return date must be after the pickup date.' using errcode = '22023';
  end if;

  v_duration := p_return_date - p_pickup_date;
  if v_duration < 1 or v_duration > 90 then
    raise exception 'Rental duration must be between 1 and 90 days.' using errcode = '22023';
  end if;

  select * into vehicle_row
  from public.vehicles v
  where v.id = p_vehicle_id;

  if vehicle_row.id is null then
    raise exception 'Vehicle not found.' using errcode = 'P0002';
  end if;

  if vehicle_row.status <> 'published' then
    raise exception 'This ride is not open for rental requests right now.' using errcode = '22023';
  end if;

  select * into shop_row
  from public.shops s
  where s.id = vehicle_row.shop_id;

  if shop_row.id is null or shop_row.verification_status <> 'approved' then
    raise exception 'This shop is not accepting rental requests right now.' using errcode = '22023';
  end if;

  loop
    attempts := attempts + 1;
    begin
      insert into public.bookings (
        customer_id,
        shop_id,
        vehicle_id,
        pickup_date,
        return_date,
        pickup_time,
        return_time,
        customer_name,
        customer_phone,
        customer_email,
        customer_notes,
        rental_duration,
        estimated_rental_price,
        estimated_deposit,
        vehicle_name,
        vehicle_image_url,
        vehicle_category,
        vehicle_custom_category,
        shop_name,
        shop_slug,
        shop_phone,
        shop_email,
        shop_city,
        shop_region
      )
      values (
        actor,
        vehicle_row.shop_id,
        vehicle_row.id,
        p_pickup_date,
        p_return_date,
        p_pickup_time,
        p_return_time,
        v_name,
        v_phone,
        v_email,
        v_notes,
        v_duration,
        round(vehicle_row.daily_price * v_duration, 2),
        vehicle_row.security_deposit,
        vehicle_row.name,
        coalesce(vehicle_row.primary_image_url, vehicle_row.images[1]),
        vehicle_row.category,
        vehicle_row.custom_category_name,
        shop_row.name,
        shop_row.slug,
        shop_row.phone,
        shop_row.email,
        shop_row.city,
        shop_row.region
      )
      returning * into booking_row;
      exit;
    exception
      when unique_violation then
        if attempts >= 5 then
          raise;
        end if;
    end;
  end loop;

  insert into public.notifications (user_id, booking_id, kind, title, body)
  select team.user_id, booking_row.id, 'booking_requested',
    'New rental request ' || booking_row.booking_reference,
    booking_row.customer_name || ' requested ' || booking_row.vehicle_name ||
      ' · ' || to_char(booking_row.pickup_date, 'DD Mon YYYY') ||
      ' → ' || to_char(booking_row.return_date, 'DD Mon YYYY')
  from (
    select s.owner_id as user_id
    from public.shops s
    where s.id = booking_row.shop_id
    union
    select m.user_id
    from public.shop_members m
    where m.shop_id = booking_row.shop_id
  ) as team
  where team.user_id <> actor;

  return booking_row;
end;
$fn$;

create or replace function public.cancel_booking(
  p_booking_id uuid,
  p_reason text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  local_today date := (now() at time zone 'Asia/Dhaka')::date;
  booking_row public.bookings;
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
begin
  if actor is null then
    raise exception 'Sign in to manage this booking.' using errcode = '42501';
  end if;

  select * into booking_row
  from public.bookings b
  where b.id = p_booking_id
  for update;

  if booking_row.id is null then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;

  if booking_row.customer_id <> actor then
    raise exception 'You can only cancel your own rental requests.' using errcode = '42501';
  end if;

  if booking_row.booking_status not in ('pending', 'confirmed') then
    raise exception 'This booking can no longer be cancelled.' using errcode = '22023';
  end if;

  if booking_row.pickup_date < local_today then
    raise exception 'This rental has already started and cannot be cancelled online.' using errcode = '22023';
  end if;

  if v_reason is not null and char_length(v_reason) > 500 then
    raise exception 'Cancellation reasons must be 500 characters or fewer.' using errcode = '22023';
  end if;

  perform set_config('ridelocal.booking_workflow', 'on', true);

  update public.bookings
  set
    booking_status = 'cancelled',
    cancellation_reason = v_reason,
    rejection_reason = null
  where id = p_booking_id
  returning * into booking_row;

  insert into public.notifications (user_id, booking_id, kind, title, body)
  select team.user_id, booking_row.id, 'booking_cancelled',
    'Booking cancelled ' || booking_row.booking_reference,
    booking_row.customer_name || ' cancelled the request for ' || booking_row.vehicle_name || '.'
  from (
    select s.owner_id as user_id
    from public.shops s
    where s.id = booking_row.shop_id
    union
    select m.user_id
    from public.shop_members m
    where m.shop_id = booking_row.shop_id
  ) as team
  where team.user_id <> actor;

  return booking_row;
end;
$fn$;

create or replace function public.confirm_booking(
  p_booking_id uuid,
  p_note text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  booking_row public.bookings;
  vehicle_row public.vehicles;
  shop_row public.shops;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  if actor is null then
    raise exception 'Sign in to manage this booking.' using errcode = '42501';
  end if;

  select * into booking_row
  from public.bookings b
  where b.id = p_booking_id
  for update;

  if booking_row.id is null then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;

  if not public.manages_shop(booking_row.shop_id) then
    raise exception 'You can only manage bookings for your own shop.' using errcode = '42501';
  end if;

  if booking_row.booking_status <> 'pending' then
    raise exception 'Only pending requests can be confirmed.' using errcode = '22023';
  end if;

  if v_note is not null and char_length(v_note) > 1000 then
    raise exception 'Response notes must be 1000 characters or fewer.' using errcode = '22023';
  end if;

  select * into vehicle_row
  from public.vehicles v
  where v.id = booking_row.vehicle_id;

  if vehicle_row.id is null or vehicle_row.status <> 'published' then
    raise exception 'This vehicle is no longer published, so the request cannot be confirmed.' using errcode = '22023';
  end if;

  select * into shop_row
  from public.shops s
  where s.id = booking_row.shop_id;

  if shop_row.id is null or shop_row.verification_status <> 'approved' then
    raise exception 'Only approved shops can confirm bookings.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('ridelocal.vehicle-booking.' || booking_row.vehicle_id::text, 0)
  );

  if public.booking_window_overlaps(
    booking_row.vehicle_id,
    booking_row.pickup_date,
    booking_row.pickup_time,
    booking_row.return_date,
    booking_row.return_time,
    booking_row.id
  ) then
    raise exception 'This vehicle already has a confirmed booking that overlaps these dates.'
      using errcode = '23P01';
  end if;

  perform set_config('ridelocal.booking_workflow', 'on', true);

  update public.bookings
  set
    booking_status = 'confirmed',
    shop_response_note = v_note,
    rejection_reason = null
  where id = p_booking_id
  returning * into booking_row;

  insert into public.notifications (user_id, booking_id, kind, title, body)
  values (
    booking_row.customer_id,
    booking_row.id,
    'booking_confirmed',
    'Booking confirmed ' || booking_row.booking_reference,
    booking_row.shop_name || ' confirmed your rental for ' || booking_row.vehicle_name || '.'
  );

  return booking_row;
end;
$fn$;

create or replace function public.reject_booking(
  p_booking_id uuid,
  p_reason text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  booking_row public.bookings;
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
begin
  if actor is null then
    raise exception 'Sign in to manage this booking.' using errcode = '42501';
  end if;

  select * into booking_row
  from public.bookings b
  where b.id = p_booking_id
  for update;

  if booking_row.id is null then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;

  if not public.manages_shop(booking_row.shop_id) then
    raise exception 'You can only manage bookings for your own shop.' using errcode = '42501';
  end if;

  if booking_row.booking_status <> 'pending' then
    raise exception 'Only pending requests can be rejected.' using errcode = '22023';
  end if;

  if v_reason is not null and char_length(v_reason) > 500 then
    raise exception 'Rejection reasons must be 500 characters or fewer.' using errcode = '22023';
  end if;

  perform set_config('ridelocal.booking_workflow', 'on', true);

  update public.bookings
  set
    booking_status = 'rejected',
    rejection_reason = v_reason
  where id = p_booking_id
  returning * into booking_row;

  insert into public.notifications (user_id, booking_id, kind, title, body)
  values (
    booking_row.customer_id,
    booking_row.id,
    'booking_rejected',
    'Booking declined ' || booking_row.booking_reference,
    booking_row.shop_name || ' could not accept your request for ' || booking_row.vehicle_name ||
      coalesce('. Reason: ' || v_reason, '.')
  );

  return booking_row;
end;
$fn$;

create or replace function public.complete_booking(p_booking_id uuid)
returns public.bookings
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  local_today date := (now() at time zone 'Asia/Dhaka')::date;
  booking_row public.bookings;
begin
  if actor is null then
    raise exception 'Sign in to manage this booking.' using errcode = '42501';
  end if;

  select * into booking_row
  from public.bookings b
  where b.id = p_booking_id
  for update;

  if booking_row.id is null then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;

  if not public.manages_shop(booking_row.shop_id) then
    raise exception 'You can only manage bookings for your own shop.' using errcode = '42501';
  end if;

  if booking_row.booking_status <> 'confirmed' then
    raise exception 'Only confirmed bookings can be marked completed.' using errcode = '22023';
  end if;

  if booking_row.pickup_date > local_today then
    raise exception 'This rental has not started yet, so it cannot be completed.' using errcode = '22023';
  end if;

  perform set_config('ridelocal.booking_workflow', 'on', true);

  update public.bookings
  set booking_status = 'completed'
  where id = p_booking_id
  returning * into booking_row;

  insert into public.notifications (user_id, booking_id, kind, title, body)
  values (
    booking_row.customer_id,
    booking_row.id,
    'booking_completed',
    'Rental completed ' || booking_row.booking_reference,
    'Your rental of ' || booking_row.vehicle_name || ' with ' || booking_row.shop_name || ' is marked complete.'
  );

  return booking_row;
end;
$fn$;

revoke all on function public.create_booking_request(uuid, date, date, time, text, text, text, text, time) from public;
revoke all on function public.cancel_booking(uuid, text) from public;
revoke all on function public.confirm_booking(uuid, text) from public;
revoke all on function public.reject_booking(uuid, text) from public;
revoke all on function public.complete_booking(uuid) from public;
grant execute on function public.create_booking_request(uuid, date, date, time, text, text, text, text, time) to authenticated;
grant execute on function public.cancel_booking(uuid, text) to authenticated;
grant execute on function public.confirm_booking(uuid, text) to authenticated;
grant execute on function public.reject_booking(uuid, text) to authenticated;
grant execute on function public.complete_booking(uuid) to authenticated;

alter table public.bookings enable row level security;

drop policy if exists "bookings_select_customer" on public.bookings;
create policy "bookings_select_customer"
  on public.bookings for select
  to authenticated
  using (customer_id = auth.uid());

drop policy if exists "bookings_select_shop" on public.bookings;
create policy "bookings_select_shop"
  on public.bookings for select
  to authenticated
  using (public.manages_shop(shop_id));

drop policy if exists "bookings_select_admin" on public.bookings;
create policy "bookings_select_admin"
  on public.bookings for select
  to authenticated
  using (public.is_admin());

revoke all on public.bookings from anon;
revoke insert, update, delete on public.bookings from authenticated;
grant select on public.bookings to authenticated;

commit;
-- Phase 6 · Customer profile avatars
-- Adds a public-read avatars bucket where each signed-in user may only write
-- inside a folder named after their own auth id. Profile rows already store
-- avatar_url and RLS already limits profile updates to the signed-in user.

begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars_read" on storage.objects;
create policy "avatars_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'avatars');

drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "avatars_update_own" on storage.objects;
create policy "avatars_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "avatars_delete_own" on storage.objects;
create policy "avatars_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

commit;

-- Phase 8 · Advance payments, financial snapshots, commission, payments/refunds/payouts
-- Shop-controlled advance percentages, immutable booking financial snapshots,
-- platform commission, and payments / refunds / payouts foundations.
-- Apply after 20251124140000_phase6_customer_experience.sql.
--
-- No live payment gateway is connected in this phase. The payments, refunds and
-- payouts tables are readable by their owners and are written only by trusted
-- server-side code (service role or a future Edge Function).

begin;

-- ---------------------------------------------------------------------------
-- 1. Enums
-- ---------------------------------------------------------------------------

do $$
begin
  create type public.payment_status as enum (
    'unpaid',
    'pending',
    'advance_due',
    'partially_paid',
    'paid',
    'failed',
    'refunded',
    'partially_refunded'
  );
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  create type public.payment_provider as enum ('bkash', 'nagad', 'bank_transfer', 'other');
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  create type public.refund_status as enum ('requested', 'processing', 'completed', 'failed', 'cancelled');
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  create type public.payout_status as enum ('pending', 'processing', 'paid', 'failed', 'cancelled');
exception
  when duplicate_object then null;
end
$$;

-- ---------------------------------------------------------------------------
-- 2. Shop payment policy
--    Each shop decides its own advance percentage. Default is 0% so no shop is
--    forced into collecting an advance. Commission is a platform setting with an
--    optional per-shop override that only admins may change.
-- ---------------------------------------------------------------------------

alter table public.shops
  add column if not exists advance_percentage numeric(5, 2) not null default 0,
  add column if not exists commission_percentage numeric(5, 2);

-- Advance policies are public information (customers must see them before
-- booking). The column list from Phase 3 is extended for signed-out readers.
grant select (advance_percentage) on public.shops to anon;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'shops_advance_percentage_range') then
    alter table public.shops
      add constraint shops_advance_percentage_range
      check (advance_percentage >= 0 and advance_percentage <= 100);
  end if;

  if not exists (select 1 from pg_constraint where conname = 'shops_commission_percentage_range') then
    alter table public.shops
      add constraint shops_commission_percentage_range
      check (commission_percentage is null or (commission_percentage >= 0 and commission_percentage <= 100));
  end if;
end
$$;

-- ---------------------------------------------------------------------------
-- 3. Platform settings (single row)
-- ---------------------------------------------------------------------------

create table if not exists public.platform_settings (
  id boolean primary key default true,
  platform_name text not null default 'RideLocal',
  default_commission_percentage numeric(5, 2) not null default 10,
  commission_basis text not null default 'booking_total',
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null,
  constraint platform_settings_singleton check (id),
  constraint platform_settings_commission_range
    check (default_commission_percentage >= 0 and default_commission_percentage <= 100),
  constraint platform_settings_basis check (commission_basis in ('booking_total')),
  constraint platform_settings_name_length check (char_length(platform_name) between 2 and 80)
);

insert into public.platform_settings (id)
values (true)
on conflict (id) do nothing;

drop trigger if exists platform_settings_set_updated_at on public.platform_settings;
create trigger platform_settings_set_updated_at
  before update on public.platform_settings
  for each row execute function public.set_updated_at();

alter table public.platform_settings enable row level security;

drop policy if exists "platform_settings_select_admin" on public.platform_settings;
create policy "platform_settings_select_admin"
  on public.platform_settings for select
  to authenticated
  using (public.is_admin());

drop policy if exists "platform_settings_update_admin" on public.platform_settings;
create policy "platform_settings_update_admin"
  on public.platform_settings for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

revoke all on public.platform_settings from anon;
revoke insert, delete on public.platform_settings from authenticated;
grant select, update on public.platform_settings to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Booking financial snapshot columns
--    Values are written once, when the request is created, from the shop's
--    policy at that moment. Later policy changes never rewrite history.
-- ---------------------------------------------------------------------------

alter table public.bookings
  add column if not exists rental_subtotal numeric(10, 2),
  add column if not exists additional_charges numeric(10, 2) not null default 0,
  add column if not exists discount_amount numeric(10, 2) not null default 0,
  add column if not exists total_amount numeric(10, 2),
  add column if not exists advance_percentage numeric(5, 2) not null default 0,
  add column if not exists advance_amount numeric(10, 2),
  add column if not exists remaining_balance numeric(10, 2),
  add column if not exists commission_percentage numeric(5, 2) not null default 0,
  add column if not exists commission_amount numeric(10, 2),
  add column if not exists shop_earnings numeric(10, 2),
  add column if not exists payment_status public.payment_status not null default 'unpaid';

-- Historical rows keep the policy that actually applied to them: no advance and
-- no commission were agreed before this phase existed. The Phase 5 write guard
-- rejects any direct booking update, so it is paused for this backfill only.
alter table public.bookings disable trigger bookings_enforce_write_rules;

update public.bookings
set
  rental_subtotal = coalesce(rental_subtotal, estimated_rental_price),
  total_amount = coalesce(total_amount, estimated_rental_price)
where rental_subtotal is null
   or total_amount is null;

update public.bookings
set
  advance_amount = coalesce(advance_amount, 0),
  remaining_balance = coalesce(remaining_balance, total_amount),
  commission_amount = coalesce(commission_amount, 0),
  shop_earnings = coalesce(shop_earnings, total_amount)
where advance_amount is null
   or remaining_balance is null
   or commission_amount is null
   or shop_earnings is null;

alter table public.bookings enable trigger bookings_enforce_write_rules;

alter table public.bookings
  alter column rental_subtotal set not null,
  alter column total_amount set not null,
  alter column advance_amount set not null,
  alter column remaining_balance set not null,
  alter column commission_amount set not null,
  alter column shop_earnings set not null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'bookings_financials_non_negative') then
    alter table public.bookings
      add constraint bookings_financials_non_negative
      check (
        rental_subtotal >= 0
        and additional_charges >= 0
        and discount_amount >= 0
        and total_amount >= 0
        and advance_amount >= 0
        and remaining_balance >= 0
        and commission_amount >= 0
        and shop_earnings >= 0
      );
  end if;

  if not exists (select 1 from pg_constraint where conname = 'bookings_financials_split_matches') then
    alter table public.bookings
      add constraint bookings_financials_split_matches
      check (
        advance_amount <= total_amount
        and remaining_balance = round(total_amount - advance_amount, 2)
        and shop_earnings = round(total_amount - commission_amount, 2)
      );
  end if;

  if not exists (select 1 from pg_constraint where conname = 'bookings_advance_percentage_range') then
    alter table public.bookings
      add constraint bookings_advance_percentage_range
      check (advance_percentage >= 0 and advance_percentage <= 100);
  end if;

  if not exists (select 1 from pg_constraint where conname = 'bookings_commission_percentage_range') then
    alter table public.bookings
      add constraint bookings_commission_percentage_range
      check (commission_percentage >= 0 and commission_percentage <= 100);
  end if;
end
$$;

create index if not exists bookings_payment_status_idx on public.bookings (payment_status);

-- ---------------------------------------------------------------------------
-- 5. Server-side financial calculation
--    Runs on insert only, so a shop editing its advance percentage later cannot
--    change existing bookings. Commission is resolved from the shop override or
--    the platform default at request time.
-- ---------------------------------------------------------------------------

create or replace function public.apply_booking_financials()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_advance numeric(5, 2);
  v_commission numeric(5, 2);
  v_total numeric(10, 2);
begin
  if tg_op <> 'INSERT' then
    return new;
  end if;

  select
    coalesce(s.advance_percentage, 0),
    coalesce(s.commission_percentage, ps.default_commission_percentage, 0)
  into v_advance, v_commission
  from public.shops s
  left join public.platform_settings ps on ps.id
  where s.id = new.shop_id;

  v_advance := round(coalesce(v_advance, 0), 2);
  v_commission := round(coalesce(v_commission, 0), 2);

  new.rental_subtotal := round(coalesce(new.estimated_rental_price, 0), 2);
  new.additional_charges := round(coalesce(new.additional_charges, 0), 2);
  new.discount_amount := round(coalesce(new.discount_amount, 0), 2);
  v_total := greatest(
    new.rental_subtotal + new.additional_charges - new.discount_amount,
    0
  );

  new.total_amount := round(v_total, 2);
  new.advance_percentage := v_advance;
  new.advance_amount := round(v_total * v_advance / 100, 2);
  new.remaining_balance := round(v_total - new.advance_amount, 2);
  new.commission_percentage := v_commission;
  new.commission_amount := round(v_total * v_commission / 100, 2);
  new.shop_earnings := round(v_total - new.commission_amount, 2);

  if new.payment_status is null then
    new.payment_status := 'unpaid';
  end if;

  return new;
end;
$fn$;

-- Name sorts after bookings_enforce_write_rules so the guard zeros any
-- client-supplied charges before the totals are computed.
drop trigger if exists bookings_financials_apply on public.bookings;
create trigger bookings_financials_apply
  before insert on public.bookings
  for each row execute function public.apply_booking_financials();

-- ---------------------------------------------------------------------------
-- 6. Booking write guard rails (recreated with financial fields)
--    Pricing, advance, commission and payment status are no longer editable
--    through the rental workflow. Only the payment process may move payments,
--    and it must raise ridelocal.payment_workflow for its transaction.
-- ---------------------------------------------------------------------------

create or replace function public.enforce_booking_write_rules()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  workflow_active boolean := coalesce(current_setting('ridelocal.booking_workflow', true), '') = 'on';
  payment_workflow_active boolean := coalesce(current_setting('ridelocal.payment_workflow', true), '') = 'on';
  is_platform_admin boolean := public.is_admin();
begin
  new.customer_name := trim(new.customer_name);
  new.customer_phone := trim(new.customer_phone);
  new.customer_email := trim(new.customer_email);
  new.customer_notes := nullif(trim(coalesce(new.customer_notes, '')), '');
  new.shop_response_note := nullif(trim(coalesce(new.shop_response_note, '')), '');
  new.rejection_reason := nullif(trim(coalesce(new.rejection_reason, '')), '');
  new.cancellation_reason := nullif(trim(coalesce(new.cancellation_reason, '')), '');

  if tg_op = 'INSERT' then
    if auth.uid() is not null and not is_platform_admin then
      new.customer_id := auth.uid();
      new.booking_status := 'pending';
      new.shop_response_note := null;
      new.rejection_reason := null;
      new.cancellation_reason := null;
      new.payment_status := 'unpaid';
      new.additional_charges := 0;
      new.discount_amount := 0;
    end if;
    return new;
  end if;

  if not workflow_active then
    raise exception 'Bookings are managed through the rental request workflow.'
      using errcode = '42501';
  end if;

  if new.booking_reference is distinct from old.booking_reference
    or new.customer_id is distinct from old.customer_id
    or new.shop_id is distinct from old.shop_id
    or new.vehicle_id is distinct from old.vehicle_id
    or new.pickup_date is distinct from old.pickup_date
    or new.return_date is distinct from old.return_date
    or new.pickup_time is distinct from old.pickup_time
    or new.return_time is distinct from old.return_time
    or new.rental_duration is distinct from old.rental_duration
    or new.estimated_rental_price is distinct from old.estimated_rental_price
    or new.estimated_deposit is distinct from old.estimated_deposit
    or new.currency is distinct from old.currency then
    raise exception 'Booking dates, pricing and ownership cannot be changed.'
      using errcode = '42501';
  end if;

  if new.rental_subtotal is distinct from old.rental_subtotal
    or new.additional_charges is distinct from old.additional_charges
    or new.discount_amount is distinct from old.discount_amount
    or new.total_amount is distinct from old.total_amount
    or new.advance_percentage is distinct from old.advance_percentage
    or new.advance_amount is distinct from old.advance_amount
    or new.remaining_balance is distinct from old.remaining_balance
    or new.commission_percentage is distinct from old.commission_percentage
    or new.commission_amount is distinct from old.commission_amount
    or new.shop_earnings is distinct from old.shop_earnings then
    raise exception 'Booking financial terms are locked to the request snapshot.'
      using errcode = '42501';
  end if;

  if new.payment_status is distinct from old.payment_status and not payment_workflow_active then
    raise exception 'Payment status is managed by the RideLocal payment process.'
      using errcode = '42501';
  end if;

  if new.booking_status is distinct from old.booking_status then
    if not (
      (old.booking_status = 'pending' and new.booking_status in ('confirmed', 'rejected', 'cancelled'))
      or (old.booking_status = 'confirmed' and new.booking_status in ('completed', 'cancelled'))
    ) then
      raise exception 'This booking status change is not allowed.' using errcode = '22023';
    end if;
  end if;

  return new;
end;
$fn$;

drop trigger if exists bookings_enforce_write_rules on public.bookings;
create trigger bookings_enforce_write_rules
  before insert or update on public.bookings
  for each row execute function public.enforce_booking_write_rules();

-- Payment status follows its own state machine and never changes booking status.
create or replace function public.enforce_booking_payment_status()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
begin
  if new.payment_status is not distinct from old.payment_status then
    return new;
  end if;

  if not (
    (old.payment_status = 'unpaid' and new.payment_status in ('pending', 'advance_due', 'paid', 'failed'))
    or (old.payment_status = 'pending' and new.payment_status in ('paid', 'failed', 'advance_due', 'partially_paid'))
    or (old.payment_status = 'advance_due' and new.payment_status in ('pending', 'partially_paid', 'paid', 'failed'))
    or (old.payment_status = 'partially_paid' and new.payment_status in ('paid', 'failed', 'partially_refunded', 'refunded'))
    or (old.payment_status = 'paid' and new.payment_status in ('partially_refunded', 'refunded'))
    or (old.payment_status = 'failed' and new.payment_status in ('pending', 'unpaid'))
    or (old.payment_status = 'partially_refunded' and new.payment_status in ('refunded'))
  ) then
    raise exception 'This payment status change is not allowed.' using errcode = '22023';
  end if;

  return new;
end;
$fn$;

drop trigger if exists bookings_enforce_payment_status on public.bookings;
create trigger bookings_enforce_payment_status
  before update on public.bookings
  for each row execute function public.enforce_booking_payment_status();

-- ---------------------------------------------------------------------------
-- 7. Shop write guard rails (recreated)
--    Commission is admin-only. Advance stays with the shop and is validated by
--    the range constraint. Owners still cannot touch verification fields.
-- ---------------------------------------------------------------------------

create or replace function public.enforce_shop_write_rules()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  is_platform_admin boolean := public.is_admin();
  workflow_active boolean := coalesce(current_setting('ridelocal.shop_workflow', true), '') = 'on';
begin
  new.name := trim(new.name);
  new.slug := lower(trim(new.slug));
  new.description := nullif(trim(coalesce(new.description, '')), '');
  new.phone := nullif(trim(coalesce(new.phone, '')), '');
  new.email := nullif(trim(coalesce(new.email, '')), '');
  new.address := nullif(trim(coalesce(new.address, '')), '');
  new.city := nullif(trim(coalesce(new.city, '')), '');
  new.region := nullif(trim(coalesce(new.region, '')), '');
  new.cover_image_url := nullif(trim(coalesce(new.cover_image_url, '')), '');
  new.logo_url := nullif(trim(coalesce(new.logo_url, '')), '');

  if tg_op = 'INSERT' then
    if actor is not null and not is_platform_admin then
      new.owner_id := actor;
      new.verification_status := 'pending';
      new.rejection_reason := null;
      new.reviewed_by := null;
      new.reviewed_at := null;
      new.commission_percentage := null;
    end if;
    return new;
  end if;

  if actor is not null and not is_platform_admin and not workflow_active then
    if new.verification_status is distinct from old.verification_status then
      raise exception 'Only RideLocal admins can change shop verification status.' using errcode = '42501';
    end if;
    if new.rejection_reason is distinct from old.rejection_reason then
      raise exception 'Review notes are managed by RideLocal admins.' using errcode = '42501';
    end if;
    if new.reviewed_by is distinct from old.reviewed_by
      or new.reviewed_at is distinct from old.reviewed_at then
      raise exception 'Review metadata is managed by RideLocal admins.' using errcode = '42501';
    end if;
    if new.owner_id is distinct from old.owner_id then
      raise exception 'Shop ownership cannot be changed from the dashboard.' using errcode = '42501';
    end if;
    if new.slug is distinct from old.slug then
      raise exception 'Shop handles are managed by RideLocal.' using errcode = '42501';
    end if;
    if new.commission_percentage is distinct from old.commission_percentage then
      raise exception 'Platform commission is managed by RideLocal admins.' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$fn$;

drop trigger if exists shops_enforce_write_rules on public.shops;
create trigger shops_enforce_write_rules
  before insert or update on public.shops
  for each row execute function public.enforce_shop_write_rules();

-- ---------------------------------------------------------------------------
-- 8. Policy RPCs
-- ---------------------------------------------------------------------------

create or replace function public.set_shop_advance_percentage(
  p_shop_id uuid,
  p_percentage numeric
)
returns public.shops
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  shop_row public.shops;
begin
  if actor is null then
    raise exception 'Sign in to change your shop advance policy.' using errcode = '42501';
  end if;

  if not public.manages_shop(p_shop_id) then
    raise exception 'You can only change the advance policy for your own shop.' using errcode = '42501';
  end if;

  if p_percentage is null or p_percentage < 0 or p_percentage > 100 then
    raise exception 'Advance percentage must be between 0 and 100.' using errcode = '22023';
  end if;

  if p_percentage <> round(p_percentage, 2) then
    raise exception 'Use at most two decimal places, such as 12.5.' using errcode = '22023';
  end if;

  update public.shops
  set advance_percentage = round(p_percentage, 2)
  where id = p_shop_id
  returning * into shop_row;

  if shop_row.id is null then
    raise exception 'Shop not found.' using errcode = 'P0002';
  end if;

  return shop_row;
end;
$fn$;

create or replace function public.set_platform_default_commission(p_percentage numeric)
returns public.platform_settings
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  settings_row public.platform_settings;
begin
  if not public.is_admin() then
    raise exception 'Only RideLocal admins can change platform commission.' using errcode = '42501';
  end if;

  if p_percentage is null or p_percentage < 0 or p_percentage > 100 then
    raise exception 'Commission percentage must be between 0 and 100.' using errcode = '22023';
  end if;

  if p_percentage <> round(p_percentage, 2) then
    raise exception 'Use at most two decimal places, such as 10.5.' using errcode = '22023';
  end if;

  update public.platform_settings
  set
    default_commission_percentage = round(p_percentage, 2),
    updated_by = auth.uid()
  where id
  returning * into settings_row;

  return settings_row;
end;
$fn$;

create or replace function public.set_shop_commission(
  p_shop_id uuid,
  p_percentage numeric default null
)
returns public.shops
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  shop_row public.shops;
begin
  if not public.is_admin() then
    raise exception 'Only RideLocal admins can change shop commission.' using errcode = '42501';
  end if;

  if p_percentage is not null and (p_percentage < 0 or p_percentage > 100) then
    raise exception 'Commission percentage must be between 0 and 100.' using errcode = '22023';
  end if;

  if p_percentage is not null and p_percentage <> round(p_percentage, 2) then
    raise exception 'Use at most two decimal places, such as 8.5.' using errcode = '22023';
  end if;

  update public.shops
  set commission_percentage = case when p_percentage is null then null else round(p_percentage, 2) end
  where id = p_shop_id
  returning * into shop_row;

  if shop_row.id is null then
    raise exception 'Shop not found.' using errcode = 'P0002';
  end if;

  return shop_row;
end;
$fn$;

revoke all on function public.set_shop_advance_percentage(uuid, numeric) from public;
revoke all on function public.set_platform_default_commission(numeric) from public;
revoke all on function public.set_shop_commission(uuid, numeric) from public;
grant execute on function public.set_shop_advance_percentage(uuid, numeric) to authenticated;
grant execute on function public.set_platform_default_commission(numeric) to authenticated;
grant execute on function public.set_shop_commission(uuid, numeric) to authenticated;

-- ---------------------------------------------------------------------------
-- 9. Payments
--    One row per payment attempt. Rows are written by server-side code only and
--    are never deleted by clients. transaction_reference and idempotency_key are
--    unique so a gateway callback cannot create a duplicate record.
-- ---------------------------------------------------------------------------

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete restrict,
  customer_id uuid not null references public.profiles (id) on delete restrict,
  shop_id uuid not null references public.shops (id) on delete restrict,
  provider public.payment_provider not null,
  method text not null,
  transaction_reference text not null,
  idempotency_key text not null,
  provider_reference text,
  amount numeric(10, 2) not null,
  currency text not null default 'BDT',
  status public.payment_status not null default 'pending',
  failure_reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  verified_at timestamptz,
  constraint payments_amount_positive check (amount > 0),
  constraint payments_currency_bdt check (currency = 'BDT'),
  constraint payments_reference_unique unique (transaction_reference),
  constraint payments_idempotency_unique unique (idempotency_key),
  constraint payments_method_length check (char_length(method) between 2 and 40),
  constraint payments_status_allowed
    check (status in ('pending', 'paid', 'failed', 'refunded', 'partially_refunded')),
  constraint payments_verified_at_required
    check (status not in ('paid', 'refunded', 'partially_refunded') or verified_at is not null),
  constraint payments_failure_reason_length
    check (failure_reason is null or char_length(failure_reason) <= 500)
);

create index if not exists payments_booking_idx on public.payments (booking_id);
create index if not exists payments_shop_idx on public.payments (shop_id, created_at desc);
create index if not exists payments_customer_idx on public.payments (customer_id, created_at desc);

alter table public.payments enable row level security;

drop policy if exists "payments_select_customer" on public.payments;
create policy "payments_select_customer"
  on public.payments for select
  to authenticated
  using (customer_id = auth.uid());

drop policy if exists "payments_select_shop" on public.payments;
create policy "payments_select_shop"
  on public.payments for select
  to authenticated
  using (public.manages_shop(shop_id));

drop policy if exists "payments_select_admin" on public.payments;
create policy "payments_select_admin"
  on public.payments for select
  to authenticated
  using (public.is_admin());

revoke all on public.payments from anon;
revoke insert, update, delete on public.payments from authenticated;
grant select on public.payments to authenticated;

-- ---------------------------------------------------------------------------
-- 10. Refunds (preparation only — no automatic refunds)
-- ---------------------------------------------------------------------------

create table if not exists public.refunds (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete restrict,
  payment_id uuid not null references public.payments (id) on delete restrict,
  customer_id uuid not null references public.profiles (id) on delete restrict,
  shop_id uuid not null references public.shops (id) on delete restrict,
  amount numeric(10, 2) not null,
  currency text not null default 'BDT',
  reason text not null,
  status public.refund_status not null default 'requested',
  reference text,
  created_at timestamptz not null default now(),
  processed_at timestamptz,
  constraint refunds_amount_positive check (amount > 0),
  constraint refunds_currency_bdt check (currency = 'BDT'),
  constraint refunds_reference_unique unique (reference),
  constraint refunds_reason_length check (char_length(reason) between 3 and 500),
  constraint refunds_processed_at_required
    check (status not in ('completed', 'failed', 'cancelled') or processed_at is not null)
);

create index if not exists refunds_booking_idx on public.refunds (booking_id);
create index if not exists refunds_payment_idx on public.refunds (payment_id);
create index if not exists refunds_shop_idx on public.refunds (shop_id, created_at desc);

alter table public.refunds enable row level security;

drop policy if exists "refunds_select_customer" on public.refunds;
create policy "refunds_select_customer"
  on public.refunds for select
  to authenticated
  using (customer_id = auth.uid());

drop policy if exists "refunds_select_shop" on public.refunds;
create policy "refunds_select_shop"
  on public.refunds for select
  to authenticated
  using (public.manages_shop(shop_id));

drop policy if exists "refunds_select_admin" on public.refunds;
create policy "refunds_select_admin"
  on public.refunds for select
  to authenticated
  using (public.is_admin());

revoke all on public.refunds from anon;
revoke insert, update, delete on public.refunds from authenticated;
grant select on public.refunds to authenticated;

-- ---------------------------------------------------------------------------
-- 11. Payouts (preparation only — no bank transfers)
-- ---------------------------------------------------------------------------

create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete restrict,
  amount numeric(12, 2) not null,
  currency text not null default 'BDT',
  status public.payout_status not null default 'pending',
  reference text,
  note text,
  created_at timestamptz not null default now(),
  processed_at timestamptz,
  constraint payouts_amount_positive check (amount > 0),
  constraint payouts_currency_bdt check (currency = 'BDT'),
  constraint payouts_reference_unique unique (reference),
  constraint payouts_status_processed_at_required
    check (status not in ('paid', 'failed', 'cancelled') or processed_at is not null),
  constraint payouts_note_length check (note is null or char_length(note) <= 500)
);

create index if not exists payouts_shop_idx on public.payouts (shop_id, created_at desc);

create table if not exists public.payout_items (
  payout_id uuid not null references public.payouts (id) on delete restrict,
  booking_id uuid not null references public.bookings (id) on delete restrict,
  amount numeric(10, 2) not null,
  primary key (payout_id, booking_id),
  constraint payout_items_amount_positive check (amount > 0)
);

alter table public.payouts enable row level security;
alter table public.payout_items enable row level security;

drop policy if exists "payouts_select_shop" on public.payouts;
create policy "payouts_select_shop"
  on public.payouts for select
  to authenticated
  using (public.manages_shop(shop_id));

drop policy if exists "payouts_select_admin" on public.payouts;
create policy "payouts_select_admin"
  on public.payouts for select
  to authenticated
  using (public.is_admin());

drop policy if exists "payout_items_select_visible" on public.payout_items;
create policy "payout_items_select_visible"
  on public.payout_items for select
  to authenticated
  using (
    exists (
      select 1
      from public.payouts p
      where p.id = payout_items.payout_id
        and (public.manages_shop(p.shop_id) or public.is_admin())
    )
  );

revoke all on public.payouts from anon;
revoke insert, update, delete on public.payouts from authenticated;
grant select on public.payouts to authenticated;

revoke all on public.payout_items from anon;
revoke insert, update, delete on public.payout_items from authenticated;
grant select on public.payout_items to authenticated;

commit;

-- ===========================================================================
-- Phase 9 · Notifications (20251126180000_phase9_notifications.sql)
-- ===========================================================================

-- Phase 9 · Step 1
-- Centralised in-app notifications: richer notification rows, per-user
-- preferences, database-driven event triggers, realtime publication.
-- Apply after 20251126150000_phase8_payments_and_commission.sql.
--
-- Notification rows are only ever written by security-definer triggers or
-- trusted server-side code. The API can read its own rows and change read_at.

begin;

-- ---------------------------------------------------------------------------
-- 1. Notification kinds
--    Existing kinds from Phase 5 stay; new kinds cover request confirmation,
--    payment status changes, shop application review and vehicle review.
-- ---------------------------------------------------------------------------

alter type public.notification_kind add value if not exists 'booking_submitted';
alter type public.notification_kind add value if not exists 'payment_updated';
alter type public.notification_kind add value if not exists 'shop_application_submitted';
alter type public.notification_kind add value if not exists 'shop_application_approved';
alter type public.notification_kind add value if not exists 'shop_application_rejected';
alter type public.notification_kind add value if not exists 'shop_suspended';
alter type public.notification_kind add value if not exists 'vehicle_listing_submitted';
alter type public.notification_kind add value if not exists 'vehicle_listing_approved';
alter type public.notification_kind add value if not exists 'vehicle_listing_rejected';

-- ---------------------------------------------------------------------------
-- 2. Notification columns
--    entity_* replaces the booking-only link; action_url is the route the
--    client opens; dedupe_key makes event handling idempotent.
-- ---------------------------------------------------------------------------

alter table public.notifications
  add column if not exists entity_type text,
  add column if not exists entity_id uuid,
  add column if not exists action_url text,
  add column if not exists dedupe_key text,
  add column if not exists metadata jsonb not null default '{}'::jsonb;

alter table public.notifications
  drop constraint if exists notifications_entity_type_length,
  drop constraint if exists notifications_action_url_length,
  drop constraint if exists notifications_dedupe_key_length;

alter table public.notifications
  add constraint notifications_entity_type_length
    check (entity_type is null or char_length(entity_type) between 2 and 40),
  add constraint notifications_action_url_length
    check (action_url is null or char_length(action_url) <= 200),
  add constraint notifications_dedupe_key_length
    check (dedupe_key is null or char_length(dedupe_key) <= 160);

create unique index if not exists notifications_user_dedupe_idx
  on public.notifications (user_id, dedupe_key)
  where dedupe_key is not null;

create index if not exists notifications_entity_idx
  on public.notifications (entity_type, entity_id);

-- Keep historical rows linked to their booking.
update public.notifications
set entity_type = 'booking',
    entity_id = coalesce(entity_id, booking_id)
where booking_id is not null
  and (entity_type is null or entity_id is null);

-- ---------------------------------------------------------------------------
-- 3. Notification preferences
--    One row per user. Missing rows mean "defaults on". Email delivery is
--    stored as a preference only — no email provider is connected in this phase.
-- ---------------------------------------------------------------------------

create table if not exists public.notification_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  in_app_enabled boolean not null default true,
  email_enabled boolean not null default false,
  booking_updates boolean not null default true,
  shop_updates boolean not null default true,
  platform_updates boolean not null default true,
  marketing_updates boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists notification_preferences_set_updated_at on public.notification_preferences;
create trigger notification_preferences_set_updated_at
  before update on public.notification_preferences
  for each row execute function public.set_updated_at();

alter table public.notification_preferences enable row level security;

drop policy if exists "notification_preferences_select_own" on public.notification_preferences;
create policy "notification_preferences_select_own"
  on public.notification_preferences for select
  to authenticated
  using (user_id = auth.uid());

drop policy if exists "notification_preferences_insert_own" on public.notification_preferences;
create policy "notification_preferences_insert_own"
  on public.notification_preferences for insert
  to authenticated
  with check (user_id = auth.uid());

drop policy if exists "notification_preferences_update_own" on public.notification_preferences;
create policy "notification_preferences_update_own"
  on public.notification_preferences for update
  to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

revoke all on public.notification_preferences from anon;
revoke insert, update, delete on public.notification_preferences from authenticated;
grant select, insert on public.notification_preferences to authenticated;
grant update (
  in_app_enabled,
  email_enabled,
  booking_updates,
  shop_updates,
  platform_updates,
  marketing_updates
) on public.notification_preferences to authenticated;

-- ---------------------------------------------------------------------------
-- 4. Internal helpers
--    notification_in_app_enabled: respects the recipient's stored preferences.
--    create_notification: the single write path, idempotent via dedupe_key.
-- ---------------------------------------------------------------------------

create or replace function public.notification_in_app_enabled(
  p_user_id uuid,
  p_category text
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $fn$
  select
    coalesce(
      (select np.in_app_enabled
       from public.notification_preferences np
       where np.user_id = p_user_id),
      true
    )
    and coalesce(
      (select case p_category
                when 'booking' then np.booking_updates
                when 'shop' then np.shop_updates
                when 'platform' then np.platform_updates
                when 'marketing' then np.marketing_updates
                else true
              end
       from public.notification_preferences np
       where np.user_id = p_user_id),
      true
    );
$fn$;

revoke all on function public.notification_in_app_enabled(uuid, text) from public;

create or replace function public.create_notification(
  p_user_id uuid,
  p_kind public.notification_kind,
  p_title text,
  p_body text,
  p_entity_type text,
  p_entity_id uuid,
  p_action_url text,
  p_dedupe_key text,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_title text := left(nullif(trim(coalesce(p_title, '')), ''), 160);
  v_body text := left(nullif(trim(coalesce(p_body, '')), ''), 500);
begin
  if p_user_id is null then
    return;
  end if;

  if v_title is null or char_length(v_title) < 2 then
    v_title := 'RideLocal update';
  end if;

  insert into public.notifications (
    user_id,
    booking_id,
    kind,
    title,
    body,
    entity_type,
    entity_id,
    action_url,
    dedupe_key,
    metadata
  )
  values (
    p_user_id,
    case when p_entity_type = 'booking' then p_entity_id else null end,
    p_kind,
    v_title,
    v_body,
    p_entity_type,
    p_entity_id,
    left(p_action_url, 200),
    left(p_dedupe_key, 160),
    coalesce(p_metadata, '{}'::jsonb)
  )
  on conflict (user_id, dedupe_key) where dedupe_key is not null do nothing;
end;
$fn$;

revoke all on function public.create_notification(
  uuid, public.notification_kind, text, text, text, uuid, text, text, jsonb
) from public;

-- ---------------------------------------------------------------------------
-- 5. Booking event trigger
--    Replaces the notification inserts that used to live inside the Phase 5
--    booking RPCs, so every booking event has exactly one writer.
-- ---------------------------------------------------------------------------

create or replace function public.handle_booking_notifications()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  team record;
  v_customer_url text := '/dashboard/bookings/' || new.id::text;
  v_shop_url text := '/shop/bookings/' || new.id::text;
  v_status_label text;
begin
  if tg_op = 'INSERT' then
    for team in
      select distinct t.user_id
      from (
        select s.owner_id as user_id
        from public.shops s
        where s.id = new.shop_id
        union
        select m.user_id
        from public.shop_members m
        where m.shop_id = new.shop_id
      ) t
      where t.user_id is not null
        and t.user_id <> new.customer_id
    loop
      if public.notification_in_app_enabled(team.user_id, 'booking') then
        perform public.create_notification(
          team.user_id,
          'booking_requested',
          'New rental request ' || new.booking_reference,
          new.customer_name || ' requested ' || new.vehicle_name ||
            ' · ' || to_char(new.pickup_date, 'DD Mon YYYY') ||
            ' → ' || to_char(new.return_date, 'DD Mon YYYY'),
          'booking',
          new.id,
          v_shop_url,
          'booking:' || new.id::text || ':requested:' || team.user_id::text,
          jsonb_build_object('booking_reference', new.booking_reference)
        );
      end if;
    end loop;

    if public.notification_in_app_enabled(new.customer_id, 'booking') then
      perform public.create_notification(
        new.customer_id,
        'booking_submitted',
        'Request sent ' || new.booking_reference,
        'Your request for ' || new.vehicle_name || ' at ' || new.shop_name ||
          ' was sent. The shop reviews it before anything is confirmed.',
        'booking',
        new.id,
        v_customer_url,
        'booking:' || new.id::text || ':submitted',
        jsonb_build_object('booking_reference', new.booking_reference)
      );
    end if;

    return new;
  end if;

  if new.booking_status is distinct from old.booking_status then
    if new.booking_status = 'confirmed' then
      if public.notification_in_app_enabled(new.customer_id, 'booking') then
        perform public.create_notification(
          new.customer_id,
          'booking_confirmed',
          'Booking confirmed ' || new.booking_reference,
          new.shop_name || ' confirmed your rental for ' || new.vehicle_name || '.' ||
            coalesce(' Note: ' || nullif(trim(new.shop_response_note), ''), ''),
          'booking',
          new.id,
          v_customer_url,
          'booking:' || new.id::text || ':confirmed',
          jsonb_build_object('booking_reference', new.booking_reference)
        );
      end if;
    elsif new.booking_status = 'rejected' then
      if public.notification_in_app_enabled(new.customer_id, 'booking') then
        perform public.create_notification(
          new.customer_id,
          'booking_rejected',
          'Booking declined ' || new.booking_reference,
          new.shop_name || ' could not accept your request for ' || new.vehicle_name ||
            coalesce(' Reason: ' || nullif(trim(new.rejection_reason), ''), '.'),
          'booking',
          new.id,
          v_customer_url,
          'booking:' || new.id::text || ':rejected',
          jsonb_build_object('booking_reference', new.booking_reference)
        );
      end if;
    elsif new.booking_status = 'cancelled' then
      for team in
        select distinct t.user_id
        from (
          select s.owner_id as user_id
          from public.shops s
          where s.id = new.shop_id
          union
          select m.user_id
          from public.shop_members m
          where m.shop_id = new.shop_id
        ) t
        where t.user_id is not null
          and t.user_id <> coalesce(actor, '00000000-0000-0000-0000-000000000000'::uuid)
      loop
        if public.notification_in_app_enabled(team.user_id, 'booking') then
          perform public.create_notification(
            team.user_id,
            'booking_cancelled',
            'Booking cancelled ' || new.booking_reference,
            new.customer_name || ' cancelled the request for ' || new.vehicle_name || '.',
            'booking',
            new.id,
            v_shop_url,
            'booking:' || new.id::text || ':cancelled:' || team.user_id::text,
            jsonb_build_object('booking_reference', new.booking_reference)
          );
        end if;
      end loop;
    elsif new.booking_status = 'completed' then
      if public.notification_in_app_enabled(new.customer_id, 'booking') then
        perform public.create_notification(
          new.customer_id,
          'booking_completed',
          'Rental completed ' || new.booking_reference,
          'Your rental of ' || new.vehicle_name || ' with ' || new.shop_name ||
            ' is marked complete.',
          'booking',
          new.id,
          v_customer_url,
          'booking:' || new.id::text || ':completed',
          jsonb_build_object('booking_reference', new.booking_reference)
        );
      end if;
    end if;
  end if;

  if new.payment_status is distinct from old.payment_status then
    v_status_label := replace(new.payment_status::text, '_', ' ');

    if public.notification_in_app_enabled(new.customer_id, 'booking') then
      perform public.create_notification(
        new.customer_id,
        'payment_updated',
        'Payment update ' || new.booking_reference,
        'Payment status for ' || new.vehicle_name || ' is now ' || v_status_label ||
          '. No money moves through RideLocal.',
        'booking',
        new.id,
        v_customer_url,
        null,
        jsonb_build_object(
          'booking_reference', new.booking_reference,
          'payment_status', new.payment_status
        )
      );
    end if;

    for team in
      select distinct t.user_id
      from (
        select s.owner_id as user_id
        from public.shops s
        where s.id = new.shop_id
        union
        select m.user_id
        from public.shop_members m
        where m.shop_id = new.shop_id
      ) t
      where t.user_id is not null
        and t.user_id <> new.customer_id
    loop
      if public.notification_in_app_enabled(team.user_id, 'booking') then
        perform public.create_notification(
          team.user_id,
          'payment_updated',
          'Payment update ' || new.booking_reference,
          new.customer_name || ' · ' || new.vehicle_name || ' is now ' || v_status_label || '.',
          'booking',
          new.id,
          v_shop_url,
          null,
          jsonb_build_object(
            'booking_reference', new.booking_reference,
            'payment_status', new.payment_status
          )
        );
      end if;
    end loop;
  end if;

  return new;
end;
$fn$;

drop trigger if exists bookings_notify_events on public.bookings;
create trigger bookings_notify_events
  after insert or update of booking_status, payment_status on public.bookings
  for each row execute function public.handle_booking_notifications();

-- ---------------------------------------------------------------------------
-- 6. Shop application events
--    New/resubmitted applications notify admins; review decisions notify the
--    shop owner. Routine shop edits never notify anyone.
-- ---------------------------------------------------------------------------

create or replace function public.handle_shop_notifications()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  admin_row record;
  v_shop_url text := '/admin/shops/' || new.id::text;
begin
  if tg_op = 'INSERT' then
    if new.verification_status = 'pending' then
      for admin_row in select id from public.profiles where role = 'admin' loop
        if public.notification_in_app_enabled(admin_row.id, 'platform') then
          perform public.create_notification(
            admin_row.id,
            'shop_application_submitted',
            'New shop application: ' || new.name,
            coalesce(new.city, 'Location not given') || ' · submitted for review.',
            'shop',
            new.id,
            v_shop_url,
            'shop:' || new.id::text || ':application:' ||
              to_char(coalesce(new.created_at, now()), 'YYYYMMDDHH24MISS'),
            jsonb_build_object('shop_slug', new.slug)
          );
        end if;
      end loop;
    end if;

    return new;
  end if;

  if new.verification_status is distinct from old.verification_status then
    if new.verification_status = 'pending' and old.verification_status = 'rejected' then
      for admin_row in select id from public.profiles where role = 'admin' loop
        if public.notification_in_app_enabled(admin_row.id, 'platform') then
          perform public.create_notification(
            admin_row.id,
            'shop_application_submitted',
            'Application resubmitted: ' || new.name,
            'The owner asked for another review.',
            'shop',
            new.id,
            v_shop_url,
            'shop:' || new.id::text || ':application:' ||
              to_char(coalesce(new.updated_at, now()), 'YYYYMMDDHH24MISS'),
            jsonb_build_object('shop_slug', new.slug)
          );
        end if;
      end loop;
    -- Account and security decisions always reach the owner, even when the
    -- owner has muted shop updates. These are not marketing noise.
    elsif new.verification_status = 'approved' then
      perform public.create_notification(
        new.owner_id,
        'shop_application_approved',
        'Shop approved: ' || new.name,
        'Your shop is verified. You can publish vehicles and accept rental requests.',
        'shop',
        new.id,
        '/shop/dashboard',
        'shop:' || new.id::text || ':review:approved',
        jsonb_build_object('shop_slug', new.slug)
      );
    elsif new.verification_status = 'rejected' then
      perform public.create_notification(
        new.owner_id,
        'shop_application_rejected',
        'Shop application declined: ' || new.name,
        coalesce(nullif(trim(new.rejection_reason), ''),
          'Open the application page to review the next steps.'),
        'shop',
        new.id,
        '/shop/application',
        'shop:' || new.id::text || ':review:rejected',
        jsonb_build_object('shop_slug', new.slug)
      );
    elsif new.verification_status = 'suspended' then
      perform public.create_notification(
        new.owner_id,
        'shop_suspended',
        'Shop suspended: ' || new.name,
        coalesce(nullif(trim(new.rejection_reason), ''),
          'Contact RideLocal support before accepting new requests.'),
        'shop',
        new.id,
        '/shop/application',
        'shop:' || new.id::text || ':review:suspended',
        jsonb_build_object('shop_slug', new.slug)
      );
    end if;
  end if;

  return new;
end;
$fn$;

drop trigger if exists shops_notify_events on public.shops;
create trigger shops_notify_events
  after insert or update of verification_status on public.shops
  for each row execute function public.handle_shop_notifications();

-- ---------------------------------------------------------------------------
-- 7. Vehicle listing events
--    Submissions notify admins; review decisions notify the shop team.
-- ---------------------------------------------------------------------------

create or replace function public.handle_vehicle_notifications()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  admin_row record;
  team record;
  v_shop_name text;
begin
  select s.name into v_shop_name from public.shops s where s.id = new.shop_id;

  if tg_op = 'UPDATE' then
    if new.status is not distinct from old.status then
      return new;
    end if;
  end if;

  if new.status = 'under_review' then
    for admin_row in select id from public.profiles where role = 'admin' loop
      if public.notification_in_app_enabled(admin_row.id, 'platform') then
        perform public.create_notification(
          admin_row.id,
          'vehicle_listing_submitted',
          'Listing needs review: ' || new.name,
          coalesce(v_shop_name, 'A shop') || ' submitted a vehicle listing.',
          'vehicle',
          new.id,
          '/admin/vehicles',
          'vehicle:' || new.id::text || ':submitted:' ||
            to_char(coalesce(new.updated_at, now()), 'YYYYMMDDHH24MISS'),
          jsonb_build_object('shop_id', new.shop_id)
        );
      end if;
    end loop;
  elsif new.status in ('published', 'rejected') then
    for team in
      select distinct t.user_id
      from (
        select s.owner_id as user_id
        from public.shops s
        where s.id = new.shop_id
        union
        select m.user_id
        from public.shop_members m
        where m.shop_id = new.shop_id
      ) t
      where t.user_id is not null
    loop
      if public.notification_in_app_enabled(team.user_id, 'shop') then
        if new.status = 'published' then
          perform public.create_notification(
            team.user_id,
            'vehicle_listing_approved',
            'Listing approved: ' || new.name,
            'The listing is live on RideLocal.',
            'vehicle',
            new.id,
            '/shop/vehicles',
            'vehicle:' || new.id::text || ':review:published:' || team.user_id::text,
            jsonb_build_object('shop_id', new.shop_id)
          );
        else
          perform public.create_notification(
            team.user_id,
            'vehicle_listing_rejected',
            'Listing declined: ' || new.name,
            coalesce(nullif(trim(new.rejection_reason), ''),
              'Open the listing to review the feedback.'),
            'vehicle',
            new.id,
            '/shop/vehicles',
            'vehicle:' || new.id::text || ':review:rejected:' || team.user_id::text,
            jsonb_build_object('shop_id', new.shop_id)
          );
        end if;
      end if;
    end loop;
  end if;

  return new;
end;
$fn$;

drop trigger if exists vehicles_notify_events on public.vehicles;
create trigger vehicles_notify_events
  after insert or update of status on public.vehicles
  for each row execute function public.handle_vehicle_notifications();

-- ---------------------------------------------------------------------------
-- 8. Phase 5 booking RPCs, recreated without their notification inserts.
--    The trigger above is now the only writer for booking notifications.
-- ---------------------------------------------------------------------------

create or replace function public.create_booking_request(
  p_vehicle_id uuid,
  p_pickup_date date,
  p_return_date date,
  p_pickup_time time,
  p_customer_name text,
  p_customer_phone text,
  p_customer_email text,
  p_customer_notes text default null,
  p_return_time time default null
)
returns public.bookings
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  local_today date := (now() at time zone 'Asia/Dhaka')::date;
  v_name text := nullif(trim(coalesce(p_customer_name, '')), '');
  v_phone text := nullif(trim(coalesce(p_customer_phone, '')), '');
  v_email text := nullif(trim(coalesce(p_customer_email, '')), '');
  v_notes text := nullif(trim(coalesce(p_customer_notes, '')), '');
  v_duration integer;
  vehicle_row public.vehicles;
  shop_row public.shops;
  booking_row public.bookings;
  attempts integer := 0;
begin
  if actor is null then
    raise exception 'Sign in to request this ride.' using errcode = '42501';
  end if;

  if v_name is null or char_length(v_name) < 2 then
    raise exception 'Enter your full name.' using errcode = '22023';
  end if;
  if v_phone is null or char_length(v_phone) < 6 then
    raise exception 'Enter a reachable phone number.' using errcode = '22023';
  end if;
  if v_email is null or char_length(v_email) < 5 or position('@' in v_email) = 0 then
    raise exception 'Enter a valid email address.' using errcode = '22023';
  end if;
  if v_notes is not null and char_length(v_notes) > 1000 then
    raise exception 'Messages must be 1000 characters or fewer.' using errcode = '22023';
  end if;

  if p_pickup_date < local_today then
    raise exception 'Pickup date cannot be in the past.' using errcode = '22023';
  end if;
  if p_return_date <= p_pickup_date then
    raise exception 'Return date must be after the pickup date.' using errcode = '22023';
  end if;

  v_duration := p_return_date - p_pickup_date;
  if v_duration < 1 or v_duration > 90 then
    raise exception 'Rental duration must be between 1 and 90 days.' using errcode = '22023';
  end if;

  select * into vehicle_row
  from public.vehicles v
  where v.id = p_vehicle_id;

  if vehicle_row.id is null then
    raise exception 'Vehicle not found.' using errcode = 'P0002';
  end if;

  if vehicle_row.status <> 'published' then
    raise exception 'This ride is not open for rental requests right now.' using errcode = '22023';
  end if;

  select * into shop_row
  from public.shops s
  where s.id = vehicle_row.shop_id;

  if shop_row.id is null or shop_row.verification_status <> 'approved' then
    raise exception 'This shop is not accepting rental requests right now.' using errcode = '22023';
  end if;

  loop
    attempts := attempts + 1;
    begin
      insert into public.bookings (
        customer_id,
        shop_id,
        vehicle_id,
        pickup_date,
        return_date,
        pickup_time,
        return_time,
        customer_name,
        customer_phone,
        customer_email,
        customer_notes,
        rental_duration,
        estimated_rental_price,
        estimated_deposit,
        vehicle_name,
        vehicle_image_url,
        vehicle_category,
        vehicle_custom_category,
        shop_name,
        shop_slug,
        shop_phone,
        shop_email,
        shop_city,
        shop_region
      )
      values (
        actor,
        vehicle_row.shop_id,
        vehicle_row.id,
        p_pickup_date,
        p_return_date,
        p_pickup_time,
        p_return_time,
        v_name,
        v_phone,
        v_email,
        v_notes,
        v_duration,
        round(vehicle_row.daily_price * v_duration, 2),
        vehicle_row.security_deposit,
        vehicle_row.name,
        coalesce(vehicle_row.primary_image_url, vehicle_row.images[1]),
        vehicle_row.category,
        vehicle_row.custom_category_name,
        shop_row.name,
        shop_row.slug,
        shop_row.phone,
        shop_row.email,
        shop_row.city,
        shop_row.region
      )
      returning * into booking_row;
      exit;
    exception
      when unique_violation then
        if attempts >= 5 then
          raise;
        end if;
    end;
  end loop;

  return booking_row;
end;
$fn$;

create or replace function public.cancel_booking(
  p_booking_id uuid,
  p_reason text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  local_today date := (now() at time zone 'Asia/Dhaka')::date;
  booking_row public.bookings;
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
begin
  if actor is null then
    raise exception 'Sign in to manage this booking.' using errcode = '42501';
  end if;

  select * into booking_row
  from public.bookings b
  where b.id = p_booking_id
  for update;

  if booking_row.id is null then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;

  if booking_row.customer_id <> actor then
    raise exception 'You can only cancel your own rental requests.' using errcode = '42501';
  end if;

  if booking_row.booking_status not in ('pending', 'confirmed') then
    raise exception 'This booking can no longer be cancelled.' using errcode = '22023';
  end if;

  if booking_row.pickup_date < local_today then
    raise exception 'This rental has already started and cannot be cancelled online.' using errcode = '22023';
  end if;

  if v_reason is not null and char_length(v_reason) > 500 then
    raise exception 'Cancellation reasons must be 500 characters or fewer.' using errcode = '22023';
  end if;

  perform set_config('ridelocal.booking_workflow', 'on', true);

  update public.bookings
  set
    booking_status = 'cancelled',
    cancellation_reason = v_reason,
    rejection_reason = null
  where id = p_booking_id
  returning * into booking_row;

  return booking_row;
end;
$fn$;

create or replace function public.confirm_booking(
  p_booking_id uuid,
  p_note text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  booking_row public.bookings;
  vehicle_row public.vehicles;
  shop_row public.shops;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  if actor is null then
    raise exception 'Sign in to manage this booking.' using errcode = '42501';
  end if;

  select * into booking_row
  from public.bookings b
  where b.id = p_booking_id
  for update;

  if booking_row.id is null then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;

  if not public.manages_shop(booking_row.shop_id) then
    raise exception 'You can only manage bookings for your own shop.' using errcode = '42501';
  end if;

  if booking_row.booking_status <> 'pending' then
    raise exception 'Only pending requests can be confirmed.' using errcode = '22023';
  end if;

  if v_note is not null and char_length(v_note) > 1000 then
    raise exception 'Response notes must be 1000 characters or fewer.' using errcode = '22023';
  end if;

  select * into vehicle_row
  from public.vehicles v
  where v.id = booking_row.vehicle_id;

  if vehicle_row.id is null or vehicle_row.status <> 'published' then
    raise exception 'This vehicle is no longer published, so the request cannot be confirmed.' using errcode = '22023';
  end if;

  select * into shop_row
  from public.shops s
  where s.id = booking_row.shop_id;

  if shop_row.id is null or shop_row.verification_status <> 'approved' then
    raise exception 'Only approved shops can confirm bookings.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('ridelocal.vehicle-booking.' || booking_row.vehicle_id::text, 0)
  );

  if public.booking_window_overlaps(
    booking_row.vehicle_id,
    booking_row.pickup_date,
    booking_row.pickup_time,
    booking_row.return_date,
    booking_row.return_time,
    booking_row.id
  ) then
    raise exception 'This vehicle already has a confirmed booking that overlaps these dates.'
      using errcode = '23P01';
  end if;

  perform set_config('ridelocal.booking_workflow', 'on', true);

  update public.bookings
  set
    booking_status = 'confirmed',
    shop_response_note = v_note,
    rejection_reason = null
  where id = p_booking_id
  returning * into booking_row;

  return booking_row;
end;
$fn$;

create or replace function public.reject_booking(
  p_booking_id uuid,
  p_reason text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  booking_row public.bookings;
  v_reason text := nullif(trim(coalesce(p_reason, '')), '');
begin
  if actor is null then
    raise exception 'Sign in to manage this booking.' using errcode = '42501';
  end if;

  select * into booking_row
  from public.bookings b
  where b.id = p_booking_id
  for update;

  if booking_row.id is null then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;

  if not public.manages_shop(booking_row.shop_id) then
    raise exception 'You can only manage bookings for your own shop.' using errcode = '42501';
  end if;

  if booking_row.booking_status <> 'pending' then
    raise exception 'Only pending requests can be rejected.' using errcode = '22023';
  end if;

  if v_reason is not null and char_length(v_reason) > 500 then
    raise exception 'Rejection reasons must be 500 characters or fewer.' using errcode = '22023';
  end if;

  perform set_config('ridelocal.booking_workflow', 'on', true);

  update public.bookings
  set
    booking_status = 'rejected',
    rejection_reason = v_reason
  where id = p_booking_id
  returning * into booking_row;

  return booking_row;
end;
$fn$;

create or replace function public.complete_booking(p_booking_id uuid)
returns public.bookings
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  local_today date := (now() at time zone 'Asia/Dhaka')::date;
  booking_row public.bookings;
begin
  if actor is null then
    raise exception 'Sign in to manage this booking.' using errcode = '42501';
  end if;

  select * into booking_row
  from public.bookings b
  where b.id = p_booking_id
  for update;

  if booking_row.id is null then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;

  if not public.manages_shop(booking_row.shop_id) then
    raise exception 'You can only manage bookings for your own shop.' using errcode = '42501';
  end if;

  if booking_row.booking_status <> 'confirmed' then
    raise exception 'Only confirmed bookings can be marked completed.' using errcode = '22023';
  end if;

  if booking_row.pickup_date > local_today then
    raise exception 'This rental has not started yet, so it cannot be completed.' using errcode = '22023';
  end if;

  perform set_config('ridelocal.booking_workflow', 'on', true);

  update public.bookings
  set booking_status = 'completed'
  where id = p_booking_id
  returning * into booking_row;

  return booking_row;
end;
$fn$;

revoke all on function public.create_booking_request(uuid, date, date, time, text, text, text, text, time) from public;
revoke all on function public.cancel_booking(uuid, text) from public;
revoke all on function public.confirm_booking(uuid, text) from public;
revoke all on function public.reject_booking(uuid, text) from public;
revoke all on function public.complete_booking(uuid) from public;
grant execute on function public.create_booking_request(uuid, date, date, time, text, text, text, text, time) to authenticated;
grant execute on function public.cancel_booking(uuid, text) to authenticated;
grant execute on function public.confirm_booking(uuid, text) to authenticated;
grant execute on function public.reject_booking(uuid, text) to authenticated;
grant execute on function public.complete_booking(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 9. Realtime
--    Notifications are streamed per user. Row level security still applies.
-- ---------------------------------------------------------------------------

do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception
  when duplicate_object then null;
  when undefined_object then null;
end
$$;

-- ---------------------------------------------------------------------------
-- 10. Grants
--    Reads and read_at updates only. Inserts stay closed to the API.
-- ---------------------------------------------------------------------------

revoke all on public.notifications from anon;
revoke insert, update, delete on public.notifications from authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

commit;

-- Phase 10 · Step 1
-- Booking-based reviews, ratings and moderation.
-- Reviews can only be created for a completed booking owned by the reviewer.
-- Public ratings are aggregated from published reviews only.
-- Apply after 20251126180000_phase9_notifications.sql.

begin;

-- ---------------------------------------------------------------------------
-- 1. Enums
--    Review visibility and report status. Notification kinds cover new shop
--    reviews, review reports and moderation decisions.
-- ---------------------------------------------------------------------------

do $$
begin
  create type public.review_status as enum ('published', 'hidden');
exception
  when duplicate_object then null;
end
$$;

do $$
begin
  create type public.review_report_status as enum ('open', 'resolved', 'dismissed');
exception
  when duplicate_object then null;
end
$$;

alter type public.notification_kind add value if not exists 'review_submitted';
alter type public.notification_kind add value if not exists 'review_reported';
alter type public.notification_kind add value if not exists 'review_moderation';

-- ---------------------------------------------------------------------------
-- 2. Reviews
--    One review per booking. Shop, vehicle and author details are snapshotted
--    from the booking so the review survives listing edits. The unique
--    booking_id constraint is the database-level duplicate guard.
-- ---------------------------------------------------------------------------

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  customer_id uuid not null references public.profiles (id) on delete cascade,
  shop_id uuid not null references public.shops (id) on delete cascade,
  vehicle_id uuid references public.vehicles (id) on delete set null,
  vehicle_name text,
  author_name text not null,
  rating smallint not null,
  body text,
  status public.review_status not null default 'published',
  moderation_note text,
  moderated_by uuid references public.profiles (id) on delete set null,
  moderated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reviews_booking_unique unique (booking_id),
  constraint reviews_rating_range check (rating between 1 and 5),
  constraint reviews_body_length check (
    body is null or char_length(body) between 10 and 1500
  ),
  constraint reviews_author_name_length check (char_length(author_name) between 1 and 120),
  constraint reviews_vehicle_name_length check (
    vehicle_name is null or char_length(vehicle_name) between 2 and 120
  ),
  constraint reviews_moderation_note_length check (
    moderation_note is null or char_length(moderation_note) <= 500
  )
);

create index if not exists reviews_shop_published_idx
  on public.reviews (shop_id, created_at desc)
  where status = 'published';

create index if not exists reviews_customer_idx
  on public.reviews (customer_id, created_at desc);

create index if not exists reviews_status_idx
  on public.reviews (status);

drop trigger if exists reviews_set_updated_at on public.reviews;
create trigger reviews_set_updated_at
  before update on public.reviews
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Review reports
--    One report per user per review. Reports are created through a
--    security-definer function; admins resolve or dismiss them.
-- ---------------------------------------------------------------------------

create table if not exists public.review_reports (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null,
  details text,
  status public.review_report_status not null default 'open',
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  constraint review_reports_unique_reporter unique (review_id, reporter_id),
  constraint review_reports_reason_allowed check (
    reason in ('spam', 'abuse', 'misleading', 'privacy', 'other')
  ),
  constraint review_reports_details_length check (
    details is null or char_length(details) <= 500
  )
);

create index if not exists review_reports_status_idx
  on public.review_reports (status, created_at desc);

create index if not exists review_reports_review_idx
  on public.review_reports (review_id);

-- ---------------------------------------------------------------------------
-- 4. Moderation history
--    Append-only audit trail. Only admins can read it.
-- ---------------------------------------------------------------------------

create table if not exists public.review_moderation_events (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews (id) on delete cascade,
  admin_id uuid references public.profiles (id) on delete set null,
  action text not null,
  note text,
  created_at timestamptz not null default now(),
  constraint review_moderation_events_action check (action in ('hidden', 'restored')),
  constraint review_moderation_events_note_length check (
    note is null or char_length(note) <= 500
  )
);

create index if not exists review_moderation_events_review_idx
  on public.review_moderation_events (review_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 5. Author display name
--    Public review lists show first name plus last initial. The full customer
--    name stays inside the booking, which only the customer, the shop team and
--    admins can read.
-- ---------------------------------------------------------------------------

create or replace function public.review_author_display(p_name text)
returns text
language plpgsql
immutable
as $fn$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_parts text[];
begin
  if v_name = '' then
    return 'RideLocal customer';
  end if;

  v_parts := regexp_split_to_array(v_name, '\s+');

  if array_length(v_parts, 1) = 1 then
    return left(v_parts[1], 120);
  end if;

  return left(
    v_parts[1] || ' ' || left(v_parts[array_length(v_parts, 1)], 1) || '.',
    120
  );
end;
$fn$;

revoke all on function public.review_author_display(text) from public;

-- ---------------------------------------------------------------------------
-- 6. Public read surface
--    A view owned by the migration role exposes only safe, published columns.
--    Direct table access stays closed to the API roles.
-- ---------------------------------------------------------------------------

create or replace view public.public_shop_reviews
with (security_invoker = false)
as
select
  r.id,
  r.shop_id,
  r.vehicle_id,
  r.vehicle_name,
  r.author_name,
  r.rating,
  r.body,
  r.created_at,
  r.updated_at
from public.reviews r
where r.status = 'published';

revoke all on public.public_shop_reviews from anon, authenticated;
grant select on public.public_shop_reviews to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 7. Central rating calculation
--    Single source of truth for averages and the 5→1 distribution. Hidden
--    (moderated) reviews are excluded everywhere because every caller uses
--    this function or the published-only view.
-- ---------------------------------------------------------------------------

create or replace function public.shop_rating_summary(p_shop_id uuid)
returns table (
  average_rating numeric,
  review_count integer,
  rating_5 integer,
  rating_4 integer,
  rating_3 integer,
  rating_2 integer,
  rating_1 integer
)
language sql
stable
security definer
set search_path = public, pg_temp
as $fn$
  select
    round(avg(r.rating)::numeric, 2) as average_rating,
    count(*)::integer as review_count,
    count(*) filter (where r.rating = 5)::integer as rating_5,
    count(*) filter (where r.rating = 4)::integer as rating_4,
    count(*) filter (where r.rating = 3)::integer as rating_3,
    count(*) filter (where r.rating = 2)::integer as rating_2,
    count(*) filter (where r.rating = 1)::integer as rating_1
  from public.reviews r
  where r.shop_id = p_shop_id
    and r.status = 'published';
$fn$;

revoke all on function public.shop_rating_summary(uuid) from public;
grant execute on function public.shop_rating_summary(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 8. Scoped read functions
--    Booking review: the booking customer, the shop team or an admin.
--    Shop feed: the shop team or an admin, including hidden rows.
--    Admin feed / reports / history: admins only.
-- ---------------------------------------------------------------------------

create or replace function public.get_booking_review(p_booking_id uuid)
returns setof public.reviews
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
begin
  if actor is null then
    return;
  end if;

  return query
  select r.*
  from public.reviews r
  where r.booking_id = p_booking_id
    and (
      r.customer_id = actor
      or public.manages_shop(r.shop_id)
      or public.is_admin()
    );
end;
$fn$;

create or replace function public.get_shop_reviews(
  p_shop_id uuid,
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  id uuid,
  booking_id uuid,
  booking_reference text,
  vehicle_name text,
  author_name text,
  rating smallint,
  body text,
  status public.review_status,
  moderation_note text,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 20), 1), 100);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
begin
  if not (public.manages_shop(p_shop_id) or public.is_admin()) then
    raise exception 'You can only read reviews for your own shop.' using errcode = '42501';
  end if;

  return query
  select
    r.id,
    r.booking_id,
    b.booking_reference,
    r.vehicle_name,
    r.author_name,
    r.rating,
    r.body,
    r.status,
    r.moderation_note,
    r.created_at,
    r.updated_at
  from public.reviews r
  join public.bookings b on b.id = r.booking_id
  where r.shop_id = p_shop_id
  order by r.created_at desc
  limit v_limit offset v_offset;
end;
$fn$;

create or replace function public.get_admin_reviews(
  p_limit integer default 100,
  p_offset integer default 0
)
returns table (
  id uuid,
  shop_id uuid,
  shop_name text,
  shop_slug text,
  booking_id uuid,
  booking_reference text,
  author_name text,
  vehicle_name text,
  rating smallint,
  body text,
  status public.review_status,
  moderation_note text,
  moderated_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 100), 1), 200);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
begin
  if not public.is_admin() then
    raise exception 'Only RideLocal admins can read all reviews.' using errcode = '42501';
  end if;

  return query
  select
    r.id,
    r.shop_id,
    s.name,
    s.slug,
    r.booking_id,
    b.booking_reference,
    r.author_name,
    r.vehicle_name,
    r.rating,
    r.body,
    r.status,
    r.moderation_note,
    r.moderated_at,
    r.created_at,
    r.updated_at
  from public.reviews r
  join public.shops s on s.id = r.shop_id
  join public.bookings b on b.id = r.booking_id
  order by r.created_at desc
  limit v_limit offset v_offset;
end;
$fn$;

create or replace function public.get_review_reports(
  p_limit integer default 100,
  p_offset integer default 0
)
returns table (
  report_id uuid,
  reason text,
  details text,
  report_status public.review_report_status,
  reported_at timestamptz,
  review_id uuid,
  review_author text,
  review_rating smallint,
  review_body text,
  review_status public.review_status,
  shop_id uuid,
  shop_name text,
  review_created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 100), 1), 200);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
begin
  if not public.is_admin() then
    raise exception 'Only RideLocal admins can read review reports.' using errcode = '42501';
  end if;

  return query
  select
    rp.id,
    rp.reason,
    rp.details,
    rp.status,
    rp.created_at,
    r.id,
    r.author_name,
    r.rating,
    r.body,
    r.status,
    r.shop_id,
    s.name,
    r.created_at
  from public.review_reports rp
  join public.reviews r on r.id = rp.review_id
  join public.shops s on s.id = r.shop_id
  where rp.status = 'open'
  order by rp.created_at asc
  limit v_limit offset v_offset;
end;
$fn$;

create or replace function public.get_review_moderation_history(
  p_limit integer default 50,
  p_offset integer default 0
)
returns table (
  event_id uuid,
  review_id uuid,
  shop_name text,
  author_name text,
  action text,
  note text,
  admin_name text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $fn$
declare
  v_limit integer := least(greatest(coalesce(p_limit, 50), 1), 200);
  v_offset integer := greatest(coalesce(p_offset, 0), 0);
begin
  if not public.is_admin() then
    raise exception 'Only RideLocal admins can read moderation history.' using errcode = '42501';
  end if;

  return query
  select
    e.id,
    e.review_id,
    s.name,
    r.author_name,
    e.action,
    e.note,
    p.full_name,
    e.created_at
  from public.review_moderation_events e
  join public.reviews r on r.id = e.review_id
  join public.shops s on s.id = r.shop_id
  left join public.profiles p on p.id = e.admin_id
  order by e.created_at desc
  limit v_limit offset v_offset;
end;
$fn$;

revoke all on function public.get_booking_review(uuid) from public;
revoke all on function public.get_shop_reviews(uuid, integer, integer) from public;
revoke all on function public.get_admin_reviews(integer, integer) from public;
revoke all on function public.get_review_reports(integer, integer) from public;
revoke all on function public.get_review_moderation_history(integer, integer) from public;

grant execute on function public.get_booking_review(uuid) to authenticated;
grant execute on function public.get_shop_reviews(uuid, integer, integer) to authenticated;
grant execute on function public.get_admin_reviews(integer, integer) to authenticated;
grant execute on function public.get_review_reports(integer, integer) to authenticated;
grant execute on function public.get_review_moderation_history(integer, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 9. Review write functions
--    Eligibility is checked against the booking itself: the caller must own it
--    and it must be completed. The client never supplies customer, shop or
--    vehicle ids.
-- ---------------------------------------------------------------------------

create or replace function public.submit_booking_review(
  p_booking_id uuid,
  p_rating integer,
  p_body text default null
)
returns public.reviews
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  booking_row public.bookings;
  review_row public.reviews;
  v_body text := nullif(btrim(coalesce(p_body, '')), '');
begin
  if actor is null then
    raise exception 'Sign in to review this rental.' using errcode = '42501';
  end if;

  select * into booking_row
  from public.bookings b
  where b.id = p_booking_id;

  if booking_row.id is null then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;

  if booking_row.customer_id <> actor then
    raise exception 'You can only review your own rentals.' using errcode = '42501';
  end if;

  if booking_row.booking_status <> 'completed' then
    raise exception 'Only completed rentals can be reviewed.' using errcode = '22023';
  end if;

  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'Choose a rating between 1 and 5 stars.' using errcode = '22023';
  end if;

  if v_body is not null and char_length(v_body) < 10 then
    raise exception 'Review text must be at least 10 characters.' using errcode = '22023';
  end if;

  if v_body is not null and char_length(v_body) > 1500 then
    raise exception 'Review text must be 1500 characters or fewer.' using errcode = '22023';
  end if;

  begin
    insert into public.reviews (
      booking_id,
      customer_id,
      shop_id,
      vehicle_id,
      vehicle_name,
      author_name,
      rating,
      body
    )
    values (
      booking_row.id,
      booking_row.customer_id,
      booking_row.shop_id,
      booking_row.vehicle_id,
      booking_row.vehicle_name,
      public.review_author_display(booking_row.customer_name),
      p_rating,
      v_body
    )
    returning * into review_row;
  exception
    when unique_violation then
      raise exception 'This booking already has a review.' using errcode = '23505';
  end;

  return review_row;
end;
$fn$;

create or replace function public.update_my_review(
  p_review_id uuid,
  p_rating integer,
  p_body text default null
)
returns public.reviews
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  review_row public.reviews;
  v_body text := nullif(btrim(coalesce(p_body, '')), '');
begin
  if actor is null then
    raise exception 'Sign in to edit your review.' using errcode = '42501';
  end if;

  select * into review_row
  from public.reviews r
  where r.id = p_review_id
  for update;

  if review_row.id is null then
    raise exception 'Review not found.' using errcode = 'P0002';
  end if;

  if review_row.customer_id <> actor then
    raise exception 'You can only edit your own review.' using errcode = '42501';
  end if;

  if review_row.status <> 'published' then
    raise exception 'A hidden review cannot be edited. Contact RideLocal support if you think this was a mistake.' using errcode = '42501';
  end if;

  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'Choose a rating between 1 and 5 stars.' using errcode = '22023';
  end if;

  if v_body is not null and char_length(v_body) < 10 then
    raise exception 'Review text must be at least 10 characters.' using errcode = '22023';
  end if;

  if v_body is not null and char_length(v_body) > 1500 then
    raise exception 'Review text must be 1500 characters or fewer.' using errcode = '22023';
  end if;

  update public.reviews
  set rating = p_rating,
      body = v_body
  where id = p_review_id
  returning * into review_row;

  return review_row;
end;
$fn$;

-- ---------------------------------------------------------------------------
-- 10. Reporting and moderation
-- ---------------------------------------------------------------------------

create or replace function public.report_review(
  p_review_id uuid,
  p_reason text,
  p_details text default null
)
returns public.review_reports
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  review_row public.reviews;
  report_row public.review_reports;
  v_reason text := lower(btrim(coalesce(p_reason, '')));
  v_details text := nullif(btrim(coalesce(p_details, '')), '');
begin
  if actor is null then
    raise exception 'Sign in to report a review.' using errcode = '42501';
  end if;

  if v_reason not in ('spam', 'abuse', 'misleading', 'privacy', 'other') then
    raise exception 'Choose a valid report reason.' using errcode = '22023';
  end if;

  if v_details is not null and char_length(v_details) > 500 then
    raise exception 'Report details must be 500 characters or fewer.' using errcode = '22023';
  end if;

  select * into review_row
  from public.reviews r
  where r.id = p_review_id;

  if review_row.id is null or review_row.status <> 'published' then
    raise exception 'This review is not available to report.' using errcode = 'P0002';
  end if;

  if review_row.customer_id = actor then
    raise exception 'You cannot report your own review.' using errcode = '22023';
  end if;

  begin
    insert into public.review_reports (
      review_id,
      reporter_id,
      reason,
      details
    )
    values (
      review_row.id,
      actor,
      v_reason,
      v_details
    )
    returning * into report_row;
  exception
    when unique_violation then
      raise exception 'You have already reported this review.' using errcode = '23505';
  end;

  return report_row;
end;
$fn$;

create or replace function public.moderate_review(
  p_review_id uuid,
  p_action text,
  p_note text default null
)
returns public.reviews
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  review_row public.reviews;
  v_action text := lower(btrim(coalesce(p_action, '')));
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_status public.review_status;
begin
  if not public.is_admin() then
    raise exception 'Only RideLocal admins can moderate reviews.' using errcode = '42501';
  end if;

  if v_action not in ('hide', 'restore') then
    raise exception 'Choose a valid moderation action.' using errcode = '22023';
  end if;

  if v_action = 'hide' and (v_note is null or char_length(v_note) < 3) then
    raise exception 'Add a short reason before hiding a review.' using errcode = '22023';
  end if;

  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'Moderation notes must be 500 characters or fewer.' using errcode = '22023';
  end if;

  select * into review_row
  from public.reviews r
  where r.id = p_review_id
  for update;

  if review_row.id is null then
    raise exception 'Review not found.' using errcode = 'P0002';
  end if;

  v_status := case v_action
    when 'hide' then 'hidden'::public.review_status
    else 'published'::public.review_status
  end;

  if review_row.status = v_status then
    return review_row;
  end if;

  update public.reviews
  set status = v_status,
      moderation_note = v_note,
      moderated_by = actor,
      moderated_at = now()
  where id = p_review_id
  returning * into review_row;

  insert into public.review_moderation_events (review_id, admin_id, action, note)
  values (
    p_review_id,
    actor,
    case v_action when 'hide' then 'hidden' else 'restored' end,
    v_note
  );

  if v_action = 'hide' then
    update public.review_reports
    set status = 'resolved',
        resolved_by = actor,
        resolved_at = now()
    where review_id = p_review_id
      and status = 'open';
  else
    update public.review_reports
    set status = 'dismissed',
        resolved_by = actor,
        resolved_at = now()
    where review_id = p_review_id
      and status = 'open';
  end if;

  return review_row;
end;
$fn$;

create or replace function public.resolve_review_report(
  p_report_id uuid,
  p_status text,
  p_note text default null
)
returns public.review_reports
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  report_row public.review_reports;
  v_status text := lower(btrim(coalesce(p_status, '')));
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.is_admin() then
    raise exception 'Only RideLocal admins can resolve review reports.' using errcode = '42501';
  end if;

  if v_status not in ('resolved', 'dismissed') then
    raise exception 'Choose resolved or dismissed.' using errcode = '22023';
  end if;

  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'Report notes must be 500 characters or fewer.' using errcode = '22023';
  end if;

  select * into report_row
  from public.review_reports rp
  where rp.id = p_report_id
  for update;

  if report_row.id is null then
    raise exception 'Report not found.' using errcode = 'P0002';
  end if;

  update public.review_reports
  set status = v_status::public.review_report_status,
      resolved_by = actor,
      resolved_at = now()
  where id = p_report_id
  returning * into report_row;

  perform public.create_notification(
    report_row.reporter_id,
    'review_moderation',
    'Your report was reviewed',
    case
      when v_status = 'resolved'
        then 'RideLocal acted on the review you reported. Thanks for helping keep the marketplace trustworthy.'
      else 'RideLocal reviewed the content you reported and left it visible.'
    end,
    'review',
    report_row.review_id,
    '/shops',
    'review-report:' || report_row.id::text || ':closed',
    jsonb_build_object('report_id', report_row.id, 'result', v_status)
  );

  return report_row;
end;
$fn$;

revoke all on function public.submit_booking_review(uuid, integer, text) from public;
revoke all on function public.update_my_review(uuid, integer, text) from public;
revoke all on function public.report_review(uuid, text, text) from public;
revoke all on function public.moderate_review(uuid, text, text) from public;
revoke all on function public.resolve_review_report(uuid, text, text) from public;

grant execute on function public.submit_booking_review(uuid, integer, text) to authenticated;
grant execute on function public.update_my_review(uuid, integer, text) to authenticated;
grant execute on function public.report_review(uuid, text, text) to authenticated;
grant execute on function public.moderate_review(uuid, text, text) to authenticated;
grant execute on function public.resolve_review_report(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 11. Notifications
--    Shop teams hear about new reviews, admins hear about reports and the
--    review author hears about moderation decisions. Dedupe keys keep trigger
--    retries from duplicating rows.
-- ---------------------------------------------------------------------------

create or replace function public.handle_review_notifications()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  team record;
  v_shop_name text;
  v_title text;
  v_body text;
begin
  if tg_op = 'INSERT' then
    select s.name into v_shop_name
    from public.shops s
    where s.id = new.shop_id;

    for team in
      select distinct t.user_id
      from (
        select s.owner_id as user_id
        from public.shops s
        where s.id = new.shop_id
        union
        select m.user_id
        from public.shop_members m
        where m.shop_id = new.shop_id
      ) t
    loop
      if team.user_id is distinct from new.customer_id
        and public.notification_in_app_enabled(team.user_id, 'shop') then
        perform public.create_notification(
          team.user_id,
          'review_submitted',
          coalesce(v_shop_name, 'Your shop') || ' received a ' || new.rating || '-star review',
          'A customer reviewed their completed rental. Open your reviews to read the feedback.',
          'review',
          new.id,
          '/shop/reviews',
          'review:' || new.id::text || ':submitted',
          jsonb_build_object('rating', new.rating, 'shop_id', new.shop_id)
        );
      end if;
    end loop;

    return new;
  end if;

  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    if new.status = 'hidden' then
      v_title := 'Your review was hidden';
      v_body := 'RideLocal hid your review after a moderation check.' ||
        case
          when nullif(btrim(coalesce(new.moderation_note, '')), '') is not null
            then ' Reason: ' || new.moderation_note
          else ''
        end;
    else
      v_title := 'Your review is visible again';
      v_body := 'RideLocal restored your review. It counts towards the shop rating again.';
    end if;

    perform public.create_notification(
      new.customer_id,
      'review_moderation',
      v_title,
      v_body,
      'review',
      new.id,
      '/dashboard/bookings/' || new.booking_id::text,
      'review:' || new.id::text || ':moderation:' || new.status::text || ':' ||
        floor(extract(epoch from now()))::text,
      jsonb_build_object('rating', new.rating, 'status', new.status)
    );
  end if;

  return new;
end;
$fn$;

revoke all on function public.handle_review_notifications() from public;

drop trigger if exists reviews_notify_events on public.reviews;
create trigger reviews_notify_events
  after insert or update of status on public.reviews
  for each row execute function public.handle_review_notifications();

create or replace function public.handle_review_report_notifications()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  review_row public.reviews;
  v_shop_name text;
  admin_row record;
begin
  select * into review_row
  from public.reviews r
  where r.id = new.review_id;

  if review_row.id is null then
    return new;
  end if;

  select s.name into v_shop_name
  from public.shops s
  where s.id = review_row.shop_id;

  -- Reports are a moderation queue, not marketing: deliver them regardless of
  -- the admin's notification preferences.
  for admin_row in
    select p.id
    from public.profiles p
    where p.role = 'admin'
  loop
    perform public.create_notification(
      admin_row.id,
      'review_reported',
      'Review reported',
      'A ' || review_row.rating || '-star review for ' || coalesce(v_shop_name, 'a shop') ||
        ' was reported as ' || new.reason || '.',
      'review',
      review_row.id,
      '/admin/reviews?tab=reports',
      'review-report:' || new.id::text,
      jsonb_build_object(
        'report_id', new.id,
        'reason', new.reason,
        'shop_id', review_row.shop_id
      )
    );
  end loop;

  return new;
end;
$fn$;

revoke all on function public.handle_review_report_notifications() from public;

drop trigger if exists review_reports_notify_admins on public.review_reports;
create trigger review_reports_notify_admins
  after insert on public.review_reports
  for each row execute function public.handle_review_report_notifications();

-- ---------------------------------------------------------------------------
-- 12. Row Level Security
--     The table itself is not granted to the API roles: reads go through the
--     published-only view and scoped functions above. These policies are the
--     defence-in-depth contract if a grant is ever added back.
-- ---------------------------------------------------------------------------

alter table public.reviews enable row level security;
alter table public.review_reports enable row level security;
alter table public.review_moderation_events enable row level security;

drop policy if exists "reviews_select_visible" on public.reviews;
create policy "reviews_select_visible"
  on public.reviews for select
  to authenticated
  using (
    status = 'published'
    or customer_id = auth.uid()
    or public.manages_shop(shop_id)
    or public.is_admin()
  );

drop policy if exists "review_reports_select_own_or_admin" on public.review_reports;
create policy "review_reports_select_own_or_admin"
  on public.review_reports for select
  to authenticated
  using (reporter_id = auth.uid() or public.is_admin());

drop policy if exists "review_moderation_events_select_admin" on public.review_moderation_events;
create policy "review_moderation_events_select_admin"
  on public.review_moderation_events for select
  to authenticated
  using (public.is_admin());

-- ---------------------------------------------------------------------------
-- 13. Grants
--     Reviews: no direct table access for API roles.
--     Reports and moderation history: read-only, filtered by RLS and the
--     functions above. All writes go through security-definer functions.
-- ---------------------------------------------------------------------------

revoke all on public.reviews from anon, authenticated;

revoke all on public.review_reports from anon;
revoke insert, update, delete on public.review_reports from authenticated;
grant select on public.review_reports to authenticated;

revoke all on public.review_moderation_events from anon;
revoke insert, update, delete on public.review_moderation_events from authenticated;
grant select on public.review_moderation_events to authenticated;

commit;
-- Phase 11 · Audit fixes
-- Apply after 20251126200000_phase10_reviews.sql.
--
-- 1. Overlap protection now includes completed rentals whose window has not
--    ended yet, so completing a rental early cannot open the same dates for a
--    second confirmed booking.
-- 2. A pending request whose pickup date already passed can no longer be
--    confirmed (stale-request guard).
-- 3. Shop team members cannot review their own shop, which closes a rating
--    manipulation path.
--
-- No table is dropped, no row is deleted and no production data is rewritten.

begin;

-- ---------------------------------------------------------------------------
-- 1. Availability lookup
-- ---------------------------------------------------------------------------

create index if not exists bookings_active_window_idx
  on public.bookings (vehicle_id, pickup_date, return_date)
  where booking_status in ('confirmed', 'completed');

create or replace function public.booking_window_overlaps(
  p_vehicle_id uuid,
  p_pickup_date date,
  p_pickup_time time,
  p_return_date date,
  p_return_time time,
  p_exclude_booking uuid default null
)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $fn$
  select exists (
    select 1
    from public.bookings b
    where b.vehicle_id = p_vehicle_id
      -- Completed bookings with a future return window still occupy the vehicle.
      and b.booking_status in ('confirmed', 'completed')
      and (p_exclude_booking is null or b.id <> p_exclude_booking)
      and (b.pickup_date + b.pickup_time)
          < (p_return_date + coalesce(p_return_time, time '23:59'))
      and (b.return_date + coalesce(b.return_time, time '23:59'))
          > (p_pickup_date + p_pickup_time)
  );
$fn$;

revoke all on function public.booking_window_overlaps(uuid, date, time, date, time, uuid) from public;

-- ---------------------------------------------------------------------------
-- 2. Confirm a booking request
-- ---------------------------------------------------------------------------

create or replace function public.confirm_booking(
  p_booking_id uuid,
  p_note text default null
)
returns public.bookings
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  local_today date := (now() at time zone 'Asia/Dhaka')::date;
  booking_row public.bookings;
  vehicle_row public.vehicles;
  shop_row public.shops;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
begin
  if actor is null then
    raise exception 'Sign in to manage this booking.' using errcode = '42501';
  end if;

  select * into booking_row
  from public.bookings b
  where b.id = p_booking_id
  for update;

  if booking_row.id is null then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;

  if not public.manages_shop(booking_row.shop_id) then
    raise exception 'You can only manage bookings for your own shop.' using errcode = '42501';
  end if;

  if booking_row.booking_status <> 'pending' then
    raise exception 'Only pending requests can be confirmed.' using errcode = '22023';
  end if;

  if booking_row.pickup_date < local_today then
    raise exception 'This request has expired because its pickup date has passed.' using errcode = '22023';
  end if;

  if v_note is not null and char_length(v_note) > 1000 then
    raise exception 'Response notes must be 1000 characters or fewer.' using errcode = '22023';
  end if;

  select * into vehicle_row
  from public.vehicles v
  where v.id = booking_row.vehicle_id;

  if vehicle_row.id is null or vehicle_row.status <> 'published' then
    raise exception 'This vehicle is no longer published, so the request cannot be confirmed.' using errcode = '22023';
  end if;

  select * into shop_row
  from public.shops s
  where s.id = booking_row.shop_id;

  if shop_row.id is null or shop_row.verification_status <> 'approved' then
    raise exception 'Only approved shops can confirm bookings.' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('ridelocal.vehicle-booking.' || booking_row.vehicle_id::text, 0)
  );

  if public.booking_window_overlaps(
    booking_row.vehicle_id,
    booking_row.pickup_date,
    booking_row.pickup_time,
    booking_row.return_date,
    booking_row.return_time,
    booking_row.id
  ) then
    raise exception 'This vehicle already has a confirmed or completed booking that overlaps these dates.'
      using errcode = '23P01';
  end if;

  perform set_config('ridelocal.booking_workflow', 'on', true);

  update public.bookings
  set
    booking_status = 'confirmed',
    shop_response_note = v_note,
    rejection_reason = null
  where id = p_booking_id
  returning * into booking_row;

  return booking_row;
end;
$fn$;

revoke all on function public.confirm_booking(uuid, text) from public;
grant execute on function public.confirm_booking(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Submit a review
-- ---------------------------------------------------------------------------

create or replace function public.submit_booking_review(
  p_booking_id uuid,
  p_rating integer,
  p_body text default null
)
returns public.reviews
language plpgsql
security definer
set search_path = public, pg_temp
as $fn$
declare
  actor uuid := auth.uid();
  booking_row public.bookings;
  review_row public.reviews;
  v_body text := nullif(btrim(coalesce(p_body, '')), '');
begin
  if actor is null then
    raise exception 'Sign in to review this rental.' using errcode = '42501';
  end if;

  select * into booking_row
  from public.bookings b
  where b.id = p_booking_id;

  if booking_row.id is null then
    raise exception 'Booking not found.' using errcode = 'P0002';
  end if;

  if booking_row.customer_id <> actor then
    raise exception 'You can only review your own rentals.' using errcode = '42501';
  end if;

  if public.manages_shop(booking_row.shop_id) then
    raise exception 'Shop team members cannot review their own shop.' using errcode = '42501';
  end if;

  if booking_row.booking_status <> 'completed' then
    raise exception 'Only completed rentals can be reviewed.' using errcode = '22023';
  end if;

  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'Choose a rating between 1 and 5 stars.' using errcode = '22023';
  end if;

  if v_body is not null and char_length(v_body) < 10 then
    raise exception 'Review text must be at least 10 characters.' using errcode = '22023';
  end if;

  if v_body is not null and char_length(v_body) > 1500 then
    raise exception 'Review text must be 1500 characters or fewer.' using errcode = '22023';
  end if;

  begin
    insert into public.reviews (
      booking_id,
      customer_id,
      shop_id,
      vehicle_id,
      vehicle_name,
      author_name,
      rating,
      body
    )
    values (
      booking_row.id,
      booking_row.customer_id,
      booking_row.shop_id,
      booking_row.vehicle_id,
      booking_row.vehicle_name,
      public.review_author_display(booking_row.customer_name),
      p_rating,
      v_body
    )
    returning * into review_row;
  exception
    when unique_violation then
      raise exception 'This booking already has a review.' using errcode = '23505';
  end;

  return review_row;
end;
$fn$;

revoke all on function public.submit_booking_review(uuid, integer, text) from public;
grant execute on function public.submit_booking_review(uuid, integer, text) to authenticated;

commit;
