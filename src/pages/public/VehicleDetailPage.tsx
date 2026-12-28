import { useQuery } from '@tanstack/react-query'
import {
  ArrowLeft,
  BadgeCheck,
  CircleDollarSign,
  Mail,
  MapPin,
  Motorbike,
  Phone,
  ShieldCheck,
  Store,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { EmptyStateCard } from '@/components/common/EmptyStateCard'
import { InfoNote } from '@/components/common/InfoNote'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import { BookingRequestCard } from '@/features/bookings/components/BookingRequestCard'
import { VehiclePhoto } from '@/features/vehicles/components/VehiclePhoto'
import {
  formatPrice,
  formatVehicleCategory,
  vehicleTransmissionLabels,
} from '@/features/vehicles/lib/vehicleLabels'
import { fetchPublicVehicleById } from '@/features/vehicles/services/vehicleService'
import { cn } from '@/lib/utils'

function DetailItem({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-medium text-foreground">{value ?? '—'}</dd>
    </div>
  )
}

function DetailSkeleton() {
  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-stretch lg:gap-10">
      <div className="flex flex-col gap-4">
        <div className="space-y-3">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
        <Skeleton className="aspect-[4/3] w-full rounded-2xl lg:flex-1" />
        <Skeleton className="h-24 w-full rounded-xl" />
      </div>
      <div className="space-y-4">
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-16 w-full rounded-xl" />
        <Skeleton className="h-72 w-full rounded-2xl" />
      </div>
    </div>
  )
}

export default function VehicleDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [activeImage, setActiveImage] = useState<string | null>(null)

  const vehicleQuery = useQuery({
    queryKey: ['public-vehicle', id],
    queryFn: () => fetchPublicVehicleById(id ?? ''),
    enabled: Boolean(id),
  })

  const vehicle = vehicleQuery.data ?? null
  const images = useMemo(() => vehicle?.images ?? [], [vehicle])
  const currentImage =
    activeImage && images.includes(activeImage)
      ? activeImage
      : (vehicle?.primaryImageUrl ?? images[0] ?? null)
  const currentIndex = currentImage ? images.indexOf(currentImage) : -1
  const shop = vehicle?.shop ?? null

  return (
    <div className="shell py-8 sm:py-12">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs">
        <Link to="/" className="text-muted-foreground transition-colors hover:text-foreground">
          Home
        </Link>
        <span className="text-border" aria-hidden="true">
          /
        </span>
        <Link
          to="/vehicles"
          className="text-muted-foreground transition-colors hover:text-foreground"
        >
          Explore rides
        </Link>
        <span className="text-border" aria-hidden="true">
          /
        </span>
        <span className="font-medium text-foreground">{vehicle?.name ?? 'Ride details'}</span>
      </nav>

      {vehicleQuery.isLoading && <DetailSkeleton />}

      {vehicleQuery.isError && (
        <div className="mt-6">
          <FormAlert tone="error" title="Could not load this ride">
            {getAuthErrorMessage(vehicleQuery.error)}
          </FormAlert>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button variant="outline" onClick={() => void vehicleQuery.refetch()}>
              Try again
            </Button>
            <Link to="/vehicles" className={buttonVariants({ variant: 'ghost' })}>
              Back to explore rides
            </Link>
          </div>
        </div>
      )}

      {!vehicleQuery.isLoading && !vehicleQuery.isError && !vehicle && (
        <EmptyStateCard
          icon={Motorbike}
          title="Ride not available"
          description="This listing is not published, its shop may be suspended, or the link may be incorrect."
          className="mt-6"
        >
          <Link to="/vehicles" className={buttonVariants()}>
            Explore rides
          </Link>
          <Link to="/shops" className={buttonVariants({ variant: 'outline' })}>
            Browse rental shops
          </Link>
        </EmptyStateCard>
      )}

      {vehicle && (
        <>
          <article className="mt-6 grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-stretch lg:gap-10">
            <div className="flex flex-col gap-4">
              <div>
                <p className="flex w-fit items-center gap-2 rounded-full border border-primary/15 bg-primary/[0.07] px-3 py-1 text-[0.66rem] font-semibold uppercase tracking-[0.16em] text-primary">
                  <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
                  Ride details
                </p>
                <h1 className="mt-3 text-3xl font-extrabold tracking-[-0.03em] sm:text-4xl">
                  {vehicle.name}
                </h1>
                <p className="mt-3 text-sm text-muted-foreground">
                  {[vehicle.brand, vehicle.model, vehicle.modelYear]
                    .filter(Boolean)
                    .join(' · ')}
                  {' · '}
                  {vehicleTransmissionLabels[vehicle.transmission]}
                </p>
                {shop && (
                  <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
                    <MapPin className="size-4 shrink-0" aria-hidden="true" />
                    {[shop.city, shop.region].filter(Boolean).join(', ') ||
                      'Location confirmed with the shop'}
                  </p>
                )}
              </div>

              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-border bg-sand shadow-card">
                {currentImage ? (
                  <VehiclePhoto
                    src={currentImage}
                    alt={`${vehicle.name} — ${vehicle.brand} ${vehicle.model}`}
                    loading="eager"
                  />
                ) : (
                  <div className="grid size-full place-items-center">
                    <span className="grid size-20 place-items-center rounded-3xl bg-card/70 text-primary/30">
                      <Motorbike className="size-9" strokeWidth={1.4} aria-hidden="true" />
                    </span>
                  </div>
                )}
                <Badge variant="glass" className="absolute left-4 top-4 sm:left-5 sm:top-5">
                  {formatVehicleCategory(vehicle.category, vehicle.customCategoryName)}
                </Badge>
                {images.length > 1 && (
                  <span className="absolute right-4 top-4 rounded-full bg-ink/70 px-2.5 py-1 text-[0.68rem] font-semibold text-white backdrop-blur-sm sm:right-5 sm:top-5">
                    {Math.max(currentIndex, 0) + 1} / {images.length}
                  </span>
                )}
              </div>

              {images.length > 1 && (
                <ul className="grid grid-cols-4 gap-3">
                  {images.map((url, index) => (
                    <li key={url}>
                      <button
                        type="button"
                        onClick={() => setActiveImage(url)}
                        aria-pressed={currentImage === url}
                        aria-label={`Show photo ${index + 1} of ${vehicle.name}`}
                        className={cn(
                          'block aspect-[4/3] w-full overflow-hidden rounded-xl border bg-sand transition',
                          currentImage === url
                            ? 'border-primary ring-2 ring-ring/30'
                            : 'border-border hover:border-primary/30',
                        )}
                      >
                        <img
                          src={url}
                          alt=""
                          loading="lazy"
                          className="size-full object-contain"
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-4">
              <Card className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                      Daily price
                    </p>
                    <p className="mt-1 text-3xl font-bold tracking-tight">
                      ৳{formatPrice(vehicle.dailyPrice)}
                      <span className="ml-1 text-sm font-medium text-muted-foreground">
                        / day
                      </span>
                    </p>
                  </div>
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-white shadow-[0_10px_22px_-10px_rgba(46,107,255,0.85)]">
                    <CircleDollarSign
                      className="size-5"
                      strokeWidth={1.8}
                      aria-hidden="true"
                    />
                  </span>
                </div>

                {vehicle.securityDeposit != null && (
                  <p className="mt-3 text-xs text-muted-foreground">
                    Refundable security deposit: ৳{formatPrice(vehicle.securityDeposit)}
                  </p>
                )}
                <p className="mt-1 text-xs text-muted-foreground">
                  Pricing, deposit and payment are handled directly by the rental shop.
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {shop?.phone && (
                    <a href={`tel:${shop.phone}`} className={buttonVariants({ size: 'sm' })}>
                      <Phone aria-hidden="true" />
                      Call shop
                    </a>
                  )}
                  {shop?.email && (
                    <a
                      href={`mailto:${shop.email}`}
                      className={buttonVariants({ variant: 'outline', size: 'sm' })}
                    >
                      <Mail aria-hidden="true" />
                      Email shop
                    </a>
                  )}
                  {shop && (
                    <Link
                      to={`/shops/${shop.slug}`}
                      className={buttonVariants({ variant: 'outline', size: 'sm' })}
                    >
                      <Store aria-hidden="true" />
                      View shop
                    </Link>
                  )}
                </div>
              </Card>

              <p className="flex items-start gap-2 rounded-xl border border-border bg-sand/40 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                <ShieldCheck
                  className="mt-0.5 size-3.5 shrink-0 text-primary/60"
                  aria-hidden="true"
                />
                <span>
                  <span className="font-semibold text-foreground">Request ≠ confirmed.</span>{' '}
                  Sending a request does not reserve this ride. Only the shop’s confirmation
                  secures it, and availability is never guaranteed by RideLocal.
                </span>
              </p>

              <BookingRequestCard vehicle={vehicle} />
            </div>
          </article>

          <div className="mt-10 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <div className="space-y-6">
              <Card className="p-6">
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  <span className="h-4 w-1 rounded-full bg-primary" aria-hidden="true" />
                  Specifications
                </h2>
                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
                  <DetailItem label="Brand" value={vehicle.brand} />
                  <DetailItem label="Model" value={vehicle.model} />
                  <DetailItem label="Model year" value={vehicle.modelYear} />
                  <DetailItem
                    label="Category"
                    value={formatVehicleCategory(vehicle.category, vehicle.customCategoryName)}
                  />
                  <DetailItem
                    label="Transmission"
                    value={vehicleTransmissionLabels[vehicle.transmission]}
                  />
                  <DetailItem
                    label="Engine capacity"
                    value={
                      vehicle.engineCapacityCc != null
                        ? `${vehicle.engineCapacityCc} cc`
                        : 'Not provided'
                    }
                  />
                  <DetailItem label="Colour" value={vehicle.color} />
                  <DetailItem label="Vehicle type" value={vehicle.vehicleType} />
                </dl>
              </Card>

              <Card className="p-6">
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  <span className="h-4 w-1 rounded-full bg-primary" aria-hidden="true" />
                  About this ride
                </h2>
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                  {vehicle.description ||
                    'The shop has not added a description for this ride yet. Contact the shop for more details about condition, included gear and rental terms.'}
                </p>
              </Card>
            </div>

            <div className="space-y-6">
              {shop && (
                <Card className="p-6">
                  <p className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    Rented from
                  </p>
                  <div className="mt-3 flex items-start gap-3">
                    {shop.logoUrl ? (
                      <img
                        src={shop.logoUrl}
                        alt=""
                        className="size-12 shrink-0 rounded-xl border border-border object-cover"
                      />
                    ) : (
                      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                        <Store className="size-5" strokeWidth={1.6} aria-hidden="true" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <Link
                        to={`/shops/${shop.slug}`}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold transition-colors hover:text-primary"
                      >
                        {shop.name}
                        {shop.verificationStatus === 'approved' && (
                          <BadgeCheck
                            className="size-4 text-emerald-600"
                            aria-label="Verified partner"
                          />
                        )}
                      </Link>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {[shop.city, shop.region].filter(Boolean).join(', ') ||
                          'Local rental partner'}
                      </p>
                      <Badge variant="outline" className="mt-2">
                        {shop.verificationStatus === 'approved'
                          ? 'Verified RideLocal partner'
                          : 'Rental partner'}
                      </Badge>
                    </div>
                  </div>
                </Card>
              )}

              <Card className="p-6">
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
                  Eligibility & safety
                </h2>
                <ul className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
                  <li>
                    <span className="font-medium text-foreground">Age: </span>
                    18 or older for motorcycles and premium bikes. Scooter eligibility
                    depends on local licensing rules.
                  </li>
                  <li>
                    <span className="font-medium text-foreground">Licence: </span>
                    Bring a valid motorcycle licence accepted in Bangladesh. The shop checks
                    it in person before handover.
                  </li>
                  <li>
                    <span className="font-medium text-foreground">Safety gear: </span>
                    Helmets are required by law. Confirm what the shop provides and inspect
                    the vehicle before riding.
                  </li>
                  <li>
                    <span className="font-medium text-foreground">Deposit: </span>
                    The shop collects any security deposit directly and refunds it after
                    return according to its own policy.
                  </li>
                </ul>
                <p className="mt-4 rounded-xl border border-border bg-sand/50 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                  Eligibility is confirmed by the rental shop. RideLocal does not verify age,
                  licences or riding experience when browsing the catalog.
                </p>
              </Card>

              <InfoNote>
                Rental requests go to the shop, which confirms availability, final price and
                deposit directly. RideLocal does not collect payment, and availability is not
                guaranteed until the shop confirms.
              </InfoNote>

              <Link
                to="/vehicles"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Back to explore rides
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
