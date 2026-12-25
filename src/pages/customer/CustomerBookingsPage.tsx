import { useQuery } from '@tanstack/react-query'
import { CalendarDays, CalendarCheck2, Clock3, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyStateCard } from '@/components/common/EmptyStateCard'
import { PageHeading } from '@/components/common/PageHeading'
import { InfoNote } from '@/components/common/InfoNote'
import { Reveal } from '@/components/common/Reveal'
import { StatTile } from '@/components/common/StatTile'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { BookingStatusBadge } from '@/features/bookings/components/BookingStatusBadge'
import { BookingVehicleThumb } from '@/features/bookings/components/BookingVehicleThumb'
import { CancelBookingDialog } from '@/features/bookings/components/CancelBookingDialog'
import { getBookingErrorMessage } from '@/features/bookings/lib/bookingErrors'
import { bookingStatusOptions } from '@/features/bookings/lib/bookingLabels'
import {
  canCustomerCancel,
  formatBookingDate,
  formatBookingDateTime,
  formatBookingTime,
  formatMoney,
  todayInDhaka,
} from '@/features/bookings/lib/bookingMath'
import { fetchCustomerBookings } from '@/features/bookings/services/bookingService'
import type { Booking, BookingStatus } from '@/features/bookings/types'
import { PaymentStatusBadge } from '@/features/finance/components/PaymentStatusBadge'
import { formatPercentage } from '@/features/finance/lib/money'
import { cn } from '@/lib/utils'

type StatusFilter = 'all' | BookingStatus

const statusFilterOptions: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'All' },
  ...bookingStatusOptions,
]

function BookingCard({
  booking,
  onCancel,
}: {
  booking: Booking
  onCancel: (booking: Booking) => void
}) {
  const cancellable = canCustomerCancel(booking)

  return (
    <Card className="p-4 shadow-soft sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <BookingVehicleThumb
          imageUrl={booking.vehicleImageUrl}
          className="h-20 w-full sm:w-28"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`/dashboard/bookings/${booking.id}`}
              className="text-base font-semibold hover:text-accent hover:underline"
            >
              {booking.vehicleName}
            </Link>
            <BookingStatusBadge status={booking.status} />
            <PaymentStatusBadge status={booking.paymentStatus} />
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {booking.shopName}
            {booking.shopCity ? ` · ${booking.shopCity}` : ''}
          </p>
          <p className="mt-1.5 text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            {booking.bookingReference}
          </p>
          <dl className="mt-2 grid gap-x-4 gap-y-1 text-xs text-muted-foreground sm:grid-cols-2">
            <div>
              <dt className="sr-only">Pickup</dt>
              <dd>
                <span className="font-medium text-foreground">Pickup:</span>{' '}
                {formatBookingDate(booking.pickupDate)} ·{' '}
                {formatBookingTime(booking.pickupTime)}
              </dd>
            </div>
            <div>
              <dt className="sr-only">Return</dt>
              <dd>
                <span className="font-medium text-foreground">Return:</span>{' '}
                {formatBookingDate(booking.returnDate)}
                {booking.returnTime ? ` · ${formatBookingTime(booking.returnTime)}` : ''}
              </dd>
            </div>
            <div>
              <dt className="sr-only">Duration</dt>
              <dd>
                <span className="font-medium text-foreground">Duration:</span>{' '}
                {booking.rentalDuration} {booking.rentalDuration === 1 ? 'day' : 'days'}
              </dd>
            </div>
            <div>
              <dt className="sr-only">Estimated rent</dt>
              <dd>
                <span className="font-medium text-foreground">Estimate:</span>{' '}
                {formatMoney(booking.estimatedRentalPrice)}
              </dd>
            </div>
            <div>
              <dt className="sr-only">Advance</dt>
              <dd>
                <span className="font-medium text-foreground">Advance:</span>{' '}
                {formatMoney(booking.advanceAmount)} (
                {formatPercentage(booking.advancePercentage)})
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="sr-only">Last updated</dt>
              <dd className="text-[0.68rem]">
                Last updated {formatBookingDateTime(booking.updatedAt)}
              </dd>
            </div>
          </dl>
        </div>
        <div className="flex flex-wrap gap-2 sm:flex-col sm:items-stretch">
          <Link
            to={`/dashboard/bookings/${booking.id}`}
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
          >
            View booking details
          </Link>
          {cancellable && (
            <Button
              variant="ghost"
              size="sm"
              className="text-red-700 hover:bg-red-50 hover:text-red-800"
              onClick={() => onCancel(booking)}
            >
              Cancel request
            </Button>
          )}
        </div>
      </div>
    </Card>
  )
}

function ListSkeleton() {
  return (
    <div className="mt-4 space-y-3">
      {[0, 1, 2].map((row) => (
        <Card key={row} className="flex items-center gap-4 p-5">
          <Skeleton className="h-20 w-28 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-3 w-60 max-w-full" />
          </div>
        </Card>
      ))}
    </div>
  )
}

export default function CustomerBookingsPage() {
  const { user } = useAuth()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [cancelling, setCancelling] = useState<Booking | null>(null)

  const bookingsQuery = useQuery({
    queryKey: ['customer-bookings', user?.id],
    queryFn: () => fetchCustomerBookings(user!.id),
    enabled: Boolean(user),
  })

  const bookings = useMemo(() => bookingsQuery.data ?? [], [bookingsQuery.data])

  const counts = useMemo(() => {
    const next: Record<StatusFilter, number> = {
      all: bookings.length,
      pending: 0,
      confirmed: 0,
      rejected: 0,
      cancelled: 0,
      completed: 0,
    }
    for (const booking of bookings) {
      next[booking.status] += 1
    }
    return next
  }, [bookings])

  const today = todayInDhaka()
  const upcomingCount = bookings.filter(
    (booking) => booking.status === 'confirmed' && booking.pickupDate >= today,
  ).length
  const completedCount = counts.completed

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return bookings.filter((booking) => {
      if (statusFilter !== 'all' && booking.status !== statusFilter) return false
      if (!term) return true
      return [booking.bookingReference, booking.vehicleName, booking.shopName].some((value) =>
        value.toLowerCase().includes(term),
      )
    })
  }, [bookings, statusFilter, search])

  const hasFilters = search.trim().length > 0 || statusFilter !== 'all'

  function clearFilters() {
    setSearch('')
    setStatusFilter('all')
  }

  return (
    <div>
      <Reveal>
        <PageHeading
          size="compact"
          eyebrow="Bookings"
          title="Your bookings"
          description="Every rental request you send to a shop, with the shop's response and your trip details."
        />
      </Reveal>

      <div className="mt-8 grid gap-5 sm:grid-cols-3">
        <Reveal delay={80}>
          <StatTile
            label="Pending requests"
            hint="Waiting for a shop response"
            icon={Clock3}
            tone="amber"
            value={counts.pending}
          />
        </Reveal>
        <Reveal delay={150}>
          <StatTile
            label="Upcoming rides"
            hint="Confirmed with pickup ahead"
            icon={CalendarCheck2}
            tone="emerald"
            value={upcomingCount}
          />
        </Reveal>
        <Reveal delay={220}>
          <StatTile
            label="Completed trips"
            hint="Marked complete by shops"
            icon={CalendarDays}
            tone="primary"
            value={completedCount}
          />
        </Reveal>
      </div>

      {bookings.length > 0 && (
        <>
          <div className="mt-8">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by booking reference, ride or shop"
                aria-label="Search bookings by reference, vehicle or shop"
                className="pl-10"
              />
            </div>
          </div>

          <div
            className="mt-4 flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Filter bookings by status"
          >
            {statusFilterOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={statusFilter === option.value}
                onClick={() => setStatusFilter(option.value)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                  statusFilter === option.value
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card text-muted-foreground hover:border-primary/25 hover:text-foreground',
                )}
              >
                {option.label}
                <span
                  className={cn(
                    'rounded-full px-1.5 text-[0.62rem]',
                    statusFilter === option.value
                      ? 'bg-primary-foreground/15 text-primary-foreground'
                      : 'bg-muted text-muted-foreground',
                  )}
                >
                  {counts[option.value]}
                </span>
              </button>
            ))}
          </div>
        </>
      )}

      {bookingsQuery.isLoading && <ListSkeleton />}

      {bookingsQuery.isError && (
        <div className="mt-6">
          <FormAlert tone="error" title="Could not load your bookings">
            {getBookingErrorMessage(bookingsQuery.error)}
          </FormAlert>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => void bookingsQuery.refetch()}
          >
            Try again
          </Button>
        </div>
      )}

      {!bookingsQuery.isLoading && !bookingsQuery.isError && bookings.length === 0 && (
        <EmptyStateCard
          icon={CalendarDays}
          title="No bookings yet"
          description="Find a bike or scooter from a local shop and send your first rental request. Shop responses and trip details appear here."
          className="mt-8"
        >
          <Link to="/vehicles" className={buttonVariants()}>
            Explore rides
          </Link>
        </EmptyStateCard>
      )}

      {bookings.length > 0 && filtered.length === 0 && (
        <EmptyStateCard
          icon={Search}
          title="No bookings match these filters"
          description="Try another search term or status."
          className="mt-6"
        >
          <Button variant="outline" onClick={clearFilters}>
            Clear filters
          </Button>
        </EmptyStateCard>
      )}

      {filtered.length > 0 && (
        <>
          <p className="mt-6 text-xs text-muted-foreground">
            Showing {filtered.length} of {bookings.length}{' '}
            {bookings.length === 1 ? 'booking' : 'bookings'}
            {hasFilters ? ' matching your filters' : ''}
          </p>
          <div className="mt-3 space-y-3">
            {filtered.map((booking) => (
              <BookingCard key={booking.id} booking={booking} onCancel={setCancelling} />
            ))}
          </div>
        </>
      )}

      {bookings.length > 0 && (
        <InfoNote className="mt-6">
          Estimates and advance amounts are fixed from the shop's policy when you send a
          request. Payment status is tracked separately and never confirms a rental on its own —
          RideLocal does not collect payments online.
        </InfoNote>
      )}

      <CancelBookingDialog booking={cancelling} onClose={() => setCancelling(null)} />
    </div>
  )
}
