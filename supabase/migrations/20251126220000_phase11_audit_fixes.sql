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
