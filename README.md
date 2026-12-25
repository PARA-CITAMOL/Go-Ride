# RideLocal

A multi-vendor marketplace connecting travelers with local bike and scooter rental shops.
RideLocal does not own rental vehicles — local shops list them, travelers compare and request
bookings, and shops confirm availability and pricing directly.

## What's included

- Public catalog of published vehicles and approved shops, with search and category filters
- Shop partner applications reviewed by platform admins before the shop workspace unlocks
- Vehicle listing management for approved shops, with admin moderation before publishing
- Booking requests with policy snapshots (advance, remaining balance, commission) and
  overlap checks when a shop confirms availability
- Reviews from customers with a completed rental, with reporting and admin moderation
- In-app notifications, profile and account settings for every role
- Payments are arranged directly between customer and shop — RideLocal does not collect
  payments online yet, and email delivery is coming soon

## Stack

- React 19 + TypeScript 7 + Vite 8
- Tailwind CSS v4 (CSS-first `@theme` tokens in `src/index.css`)
- shadcn/ui-style primitives written in `src/components/ui` (cva + clsx + tailwind-merge)
- React Router v7 (lazy routes, role guards), TanStack Query, React Hook Form + Zod
- Supabase Auth + Postgres with Row Level Security (`supabase/migrations`)
- Lucide icons, Plus Jakarta Sans + Instrument Serif

## Run

```bash
npm install
cp .env.example .env   # add your Supabase URL + publishable key
npm run dev            # http://localhost:5173
npm run build          # tsc -b && vite build
npm run preview        # preview the production build
npm run lint           # oxlint
npm test               # unit tests for pricing, summary and review helpers
```

Backend setup (project creation, migrations, email settings, first admin) is documented in
[`supabase/README.md`](supabase/README.md). Without credentials the app still renders, and
auth screens show a setup notice instead of pretending to work.

## Routes

| Area | Paths |
| --- | --- |
| Public | `/`, `/vehicles`, `/vehicles/:id`, `/shops`, `/shops/:slug`, `/about`, `/contact`, `/how-it-works` |
| Auth | `/login`, `/register`, `/register/customer`, `/register/partner`, `/forgot-password`, `/reset-password` |
| Partner application | `/shop/application` |
| Rider workspace | `/dashboard`, `/dashboard/bookings`, `/dashboard/bookings/:id`, `/dashboard/notifications`, `/dashboard/profile`, `/dashboard/settings` |
| Shop workspace | `/shop/dashboard`, `/shop/vehicles`, `/shop/vehicles/new`, `/shop/vehicles/:id/edit`, `/shop/bookings`, `/shop/bookings/:id`, `/shop/finance`, `/shop/reviews`, `/shop/profile`, `/shop/notifications` |
| Admin | `/admin`, `/admin/shops`, `/admin/shops/:shopId`, `/admin/vehicles`, `/admin/bookings`, `/admin/finance`, `/admin/reviews`, `/admin/users`, `/admin/users/:userId`, `/admin/settings`, `/admin/notifications` |

Customers land in `/dashboard`, approved shop owners in `/shop/dashboard`, admins in
`/admin`, and pending applicants on `/shop/application`. Guards handle routing; RLS enforces it.

## Structure

```
src/
  app/{providers,router}      App providers, route table, auth guards
  assets/images               Local optimized imagery (JPG + small variants)
  components/{ui,common,layout}
  features/{admin,auth,bookings,finance,home,notifications,reviews,vehicles}
    <feature>/{components,context,hooks,lib,schemas,services}
  lib                         Constants, utils, Supabase client/config
  pages/{public,customer,shop,admin,shared}
  types, utils
supabase/
  migrations                  Versioned SQL (profiles, shops, vehicles, bookings, finance, reviews, RLS)
  README.md                   Backend setup and security checks
tests/
  phase11.test.ts             Unit tests for booking math, money, summaries and ratings
```

## Imagery

Photography in `src/assets/images` is served locally and includes small variants for
responsive loading. Replace with licensed marketplace photography before launch.
