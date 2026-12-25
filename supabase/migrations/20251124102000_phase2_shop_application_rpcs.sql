-- Phase 2 · Step 3
-- Atomic shop application + admin verification RPCs.
-- Apply after 20251124101000_phase2_shops_and_members.sql.

begin;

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
