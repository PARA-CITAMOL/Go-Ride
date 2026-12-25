-- Phase 2 · Step 2
-- Rental shops and shop team members, with verification guard rails and RLS.
-- Apply after 20251124100000_phase2_profiles_and_roles.sql.

begin;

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

commit;
