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
