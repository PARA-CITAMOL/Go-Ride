-- Phase 4 · Step 1
-- Vehicle inventory, listing workflow, public catalog and vehicle media.
-- Apply after 20251124110000_phase3_shop_profiles_and_storage.sql.

begin;

-- ---------------------------------------------------------------------------
-- 1. Enums
-- ---------------------------------------------------------------------------

do $$
begin
  create type public.vehicle_category as enum ('scooter', 'motorcycle', 'premium_motorcycle');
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
