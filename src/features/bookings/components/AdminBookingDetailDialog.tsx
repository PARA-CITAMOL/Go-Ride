import { Button } from '@/components/ui/button'
import { Dialog } from '@/components/ui/dialog'
import { InfoNote } from '@/components/common/InfoNote'
import { BookingStatusBadge } from '@/features/bookings/components/BookingStatusBadge'
import {
  formatBookingDate,
  formatBookingDateTime,
  formatBookingTime,
  formatMoney,
} from '@/features/bookings/lib/bookingMath'
import type { Booking } from '@/features/bookings/types'
import { BookingPriceBreakdown } from '@/features/finance/components/BookingPriceBreakdown'
import { PaymentStatusBadge } from '@/features/finance/components/PaymentStatusBadge'
import { formatVehicleCategory } from '@/features/vehicles/lib/vehicleLabels'

export function AdminBookingDetailDialog({
  booking,
  onClose,
}: {
  booking: Booking | null
  onClose: () => void
}) {
  return (
    <Dialog
      open={booking !== null}
      title={booking ? `Booking ${booking.bookingReference}` : 'Booking details'}
      description={
        booking
          ? `${booking.shopName} · created ${formatBookingDateTime(booking.createdAt)}`
          : undefined
      }
      onClose={onClose}
      size="lg"
      footer={
        booking && (
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        )
      }
    >
      {booking && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <BookingStatusBadge status={booking.status} />
            <PaymentStatusBadge status={booking.paymentStatus} />
            {booking.vehicleCategory && (
              <span className="rounded-full border border-border px-2.5 py-0.5 text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                {formatVehicleCategory(
                  booking.vehicleCategory,
                  booking.vehicleCustomCategory,
                )}
              </span>
            )}
            <span className="text-xs text-muted-foreground">
              Last updated {formatBookingDateTime(booking.updatedAt)}
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-border bg-sand/40 p-4">
              <p className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Customer
              </p>
              <p className="mt-1.5 text-sm font-semibold">{booking.customerName}</p>
              <p className="mt-1 text-xs text-muted-foreground">{booking.customerPhone}</p>
              <p className="text-xs text-muted-foreground">{booking.customerEmail}</p>
            </div>

            <div className="rounded-2xl border border-border bg-sand/40 p-4">
              <p className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Ride & shop
              </p>
              <p className="mt-1.5 text-sm font-semibold">{booking.vehicleName}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {booking.shopName}
                {booking.shopCity ? ` · ${booking.shopCity}` : ''}
              </p>
              {!booking.vehicleId && (
                <p className="mt-1 text-xs text-red-700">
                  Listing deleted — booking kept as a record.
                </p>
              )}
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3">
            <div>
              <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Pickup
              </dt>
              <dd className="mt-1 text-sm font-medium">
                {formatBookingDate(booking.pickupDate)} ·{' '}
                {formatBookingTime(booking.pickupTime)}
              </dd>
            </div>
            <div>
              <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Return
              </dt>
              <dd className="mt-1 text-sm font-medium">
                {formatBookingDate(booking.returnDate)}
                {booking.returnTime ? ` · ${formatBookingTime(booking.returnTime)}` : ''}
              </dd>
            </div>
            <div>
              <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Rental days
              </dt>
              <dd className="mt-1 text-sm font-medium">{booking.rentalDuration}</dd>
            </div>
            <div>
              <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Estimated rent
              </dt>
              <dd className="mt-1 text-sm font-medium">
                {formatMoney(booking.estimatedRentalPrice)}
              </dd>
            </div>
            <div>
              <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Deposit
              </dt>
              <dd className="mt-1 text-sm font-medium">
                {booking.estimatedDeposit != null
                  ? formatMoney(booking.estimatedDeposit)
                  : 'Not set'}
              </dd>
            </div>
            <div>
              <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Currency
              </dt>
              <dd className="mt-1 text-sm font-medium">{booking.currency}</dd>
            </div>
          </dl>

          <div>
            <p className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Financial snapshot
            </p>
            <BookingPriceBreakdown
              breakdown={booking}
              audience="admin"
              className="mt-2 bg-sand/30"
              showNotice={false}
            />
          </div>

          <div>
            <p className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              Customer message
            </p>
            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
              {booking.customerNotes || 'No message was included.'}
            </p>
          </div>

          {booking.shopResponseNote && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-900">
              <p className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-emerald-700">
                Shop response note
              </p>
              <p className="mt-1 whitespace-pre-line">{booking.shopResponseNote}</p>
            </div>
          )}

          {booking.rejectionReason && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-900">
              <p className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-red-700">
                Rejection reason
              </p>
              <p className="mt-1 whitespace-pre-line">{booking.rejectionReason}</p>
            </div>
          )}

          {booking.cancellationReason && (
            <div className="rounded-xl border border-border bg-muted/60 px-3.5 py-3 text-sm">
              <p className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                Cancellation reason
              </p>
              <p className="mt-1 whitespace-pre-line">{booking.cancellationReason}</p>
            </div>
          )}

          <InfoNote>
            Admins have read-only access to bookings. Status changes, pricing and customer
            details are handled by the customer or the owning shop.
          </InfoNote>
        </div>
      )}
    </Dialog>
  )
}
