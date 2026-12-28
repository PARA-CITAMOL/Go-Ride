import { useQuery } from '@tanstack/react-query'
import {
  ArrowLeft,
  CalendarDays,
  CircleDot,
  Mail,
  MapPin,
  Phone,
  Store,
} from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { EmptyStateCard } from '@/components/common/EmptyStateCard'
import { PageHeading } from '@/components/common/PageHeading'
import { InfoNote } from '@/components/common/InfoNote'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { BookingStatusBadge } from '@/features/bookings/components/BookingStatusBadge'
import { BookingVehicleThumb } from '@/features/bookings/components/BookingVehicleThumb'
import { CancelBookingDialog } from '@/features/bookings/components/CancelBookingDialog'
import { getBookingErrorMessage } from '@/features/bookings/lib/bookingErrors'
import {
  bookingStatusConfig,
  bookingStatusHelp,
  bookingStatusOptions,
} from '@/features/bookings/lib/bookingLabels'
import {
  canCustomerCancel,
  formatBookingDate,
  formatBookingDateTime,
  formatBookingTime,
  formatMoney,
} from '@/features/bookings/lib/bookingMath'
import { fetchBookingById } from '@/features/bookings/services/bookingService'
import type { Booking } from '@/features/bookings/types'
import { BookingPriceBreakdown } from '@/features/finance/components/BookingPriceBreakdown'
import { PaymentStatusBadge } from '@/features/finance/components/PaymentStatusBadge'
import { BookingReviewPanel } from '@/features/reviews/components/BookingReviewPanel'
import { formatVehicleCategory } from '@/features/vehicles/lib/vehicleLabels'
import { cn } from '@/lib/utils'

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-1 text-sm font-medium text-foreground">{children}</dd>
    </div>
  )
}

function DetailSkeleton() {
  return (
    <div className="mt-6 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
      <div className="space-y-4">
        <Skeleton className="h-44 w-full rounded-2xl" />
        <Skeleton className="h-56 w-full rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
      <Skeleton className="h-72 w-full rounded-2xl" />
    </div>
  )
}

function StatusTimeline({ booking }: { booking: Booking }) {
  const entries: Array<{
    title: string
    description: string
    at: string | null
    current?: boolean
  }> = [
    {
      title: 'Request submitted',
      description: `Sent to ${booking.shopName}.`,
      at: booking.createdAt,
    },
  ]

  if (new Date(booking.updatedAt).getTime() !== new Date(booking.createdAt).getTime()) {
    entries.push({
      title: `Status: ${bookingStatusConfig[booking.status].label}`,
      description: bookingStatusHelp[booking.status],
      at: booking.updatedAt,
      current: true,
    })
  }

  if (booking.status === 'pending') {
    entries.push({
      title: 'Waiting for shop response',
      description: 'No shop decision has been recorded yet.',
      at: null,
    })
  }

  return (
    <div>
      <ol className="relative space-y-4 border-l border-border pl-5">
        {entries.map((entry, index) => (
          <li key={`${entry.title}-${index}`} className="relative">
            <span
              aria-hidden="true"
              className={cn(
                'absolute -left-[1.6rem] top-1 grid size-3.5 place-items-center rounded-full border-2 bg-card',
                entry.current ? 'border-primary' : 'border-border',
              )}
            >
              <span
                className={cn(
                  'size-1.5 rounded-full',
                  entry.current ? 'bg-primary' : 'bg-muted-foreground/40',
                )}
              />
            </span>
            <p className="text-sm font-medium">{entry.title}</p>
            <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
              {entry.description}
            </p>
            <p className="mt-1 text-[0.68rem] text-muted-foreground">
              {entry.at ? formatBookingDateTime(entry.at) : 'No timestamp recorded'}
            </p>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        The timeline shows only the timestamps stored on this booking. RideLocal does not
        simulate progress the shop hasn’t recorded.
      </p>
    </div>
  )
}

export default function CustomerBookingDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [cancelling, setCancelling] = useState<Booking | null>(null)

  const bookingQuery = useQuery({
    queryKey: ['booking', id],
    queryFn: () => fetchBookingById(id ?? ''),
    enabled: Boolean(id),
  })

  const booking = bookingQuery.data ?? null

  return (
    <div>
      <Link
        to="/dashboard/bookings"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to bookings
      </Link>

      {bookingQuery.isLoading && <DetailSkeleton />}

      {bookingQuery.isError && (
        <div className="mt-6">
          <FormAlert tone="error" title="Could not load this booking">
            {getBookingErrorMessage(bookingQuery.error)}
          </FormAlert>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => void bookingQuery.refetch()}
          >
            Try again
          </Button>
        </div>
      )}

      {!bookingQuery.isLoading && !bookingQuery.isError && !booking && (
        <EmptyStateCard
          icon={CalendarDays}
          title="Booking not found"
          description="This booking does not exist or belongs to a different account."
          className="mt-6"
        >
          <Link to="/dashboard/bookings" className={buttonVariants()}>
            Back to bookings
          </Link>
          <Link to="/vehicles" className={buttonVariants({ variant: 'outline' })}>
            Explore rides
          </Link>
        </EmptyStateCard>
      )}

      {booking && (
        <>
          <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
            <PageHeading
              size="compact"
              eyebrow={`Booking ${booking.bookingReference}`}
              title={booking.vehicleName}
              description={`${booking.shopName} · requested ${formatBookingDateTime(booking.createdAt)}`}
            />
            <BookingStatusBadge status={booking.status} className="mt-1" />
          </div>

          <div className="mt-8 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
            <div className="space-y-4">
              <Card className="p-5 sm:p-6">
                <h2 className="text-base font-semibold">Booking overview</h2>
                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-3">
                  <Fact label="Reference">{booking.bookingReference}</Fact>
                  <Fact label="Status">{bookingStatusConfig[booking.status].label}</Fact>
                  <Fact label="Rental days">
                    {booking.rentalDuration}{' '}
                    {booking.rentalDuration === 1 ? 'day' : 'days'}
                  </Fact>
                  <Fact label="Pickup">
                    {formatBookingDate(booking.pickupDate)}
                  </Fact>
                  <Fact label="Return">
                    {formatBookingDate(booking.returnDate)}
                  </Fact>
                  <Fact label="Last updated">
                    {formatBookingDateTime(booking.updatedAt)}
                  </Fact>
                </dl>
                <p className="mt-4 rounded-xl border border-border bg-sand/40 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                  {bookingStatusHelp[booking.status]}
                </p>
              </Card>

              <Card className="p-5 sm:p-6">
                <h2 className="text-base font-semibold">Vehicle details</h2>
                <div className="mt-4 flex flex-col gap-4 sm:flex-row">
                  <BookingVehicleThumb
                    imageUrl={booking.vehicleImageUrl}
                    className="h-24 w-full sm:w-36"
                  />
                  <div className="min-w-0">
                    {booking.vehicleId ? (
                      <Link
                        to={`/vehicles/${booking.vehicleId}`}
                        className="text-base font-semibold hover:text-accent hover:underline"
                      >
                        {booking.vehicleName}
                      </Link>
                    ) : (
                      <p className="text-base font-semibold">{booking.vehicleName}</p>
                    )}
                    {booking.vehicleCategory && (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatVehicleCategory(
                          booking.vehicleCategory,
                          booking.vehicleCustomCategory,
                        )}
                      </p>
                    )}
                    <p className="mt-2 text-xs text-muted-foreground">
                      Rental days are counted by calendar day. The shop confirms exact
                      availability for your dates.
                    </p>
                  </div>
                </div>
                {!booking.vehicleId && (
                  <p className="mt-4 rounded-xl border border-border bg-sand/50 px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground">
                    This listing was removed by the shop. Your booking record is kept for
                    reference — contact the shop if you still need this rental.
                  </p>
                )}
              </Card>

              <Card className="p-5 sm:p-6">
                <h2 className="text-base font-semibold">Shop information</h2>
                <p className="mt-3 flex flex-wrap items-center gap-1.5 text-sm">
                  <Store className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  {booking.shopSlug ? (
                    <Link
                      to={`/shops/${booking.shopSlug}`}
                      className="font-semibold text-foreground hover:text-accent hover:underline"
                    >
                      {booking.shopName}
                    </Link>
                  ) : (
                    <span className="font-semibold text-foreground">{booking.shopName}</span>
                  )}
                </p>
                {(booking.shopCity || booking.shopRegion) && (
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                    {[booking.shopCity, booking.shopRegion].filter(Boolean).join(', ')}
                  </p>
                )}
                {(booking.shopPhone || booking.shopEmail) && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {booking.shopPhone && (
                      <a
                        href={`tel:${booking.shopPhone}`}
                        className={buttonVariants({ variant: 'outline', size: 'sm' })}
                      >
                        <Phone aria-hidden="true" />
                        Call shop
                      </a>
                    )}
                    {booking.shopEmail && (
                      <a
                        href={`mailto:${booking.shopEmail}`}
                        className={buttonVariants({ variant: 'outline', size: 'sm' })}
                      >
                        <Mail aria-hidden="true" />
                        Email shop
                      </a>
                    )}
                  </div>
                )}
                <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                  Contact the shop directly to arrange handover, extra gear or changes to your
                  trip. RideLocal doesn’t mediate payments.
                </p>
              </Card>

              <Card className="p-5 sm:p-6">
                <h2 className="text-base font-semibold">Rental schedule</h2>
                <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-5">
                  <Fact label="Pickup date">{formatBookingDate(booking.pickupDate)}</Fact>
                  <Fact label="Pickup time">{formatBookingTime(booking.pickupTime)}</Fact>
                  <Fact label="Return date">{formatBookingDate(booking.returnDate)}</Fact>
                  <Fact label="Return time">
                    {booking.returnTime
                      ? formatBookingTime(booking.returnTime)
                      : 'To be agreed with shop'}
                  </Fact>
                </dl>
                <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                  Dates and times follow Dhaka time (Asia/Dhaka). The shop confirms availability
                  for this window before your rental is secured.
                </p>
              </Card>

              <Card className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold">Price breakdown</h2>
                  <PaymentStatusBadge status={booking.paymentStatus} />
                </div>
                {booking.estimatedDeposit != null && (
                  <p className="mt-3 text-xs text-muted-foreground">
                    Refundable security deposit set by the shop:{' '}
                    <span className="font-semibold text-foreground">
                      {formatMoney(booking.estimatedDeposit)}
                    </span>{' '}
                    — paid directly to the shop, outside this breakdown.
                  </p>
                )}
                <BookingPriceBreakdown
                  breakdown={booking}
                  audience="customer"
                  className="mt-4 border-0 bg-transparent p-0"
                />
                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                  Amounts in {booking.currency}. These figures were recorded when you submitted
                  the request, so later shop policy changes never rewrite this booking.
                </p>
              </Card>

              <Card className="p-5 sm:p-6">
                <h2 className="text-base font-semibold">Your details &amp; notes</h2>
                <dl className="mt-4 grid gap-x-4 gap-y-5 sm:grid-cols-3">
                  <Fact label="Name">{booking.customerName}</Fact>
                  <Fact label="Phone">{booking.customerPhone}</Fact>
                  <Fact label="Email">{booking.customerEmail}</Fact>
                </dl>
                <div className="mt-5">
                  <p className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Message to shop
                  </p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                    {booking.customerNotes || 'No message was sent with this request.'}
                  </p>
                </div>
              </Card>

              {booking.status === 'completed' && <BookingReviewPanel booking={booking} />}
            </div>

            <div className="space-y-4">
              <Card className="p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-base font-semibold">Status &amp; timeline</h2>
                  <BookingStatusBadge status={booking.status} />
                </div>

                <div className="mt-4">
                  <StatusTimeline booking={booking} />
                </div>

                {booking.shopResponseNote && booking.status !== 'rejected' && (
                  <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-900">
                    <p className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-emerald-700">
                      Note from shop
                    </p>
                    <p className="mt-1 whitespace-pre-line">{booking.shopResponseNote}</p>
                  </div>
                )}

                {booking.rejectionReason && (
                  <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-900">
                    <p className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-red-700">
                      Reason from shop
                    </p>
                    <p className="mt-1 whitespace-pre-line">{booking.rejectionReason}</p>
                  </div>
                )}

                {booking.cancellationReason && (
                  <div className="mt-4 rounded-xl border border-border bg-muted/60 px-3.5 py-3 text-sm">
                    <p className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      Cancellation reason
                    </p>
                    <p className="mt-1 whitespace-pre-line">{booking.cancellationReason}</p>
                  </div>
                )}

                <div className="mt-5 flex flex-wrap gap-2">
                  {canCustomerCancel(booking) && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800"
                      onClick={() => setCancelling(booking)}
                    >
                      Cancel booking
                    </Button>
                  )}
                  <Link
                    to="/dashboard/bookings"
                    className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                  >
                    All bookings
                  </Link>
                </div>

                <p className="mt-4 text-xs text-muted-foreground">
                  Last updated {formatBookingDateTime(booking.updatedAt)}
                </p>
              </Card>

              <Card className="p-5">
                <h2 className="text-sm font-semibold">What each status means</h2>
                <ul className="mt-3 space-y-3">
                  {bookingStatusOptions.map((option) => {
                    const config = bookingStatusConfig[option.value]
                    const isCurrent = option.value === booking.status
                    return (
                      <li
                        key={option.value}
                        className={cn(
                          'flex items-start gap-2.5 rounded-lg px-2 py-1.5 text-xs leading-relaxed',
                          isCurrent && 'bg-sand/50',
                        )}
                      >
                        <CircleDot
                          className={cn(
                            'mt-0.5 size-3.5 shrink-0',
                            isCurrent ? 'text-primary' : 'text-muted-foreground/60',
                          )}
                          aria-hidden="true"
                        />
                        <span>
                          <span className="font-semibold text-foreground">
                            {config.label}
                            {isCurrent ? ' (this booking)' : ''}
                          </span>
                          <span className="mt-0.5 block text-muted-foreground">
                            {bookingStatusHelp[option.value]}
                          </span>
                        </span>
                      </li>
                    )
                  })}
                </ul>
              </Card>

              <InfoNote>
                Sending a request does not reserve the ride yet. The shop confirms availability,
                final pricing and deposit directly. RideLocal does not collect payments online —
                the breakdown here is for reference.
              </InfoNote>
            </div>
          </div>
        </>
      )}

      <CancelBookingDialog booking={cancelling} onClose={() => setCancelling(null)} />
    </div>
  )
}
