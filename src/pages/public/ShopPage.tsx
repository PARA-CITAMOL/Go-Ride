import { useQuery } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarDays,
  Mail,
  MapPin,
  Motorbike,
  Phone,
  Store,
} from 'lucide-react'
import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { EmptyStateCard } from '@/components/common/EmptyStateCard'
import { InfoNote } from '@/components/common/InfoNote'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import { fetchPublicShopBySlug } from '@/features/auth/services/shopService'
import { ShopReviewsSection } from '@/features/reviews/components/ShopReviewsSection'
import { VehicleCard } from '@/features/vehicles/components/VehicleCard'
import { fetchPublicVehiclesForShop } from '@/features/vehicles/services/vehicleService'
import { cn } from '@/lib/utils'

function formatMonth(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(date)
}

function ProfileSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
      <Skeleton className="h-44 w-full rounded-none sm:h-60" />
      <div className="px-6 pb-8 sm:px-8">
        <Skeleton className="-mt-10 size-20 rounded-2xl sm:size-24" />
        <Skeleton className="mt-5 h-8 w-64 max-w-full" />
        <Skeleton className="mt-3 h-4 w-80 max-w-full" />
        <Skeleton className="mt-2 h-4 w-72 max-w-full" />
      </div>
    </div>
  )
}

export default function ShopPage() {
  const { slug } = useParams<{ slug: string }>()

  const shopQuery = useQuery({
    queryKey: ['public-shop', slug],
    queryFn: () => fetchPublicShopBySlug(slug ?? ''),
    enabled: Boolean(slug),
  })

  const shop = shopQuery.data ?? null

  const vehiclesQuery = useQuery({
    queryKey: ['public-shop-vehicles', shop?.id],
    queryFn: () => fetchPublicVehiclesForShop(shop?.id ?? ''),
    enabled: Boolean(shop?.id),
  })

  const shopVehicles = useMemo(() => vehiclesQuery.data ?? [], [vehiclesQuery.data])

  return (
    <div className="shell py-8 sm:py-12">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs">
        <Link to="/" className="text-muted-foreground transition-colors hover:text-foreground">
          Home
        </Link>
        <span className="text-border" aria-hidden="true">
          /
        </span>
        <Link to="/shops" className="text-muted-foreground transition-colors hover:text-foreground">
          Shops
        </Link>
        <span className="text-border" aria-hidden="true">
          /
        </span>
        <span className="font-medium text-foreground">{shop?.name ?? 'Shop profile'}</span>
      </nav>

      <div className="mt-6">
        {shopQuery.isLoading && <ProfileSkeleton />}

        {shopQuery.isError && (
          <div>
            <FormAlert tone="error" title="Could not load this shop">
              {getAuthErrorMessage(shopQuery.error)}
            </FormAlert>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button variant="outline" onClick={() => void shopQuery.refetch()}>
                Try again
              </Button>
              <Link to="/shops" className={buttonVariants({ variant: 'ghost' })}>
                Back to shops
              </Link>
            </div>
          </div>
        )}

        {!shopQuery.isLoading && !shopQuery.isError && !shop && (
          <EmptyStateCard
            icon={Store}
            title="Shop not available"
            description="This shop is not listed publicly. It may still be under review, suspended, or the link may be incorrect."
          >
            <Link to="/shops" className={buttonVariants()}>
              Browse rental shops
            </Link>
            <Link to="/" className={buttonVariants({ variant: 'outline' })}>
              Back home
            </Link>
          </EmptyStateCard>
        )}

        {shop && (
          <>
            <article className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
              <div className="relative h-44 overflow-hidden bg-sand sm:h-60">
                {shop.coverImageUrl ? (
                  <img
                    src={shop.coverImageUrl}
                    alt={`${shop.name} cover`}
                    className="size-full object-cover"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-[radial-gradient(120%_140%_at_85%_0%,rgba(46,107,255,0.18),transparent_60%),linear-gradient(140deg,#eef2fb,#e1e7f6)]"
                  />
                )}
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-card/70 to-transparent"
                />
                <Badge variant="glass" className="absolute left-5 top-5">
                  <BadgeCheck aria-hidden="true" />
                  Verified RideLocal partner
                </Badge>
              </div>

              <div className="px-6 pb-8 sm:px-8">
                <div className="-mt-10 flex items-end justify-between gap-4">
                  {shop.logoUrl ? (
                    <img
                      src={shop.logoUrl}
                      alt={`${shop.name} logo`}
                      className="size-20 shrink-0 rounded-2xl border-4 border-card object-cover shadow-card sm:size-24"
                    />
                  ) : (
                    <span className="grid size-20 shrink-0 place-items-center rounded-2xl border-4 border-card bg-primary text-white shadow-card sm:size-24">
                      <Store className="size-8" strokeWidth={1.5} aria-hidden="true" />
                    </span>
                  )}
                  <div className="mb-1 hidden flex-wrap gap-2 sm:flex">
                    {shop.phone && (
                      <a href={`tel:${shop.phone}`} className={buttonVariants({ size: 'sm' })}>
                        <Phone aria-hidden="true" />
                        Call shop
                      </a>
                    )}
                    {shop.email && (
                      <a
                        href={`mailto:${shop.email}`}
                        className={buttonVariants({ variant: 'outline', size: 'sm' })}
                      >
                        <Mail aria-hidden="true" />
                        Email shop
                      </a>
                    )}
                  </div>
                </div>

                <h1 className="mt-5 text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">
                  {shop.name}
                </h1>

                <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
                  <MapPin className="size-4 shrink-0" aria-hidden="true" />
                  {[shop.city, shop.region].filter(Boolean).join(', ') ||
                    'Local rental partner'}
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {shop.city && <Badge variant="sand">{shop.city}</Badge>}
                  {shop.region && <Badge variant="outline">{shop.region}</Badge>}
                  <Badge variant="outline">
                    <CalendarDays aria-hidden="true" />
                    Joined{' '}
                    {formatMonth(shop.createdAt) ?? 'RideLocal'}
                  </Badge>
                </div>

                <div className="mt-5 flex flex-wrap gap-2 sm:hidden">
                  {shop.phone && (
                    <a href={`tel:${shop.phone}`} className={buttonVariants({ size: 'sm' })}>
                      <Phone aria-hidden="true" />
                      Call shop
                    </a>
                  )}
                  {shop.email && (
                    <a
                      href={`mailto:${shop.email}`}
                      className={buttonVariants({ variant: 'outline', size: 'sm' })}
                    >
                      <Mail aria-hidden="true" />
                      Email shop
                    </a>
                  )}
                </div>
              </div>
            </article>

            <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
              <div className="space-y-6">
                <Card className="p-6">
                  <h2 className="flex items-center gap-2 text-base font-semibold">
                    <span className="h-4 w-1 rounded-full bg-primary" aria-hidden="true" />
                    About this shop
                  </h2>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {shop.description ||
                      `${shop.name} is a local rental partner on RideLocal. Contact the shop directly for current bikes, scooters and rental details.`}
                  </p>
                </Card>

                <Card className="p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="flex items-center gap-2 text-base font-semibold">
                      <span className="h-4 w-1 rounded-full bg-primary" aria-hidden="true" />
                      Vehicles listed by this shop
                    </h2>
                    {!vehiclesQuery.isLoading && !vehiclesQuery.isError && (
                      <Badge variant="outline">
                        {shopVehicles.length}{' '}
                        {shopVehicles.length === 1 ? 'vehicle' : 'vehicles'}
                      </Badge>
                    )}
                  </div>

                  {vehiclesQuery.isLoading && (
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      {[0, 1].map((item) => (
                        <div
                          key={item}
                          className="overflow-hidden rounded-2xl border border-border bg-card"
                        >
                          <Skeleton className="aspect-[4/3] w-full rounded-none" />
                          <div className="space-y-2 p-4">
                            <Skeleton className="h-4 w-3/4" />
                            <Skeleton className="h-3 w-1/2" />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {vehiclesQuery.isError && (
                    <div className="mt-4">
                      <FormAlert tone="error" title="Could not load this shop's vehicles">
                        {getAuthErrorMessage(vehiclesQuery.error)}
                      </FormAlert>
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-3"
                        onClick={() => void vehiclesQuery.refetch()}
                      >
                        Try again
                      </Button>
                    </div>
                  )}

                  {!vehiclesQuery.isLoading &&
                    !vehiclesQuery.isError &&
                    shopVehicles.length === 0 && (
                      <div className="mt-4 rounded-2xl border border-dashed border-border bg-background p-6 text-center">
                        <span className="mx-auto grid size-11 place-items-center rounded-xl bg-sand text-primary">
                          <Motorbike className="size-5" strokeWidth={1.7} aria-hidden="true" />
                        </span>
                        <p className="mt-3 text-sm font-medium text-foreground">
                          No published vehicles yet
                        </p>
                        <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                          This shop has not published any rides. Call or email them to ask
                          about their current fleet.
                        </p>
                        <Link
                          to="/vehicles"
                          className={cn(
                            buttonVariants({ variant: 'outline', size: 'sm' }),
                            'mt-4',
                          )}
                        >
                          Explore other rides
                          <ArrowRight aria-hidden="true" />
                        </Link>
                      </div>
                    )}

                  {shopVehicles.length > 0 && (
                    <div className="mt-4 grid gap-4 sm:grid-cols-2">
                      {shopVehicles.map((vehicle) => (
                        <VehicleCard key={vehicle.id} vehicle={vehicle} />
                      ))}
                    </div>
                  )}
                </Card>

                <ShopReviewsSection shopId={shop.id} />
              </div>

              <div className="space-y-6">
                <Card className="p-6">
                  <h2 className="flex items-center gap-2 text-base font-semibold">
                    <span className="h-4 w-1 rounded-full bg-primary" aria-hidden="true" />
                    Shop details
                  </h2>
                  <dl className="mt-4 space-y-3 text-sm">
                    {shop.phone && (
                      <div className="flex items-start justify-between gap-4">
                        <dt className="text-muted-foreground">Phone</dt>
                        <dd className="text-right font-medium">
                          <a href={`tel:${shop.phone}`} className="transition-colors hover:text-primary">
                            {shop.phone}
                          </a>
                        </dd>
                      </div>
                    )}
                    {shop.email && (
                      <div className="flex items-start justify-between gap-4">
                        <dt className="text-muted-foreground">Email</dt>
                        <dd className="break-all text-right font-medium">
                          <a href={`mailto:${shop.email}`} className="transition-colors hover:text-primary">
                            {shop.email}
                          </a>
                        </dd>
                      </div>
                    )}
                    {shop.address && (
                      <div className="flex items-start justify-between gap-4">
                        <dt className="text-muted-foreground">Address</dt>
                        <dd className="text-right font-medium">{shop.address}</dd>
                      </div>
                    )}
                    {shop.city && (
                      <div className="flex items-start justify-between gap-4">
                        <dt className="text-muted-foreground">City</dt>
                        <dd className="text-right font-medium">{shop.city}</dd>
                      </div>
                    )}
                    {shop.region && (
                      <div className="flex items-start justify-between gap-4">
                        <dt className="text-muted-foreground">Region</dt>
                        <dd className="text-right font-medium">{shop.region}</dd>
                      </div>
                    )}
                  </dl>
                </Card>

                <Card className="border-border bg-sand/35 p-6 shadow-none">
                  <span className="grid size-11 place-items-center rounded-xl bg-card text-primary shadow-soft">
                    <BadgeCheck className="size-5" strokeWidth={1.7} aria-hidden="true" />
                  </span>
                  <h2 className="mt-4 text-base font-semibold">Approved by RideLocal</h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    This shop was reviewed and approved by the RideLocal team. Verification is
                    managed by platform admins and cannot be changed by shop owners.
                  </p>
                </Card>

                <Link
                  to="/shops"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
                >
                  <ArrowLeft className="size-4" aria-hidden="true" />
                  Back to all shops
                </Link>
              </div>
            </div>

            <InfoNote className="mt-8">
              Vehicles shown here are reviewed before publishing. Sending a request does not
              reserve a ride — the shop confirms availability and pricing, and any payment or
              deposit is arranged directly with the shop. Reviews come only from customers who
              completed a rental.
            </InfoNote>
          </>
        )}
      </div>
    </div>
  )
}
