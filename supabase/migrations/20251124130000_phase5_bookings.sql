-- Phase 5 · Step 1
-- Booking requests, rental status workflow, conflict guards and in-app notifications.
-- Apply after 20251124120000_phase4_vehicle_inventory.sql.

begin;

-- ---------------------------------------------------------------------------
-- 1. Enums
-- ---------------------------------------------------------------------------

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

-- ---------------------------------------------------------------------------
-- 2. Booking reference generator
--    Human readable, unique and not derived from sequential row ids.
-- ---------------------------------------------------------------------------

create or replace function public.generate_booking_reference()
returns text
language sql
volatile
as $fn$
  select 'RL-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
$fn$;

revoke all on function public.generate_booking_reference() from public;
grant execute on function public.generate_booking_reference() to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Bookings table
--    Vehicle, shop and customer details are snapshotted at request time so
--    booking history survives listing edits, unpublishing or deletion.
-- ---------------------------------------------------------------------------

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

-- ---------------------------------------------------------------------------
-- 4. Overlap helper
--    A confirmed rental occupies [pickup date+time, return date+time).
--    Missing return times are treated as end of the return day (local Dhaka).
-- ---------------------------------------------------------------------------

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

-- ---------------------------------------------------------------------------
-- 5. Write guard rails
--    Bookings are created and moved through the workflow RPCs below only.
--    Identity, pricing and reference fields are immutable forever, and status
--    transitions must follow the approved state machine.
-- ---------------------------------------------------------------------------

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

-- ---------------------------------------------------------------------------
-- 6. Notifications table
-- ---------------------------------------------------------------------------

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

-- ---------------------------------------------------------------------------
-- 7. Customer RPC: create a rental request and notify the shop team.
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

-- ---------------------------------------------------------------------------
-- 8. Customer RPC: cancel an eligible request.
-- ---------------------------------------------------------------------------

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

-- ---------------------------------------------------------------------------
-- 9. Shop RPCs: confirm, reject and complete requests.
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

  -- Serialise confirmations per vehicle so two overlapping requests cannot be
  -- confirmed at the same moment.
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

-- ---------------------------------------------------------------------------
-- 10. Row Level Security
--     Reads only: customers see their own requests, shop teams see requests
--     for their shops, admins see everything. Writes go through the RPCs.
-- ---------------------------------------------------------------------------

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
