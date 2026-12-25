-- Phase 3 · Step 1
-- Public shop profiles, shop media, review metadata and storage policies.
-- Apply after 20251124102000_phase2_shop_application_rpcs.sql.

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
