# RideLocal backend (Supabase)

RideLocal's backend runs on Supabase: email authentication, role-based access, shop
applications and verification, vehicle listings, bookings, finance records, reviews and
notifications. Only the **publishable (anon)** key ever reaches the browser. RLS is the
security boundary — route guards are UX only.

## 1. Create the project

1. Create a project at [supabase.com](https://supabase.com).
2. Copy your **Project URL** and **Publishable key** from *Project Settings → Data API*
   and *Project Settings → API Keys*.
3. Create `.env` in the project root from `.env.example`:

   ```bash
   cp .env.example .env
   ```

   ```dotenv
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   # Older projects may use the legacy anon key instead:
   # VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
   ```

4. Restart `npm run dev` (Vite only reads env files at startup).

Never put the service role key, secret key or database password in this project.
The client refuses keys that look like secrets (`sb_secret_...` or a JWT with the
`service_role` claim) and shows a setup notice instead.

## 2. Apply migrations

Run these **in order** in the Supabase SQL editor, or with the Supabase CLI.

| Order | File | What it creates |
| --- | --- | --- |
| 1 | `migrations/20251124100000_phase2_profiles_and_roles.sql` | `profiles`, role enum, new-user trigger, role-escalation guard, RLS |
| 2 | `migrations/20251124101000_phase2_shops_and_members.sql` | `shops`, `shop_members`, verification enums, helpers, triggers, RLS |
| 3 | `migrations/20251124102000_phase2_shop_application_rpcs.sql` | `create_shop_application`, `review_shop_application` RPCs |

SQL editor: open each file, paste the whole contents, run once.

CLI:

```bash
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push
```

The migrations use `create … if not exists`, `create or replace` and
`drop policy if exists`, so re-running one on a partially applied database is safe.

## 3. Configure authentication

In *Authentication → Providers*:

- Enable **Email**.
- Keep **Confirm email** on for a production-like flow. With it on, partner
  applications are stored in the signup metadata and submitted automatically the
  first time the confirmed user signs in.
- Set **Site URL** to your app origin (`http://localhost:5173` locally).
- Add redirect URLs:
  - `http://localhost:5173/login`
  - `http://localhost:5173/reset-password`
  - the same paths on your production domain

Password recovery emails use the default template; the app handles the returned
session on `/reset-password`.

## 4. Create the first admin

Admin accounts are never created from the UI. Register normally, then promote the
account in the SQL editor (trusted server context):

```sql
update public.profiles
set role = 'admin'
where email = 'you@example.com';
```

The profile write trigger allows this from the SQL editor and from other admins,
but rejects role changes from ordinary signed-in users.

## 5. Verify the policies

Expected results after applying the migrations:

```sql
-- All three tables have RLS enabled.
select relname, relrowsecurity
from pg_class
where relname in ('profiles', 'shops', 'shop_members');

-- The application RPC must only be executable by signed-in users.
select proname, proacl
from pg_proc
where proname in ('create_shop_application', 'review_shop_application');
```

Manual checks with two accounts (e.g. in the app or the REST API):

- A customer cannot read another customer's row in `profiles`.
- A customer cannot change their own `role`.
- A shop owner cannot set `verification_status = 'approved'` on their own shop.
- A pending shop is not visible through the public `shops` query.
- A shop member sees only `shop_members` rows for shops they belong to.
- Calling `review_shop_application` as a non-admin fails.

## Data model

```
auth.users 1──1 profiles
profiles 1──* shops.owner_id
shops 1──* shop_members.shop_id
profiles 1──* shop_members.user_id

profiles.role               customer | shop_owner | admin   (default customer)
shops.verification_status   pending | approved | rejected | suspended (default pending)
shop_members.member_role    owner | manager | staff          (default staff)
```

Approving a shop promotes its owner from `customer` to `shop_owner`. Suspending or
rejecting it keeps the account but blocks the shop workspace; the guard sends the
owner to `/shop/status` for guidance.
