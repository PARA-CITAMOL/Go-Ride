import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowLeft,
  CalendarCheck2,
  CalendarDays,
  ClipboardList,
  Mail,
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
import { ShopBookingActionDialog } from '@/features/bookings/components/ShopBookingActionDialog'
import type { ShopBookingAction } from '@/features/bookings/components/ShopBookingActionDialog'
import { getBookingErrorMessage } from '@/features/bookings/lib/bookingErrors'
import { bookingStatusHelp } from '@/features/bookings/lib/bookingLabels'
import {
  bookingWindowsOverlap,
  canShopComplete,
  formatBookingDate,
  formatBookingDateTime,
  formatBookingTime,
  formatMoney,
} from '@/features/bookings/lib/bookingMath'
import {
  fetchBookingById,
  fetchVehicleBookingSchedule,
} from '@/features/bookings/services/bookingService'
import type { Booking } from '@/features/bookings/types'
import { BookingPriceBreakdown } from '@/features/finance/components/BookingPriceBreakdown'
import { PaymentStatusBadge } from '@/features/finance/components/PaymentStatusBadge'
import { paymentStatusConfig } from '@/features/finance/lib/paymentLabels'
import { formatVehicleCategory } from '@/features/vehicles/lib/vehicleLabels'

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
        <Skeleton className="h-48 w-full rounded-2xl" />
        <Skeleton className="h-56 w-full rounded-2xl" />
      </div>
      <Skeleton className="h-72 w-full rounded-2xl" />
    </div>
  )
}

export default function ShopBookingDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [dialog, setDialog] = useState<{
    booking: Booking
    action: ShopBookingAction
  } | null>(null)

  const bookingQuery = useQuery({
    queryKey: ['booking', id],
    queryFn: () => fetchBookingById(id ?? ''),
    enabled: Boolean(id),
  })

  const booking = bookingQuery.data ?? null

  const scheduleQuery = useQuery({
    queryKey: ['vehicle-booking-schedule', booking?.vehicleId],
    queryFn: () => fetchVehicleBookingSchedule(booking!.vehicleId!),
    enabled: Boolean(booking?.vehicleId),
  })

  const conflicts =
    booking && scheduleQuery.data
      ? scheduleQuery.data.filter(
          (item) =>
            item.id !== booking.id && bookingWindowsOverlap(booking, item),
        )
      : []
  const confirmedConflicts =
    booking && booking.status === 'pending'
      ? conflicts.filter(
          (item) => item.status === 'confirmed' || item.status === 'completed',
        )
      : []
  const pendingConflicts =
    booking && booking.status === 'pending'
      ? conflicts.filter((item) => item.status === 'pending')
      : []

  return (
    <div>
      <Link
        to="/shop/bookings"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to booking requests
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
          icon={ClipboardList}
          title="Booking not found"
          description="This booking does not exist or belongs to another shop."
          className="mt-6"
        >
          <Link to="/shop/bookings" className={buttonVariants()}>
            Back to booking requests
          </Link>
        </EmptyStateCard>
      )}

      {booking && (
        <>
          <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
            <PageHeading
              size="compact"
              eyebrow={`Booking ${booking.bookingReference}`}
              title={booking.customerName}
              description={`${booking.vehicleName} · requested ${formatBookingDateTime(booking.createdAt)}`}
            />
            <BookingStatusBadge status={booking.status} className="mt-1" />
          </div>

          <div className="mt-8 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
            <div className="space-y-4">
              <Card className="p-5 sm:p-6">
                <h2 className="text-base font-semibold">Customer</h2>
                <dl className="mt-4 grid gap-x-4 gap-y-5 sm:grid-cols-3">
                  <Fact label="Name">{booking.customerName}</Fact>
                  <Fact label="Phone">{booking.customerPhone}</Fact>
                  <Fact label="Email">{booking.customerEmail}</Fact>
                </dl>
                <div className="mt-4 flex flex-wrap gap-2">
                  <a
                    href={`tel:${booking.customerPhone}`}
                    className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  >
                    <Phone aria-hidden="true" />
                    Call customer
                  </a>
                  <a
                    href={`mailto:${booking.customerEmail}`}
                    className={buttonVariants({ variant: 'outline', size: 'sm' })}
                  >
                    <Mail aria-hidden="true" />
                    Email customer
                  </a>
                </div>
                <div className="mt-5">
                  <p className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Message from customer
                  </p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                    {booking.customerNotes || 'No message was included with this request.'}
                  </p>
                </div>
              </Card>

              <Card className="p-5 sm:p-6">
                <h2 className="text-base font-semibold">Ride & schedule</h2>
                <div className="mt-4 flex flex-col gap-4 sm:flex-row">
                  <BookingVehicleThumb
                    imageUrl={booking.vehicleImageUrl}
                    className="h-24 w-full sm:w-36"
                  />
                  <div className="min-w-0">
                    <p className="text-base font-semibold">{booking.vehicleName}</p>
                    {booking.vehicleCategory && (
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatVehicleCategory(
                          booking.vehicleCategory,
                          booking.vehicleCustomCategory,
                        )}
                      </p>
                    )}
                    {booking.vehicleId ? (
                      <Link
                        to={`/shop/vehicles/${booking.vehicleId}/edit`}
                        className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
                      >
                        <Store className="size-3.5" aria-hidden="true" />
                        Open listing
                      </Link>
                    ) : (
                      <p className="mt-2 rounded-lg bg-sand/60 px-3 py-2 text-xs text-muted-foreground">
                        The listing was deleted. Contact the customer directly to arrange this
                        rental.
                      </p>
                    )}
                  </div>
                </div>
                <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">
                  <Fact label="Pickup">
                    {formatBookingDate(booking.pickupDate)}
                    <span className="block text-xs font-normal text-muted-foreground">
                      {formatBookingTime(booking.pickupTime)}
                    </span>
                  </Fact>
                  <Fact label="Return">
                    {formatBookingDate(booking.returnDate)}
                    <span className="block text-xs font-normal text-muted-foreground">
                      {booking.returnTime
                        ? formatBookingTime(booking.returnTime)
                        : 'Time to agree'}
                    </span>
                  </Fact>
                  <Fact label="Duration">
                    {booking.rentalDuration}{' '}
                    {booking.rentalDuration === 1 ? 'day' : 'days'}
                  </Fact>
                  <Fact label="Estimate">
                    {formatMoney(booking.estimatedRentalPrice)}
                    <span className="block text-xs font-normal text-muted-foreground">
                      {booking.estimatedDeposit != null
                        ? `+ ${formatMoney(booking.estimatedDeposit)} deposit`
                        : 'No deposit set'}
                    </span>
                  </Fact>
                </dl>
                <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
                  These prices were estimated from your listed daily price when the request was
                  sent. You still confirm the final price and deposit with the customer.
                </p>
              </Card>
            </div>

            <div className="space-y-4">
              <Card className="p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-base font-semibold">Status</h2>
                  <BookingStatusBadge status={booking.status} />
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {bookingStatusHelp[booking.status]}
                </p>

                {booking.status === 'pending' && confirmedConflicts.length > 0 && (
                  <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs leading-relaxed text-red-800">
                    <p className="flex items-center gap-1.5 font-semibold">
                      <AlertTriangle className="size-4" aria-hidden="true" />
                      Date conflict with a confirmed or completed booking
                    </p>
                    <p className="mt-1">
                      {confirmedConflicts
                        .map(
                          (item) =>
                            `${item.bookingReference} (${formatBookingDate(item.pickupDate)} → ${formatBookingDate(item.returnDate)})`,
                        )
                        .join(', ')}
                      . Confirming this request will be blocked until the other booking is
                      cancelled or the dates change.
                    </p>
                  </div>
                )}

                {booking.status === 'pending' && pendingConflicts.length > 0 && (
                  <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-900">
                    <p className="flex items-center gap-1.5 font-semibold">
                      <CalendarDays className="size-4" aria-hidden="true" />
                      Overlapping pending request
                    </p>
                    <p className="mt-1">
                      {pendingConflicts
                        .map((item) => item.bookingReference)
                        .join(', ')}{' '}
                      also covers these dates. Only one request can be confirmed for this ride.
                    </p>
                  </div>
                )}

                {booking.shopResponseNote && (
                  <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-900">
                    <p className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-emerald-700">
                      Your note to the customer
                    </p>
                    <p className="mt-1 whitespace-pre-line">{booking.shopResponseNote}</p>
                  </div>
                )}

                {booking.rejectionReason && (
                  <div className="mt-4 rounded-xl border border-border bg-muted/60 px-3.5 py-3 text-sm">
                    <p className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      Decline reason shared with customer
                    </p>
                    <p className="mt-1 whitespace-pre-line">{booking.rejectionReason}</p>
                  </div>
                )}

                {booking.cancellationReason && (
                  <div className="mt-4 rounded-xl border border-border bg-muted/60 px-3.5 py-3 text-sm">
                    <p className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                      Customer cancellation reason
                    </p>
                    <p className="mt-1 whitespace-pre-line">{booking.cancellationReason}</p>
                  </div>
                )}

                {booking.status === 'pending' && (
                  <div className="mt-5 flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      onClick={() => setDialog({ booking, action: 'confirm' })}
                      disabled={confirmedConflicts.length > 0}
                    >
                      <CalendarCheck2 aria-hidden="true" />
                      Accept request
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800"
                      onClick={() => setDialog({ booking, action: 'reject' })}
                    >
                      Decline
                    </Button>
                  </div>
                )}

                {booking.status === 'confirmed' && (
                  <div className="mt-5">
                    {canShopComplete(booking) ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setDialog({ booking, action: 'complete' })}
                      >
                        Mark rental completed
                      </Button>
                    ) : (
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        You can mark this rental completed from the pickup date (
                        {formatBookingDate(booking.pickupDate)}) onward, once the ride is back.
                      </p>
                    )}
                  </div>
                )}

                <p className="mt-4 text-xs text-muted-foreground">
                  Last updated {formatBookingDateTime(booking.updatedAt)}
                </p>
              </Card>

              <Card className="p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-base font-semibold">Money &amp; commission</h2>
                  <PaymentStatusBadge status={booking.paymentStatus} />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {paymentStatusConfig[booking.paymentStatus].description}
                </p>
                <BookingPriceBreakdown
                  breakdown={booking}
                  audience="shop"
                  className="mt-4 border-0 bg-transparent p-0"
                  showNotice={false}
                />
                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                  These terms are a snapshot from when the request was created. Changing your
                  advance policy later never alters this booking. The advance and balance are
                  settled with the customer directly — RideLocal does not collect payments online.
                </p>
              </Card>

              <InfoNote>
                Accepting checks availability at the moment you confirm. Pending requests do not
                block each other, so review overlapping dates before accepting.
              </InfoNote>
            </div>
          </div>
        </>
      )}

      <ShopBookingActionDialog
        booking={dialog?.booking ?? null}
        action={dialog?.action ?? null}
        onClose={() => setDialog(null)}
      />
    </div>
  )
}
