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
