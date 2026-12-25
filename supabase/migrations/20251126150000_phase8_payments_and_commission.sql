-- Phase 8 · Step 1
-- Shop-controlled advance payments, booking financial snapshots, commission,
-- payments / refunds / payouts foundations.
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
