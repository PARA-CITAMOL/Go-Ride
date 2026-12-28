-- Custom "Other" vehicle category.
-- Incremental migration: run it directly on the current live database
-- (phases 9-11 do not need to be applied first).

begin;

-- ---------------------------------------------------------------------------
-- 1. Allow an "Other" category so shops can name their own ride type.
-- ---------------------------------------------------------------------------

alter type public.vehicle_category add value if not exists 'other';

-- ---------------------------------------------------------------------------
-- 2. Store the shop's custom category name on vehicles.
-- ---------------------------------------------------------------------------

alter table public.vehicles
  add column if not exists custom_category_name text;

alter table public.vehicles
  drop constraint if exists vehicles_custom_category_name_length;
alter table public.vehicles
  add constraint vehicles_custom_category_name_length
  check (custom_category_name is null or char_length(custom_category_name) between 2 and 40);

-- Signed-out visitors need the custom name in the public catalog.
grant select (custom_category_name) on public.vehicles to anon;

-- ---------------------------------------------------------------------------
-- 3. Keep a copy of the custom category name on booking requests.
-- ---------------------------------------------------------------------------

alter table public.bookings
  add column if not exists vehicle_custom_category text;

alter table public.bookings
  drop constraint if exists bookings_vehicle_custom_category_length;
alter table public.bookings
  add constraint bookings_vehicle_custom_category_length
  check (vehicle_custom_category is null or char_length(vehicle_custom_category) between 2 and 40);

-- ---------------------------------------------------------------------------
-- 4. Write guard rails: trim the custom name and require it only for "Other".
--    The enum is compared as text because a value added in this transaction
--    cannot be referenced as an enum literal until commit.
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

-- ---------------------------------------------------------------------------
-- 5. Booking requests snapshot the custom category name as well.
--    Kept in sync with the current live create_booking_request body; the
--    phase 9 notification-trigger version in the repo already carries the
--    same vehicle_custom_category snapshot.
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

revoke all on function public.create_booking_request(uuid, date, date, time, text, text, text, text, time) from public;
grant execute on function public.create_booking_request(uuid, date, date, time, text, text, text, text, time) to authenticated;

commit;
