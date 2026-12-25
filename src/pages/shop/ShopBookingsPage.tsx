import { useQuery } from '@tanstack/react-query'
import {
  CalendarCheck2,
  ClipboardList,
  Clock3,
  CircleCheckBig,
  Search,
  Store,
} from 'lucide-react'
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
import { Select } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { BookingStatusBadge } from '@/features/bookings/components/BookingStatusBadge'
import { PaymentStatusBadge } from '@/features/finance/components/PaymentStatusBadge'
import { BookingVehicleThumb } from '@/features/bookings/components/BookingVehicleThumb'
import { ShopBookingActionDialog } from '@/features/bookings/components/ShopBookingActionDialog'
import type { ShopBookingAction } from '@/features/bookings/components/ShopBookingActionDialog'
import { getBookingErrorMessage } from '@/features/bookings/lib/bookingErrors'
import { bookingStatusOptions } from '@/features/bookings/lib/bookingLabels'
import {
  bookingWindowsOverlap,
  canShopComplete,
  formatBookingDate,
  formatBookingTime,
  formatMoney,
} from '@/features/bookings/lib/bookingMath'
import { fetchShopBookings } from '@/features/bookings/services/bookingService'
import type { Booking, BookingStatus } from '@/features/bookings/types'
import { cn } from '@/lib/utils'

type StatusFilter = 'all' | BookingStatus

const statusFilterOptions: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'All' },
  ...bookingStatusOptions,
]

interface ConflictInfo {
  confirmedRefs: string[]
  pendingRefs: string[]
}

function RowActions({
  booking,
  confirmedConflict,
  onAction,
}: {
  booking: Booking
  confirmedConflict: boolean
  onAction: (booking: Booking, action: ShopBookingAction) => void
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link
        to={`/shop/bookings/${booking.id}`}
        className={buttonVariants({ variant: 'outline', size: 'sm' })}
      >
        Manage
      </Link>
      {booking.status === 'pending' && (
        <>
          <Button
            size="sm"
            onClick={() => onAction(booking, 'confirm')}
            disabled={confirmedConflict}
            title={
              confirmedConflict
                ? 'This vehicle already has a confirmed or completed booking that overlaps these dates.'
                : undefined
            }
          >
            Accept
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="text-red-700 hover:bg-red-50 hover:text-red-800"
            onClick={() => onAction(booking, 'reject')}
          >
            Decline
          </Button>
        </>
      )}
      {canShopComplete(booking) && (
        <Button size="sm" variant="outline" onClick={() => onAction(booking, 'complete')}>
          Mark completed
        </Button>
      )}
    </div>
  )
}

function ConflictNote({ info }: { info: ConflictInfo | undefined }) {
  if (!info) return null
  if (info.confirmedRefs.length > 0) {
    return (
      <p className="mt-1 rounded-md bg-red-50 px-2 py-1 text-[0.65rem] font-medium leading-snug text-red-700">
        Overlaps confirmed or completed {info.confirmedRefs.join(', ')} — decline or choose
        other dates.
      </p>
    )
  }
  if (info.pendingRefs.length > 0) {
    return (
      <p className="mt-1 rounded-md bg-amber-50 px-2 py-1 text-[0.65rem] font-medium leading-snug text-amber-800">
        Another pending request covers these dates ({info.pendingRefs.join(', ')}). Only one can
        be confirmed.
      </p>
    )
  }
  return null
}

function ListSkeleton() {
  return (
    <div className="mt-4 space-y-3">
      {[0, 1, 2].map((row) => (
        <Card key={row} className="flex items-center gap-4 p-5">
          <Skeleton className="h-12 w-16 shrink-0 rounded-xl" />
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

export default function ShopBookingsPage() {
  const { shops } = useAuth()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [vehicleFilter, setVehicleFilter] = useState('all')
  const [dateFrom, setDateFrom] = useState('')
  const [dialog, setDialog] = useState<{
    booking: Booking
    action: ShopBookingAction
  } | null>(null)

  const approvedAccess = shops.find(
    (access) => access.shop.verificationStatus === 'approved',
  )
  const shop = approvedAccess?.shop ?? null

  const bookingsQuery = useQuery({
    queryKey: ['shop-bookings', shop?.id],
    queryFn: () => fetchShopBookings(shop?.id ?? ''),
    enabled: Boolean(shop?.id),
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

  const vehicleOptions = useMemo(() => {
    const map = new Map<string, string>()
    for (const booking of bookings) {
      if (booking.vehicleId) map.set(booking.vehicleId, booking.vehicleName)
    }
    return [...map.entries()].map(([id, name]) => ({ id, name }))
  }, [bookings])

  const conflicts = useMemo(() => {
    const map = new Map<string, ConflictInfo>()
    const active = bookings.filter(
      (booking) =>
        booking.status === 'pending' ||
        booking.status === 'confirmed' ||
        booking.status === 'completed',
    )
    for (const booking of bookings) {
      if (booking.status !== 'pending') continue
      const overlapping = active.filter(
        (other) =>
          other.id !== booking.id &&
          other.vehicleId === booking.vehicleId &&
          bookingWindowsOverlap(booking, other),
      )
      map.set(booking.id, {
        confirmedRefs: overlapping
          .filter(
            (other) => other.status === 'confirmed' || other.status === 'completed',
          )
          .map((other) => other.bookingReference),
        pendingRefs: overlapping
          .filter((other) => other.status === 'pending')
          .map((other) => other.bookingReference),
      })
    }
    return map
  }, [bookings])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return bookings.filter((booking) => {
      if (statusFilter !== 'all' && booking.status !== statusFilter) return false
      if (vehicleFilter !== 'all' && booking.vehicleId !== vehicleFilter) return false
      if (dateFrom && booking.pickupDate < dateFrom) return false
      if (!term) return true
      return [
        booking.bookingReference,
        booking.customerName,
        booking.vehicleName,
        booking.customerPhone,
      ].some((value) => value.toLowerCase().includes(term))
    })
  }, [bookings, statusFilter, vehicleFilter, dateFrom, search])

  const hasFilters =
    search.trim().length > 0 ||
    statusFilter !== 'all' ||
    vehicleFilter !== 'all' ||
    dateFrom !== ''

  function clearFilters() {
    setSearch('')
    setStatusFilter('all')
    setVehicleFilter('all')
    setDateFrom('')
  }

  if (!shop) {
    return (
      <EmptyStateCard
        icon={Store}
        title="No approved shop linked to this account"
        description="Booking management unlocks after a RideLocal admin approves your rental shop."
      >
        <Link to="/shop/dashboard" className={buttonVariants()}>
          Back to shop overview
        </Link>
      </EmptyStateCard>
    )
  }

  return (
    <div>
      <Reveal>
        <PageHeading
          size="compact"
          eyebrow="Bookings"
          title="Booking requests"
          description="Review traveler requests, confirm availability and keep active rentals organized."
        />
      </Reveal>

      <div className="mt-8 grid gap-5 sm:grid-cols-3">
        <Reveal delay={80}>
          <StatTile
            label="New requests"
            hint="Waiting for your response"
            icon={Clock3}
            tone="amber"
            value={counts.pending}
          />
        </Reveal>
        <Reveal delay={150}>
          <StatTile
            label="Confirmed"
            hint="Reserved rides"
            icon={CalendarCheck2}
            tone="emerald"
            value={counts.confirmed}
          />
        </Reveal>
        <Reveal delay={220}>
          <StatTile
            label="Completed"
            hint="Finished rentals"
            icon={CircleCheckBig}
            tone="teal"
            value={counts.completed}
          />
        </Reveal>
      </div>

      {bookings.length > 0 && (
        <>
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_12rem_11rem]">
            <div className="relative sm:col-span-2 lg:col-span-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search reference, customer or ride"
                aria-label="Search bookings by reference, customer or vehicle"
                className="pl-10"
              />
            </div>
            <div>
              <label htmlFor="shop-booking-vehicle" className="sr-only">
                Filter by vehicle
              </label>
              <Select
                id="shop-booking-vehicle"
                value={vehicleFilter}
                onChange={(event) => setVehicleFilter(event.target.value)}
              >
                <option value="all">All vehicles</option>
                {vehicleOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.name}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <label htmlFor="shop-booking-date" className="sr-only">
                Pickup on or after
              </label>
              <Input
                id="shop-booking-date"
                type="date"
                value={dateFrom}
                onChange={(event) => setDateFrom(event.target.value)}
                aria-label="Only show pickups on or after this date"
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
          <FormAlert tone="error" title="Could not load booking requests">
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
          icon={ClipboardList}
          title="No booking requests yet"
          description="When travelers request your vehicles, each request appears here with dates, rider details and an estimate. Keep published listings up to date to receive requests."
          className="mt-8"
        >
          <Link to="/shop/vehicles" className={buttonVariants()}>
            Review your inventory
          </Link>
        </EmptyStateCard>
      )}

      {bookings.length > 0 && filtered.length === 0 && (
        <EmptyStateCard
          icon={Search}
          title="No requests match these filters"
          description="Try another search term, vehicle, date or status."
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
            {bookings.length === 1 ? 'request' : 'requests'}
            {hasFilters ? ' matching your filters' : ''}
          </p>

          <Card className="mt-3 hidden overflow-hidden lg:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-sand/40 text-[0.62rem] uppercase tracking-[0.16em] text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">
                    Request
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Customer
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Dates
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Estimate
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((booking) => {
                  const conflict = conflicts.get(booking.id)
                  return (
                    <tr key={booking.id} className="align-top transition-colors hover:bg-sand/25">
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <BookingVehicleThumb
                            imageUrl={booking.vehicleImageUrl}
                            className="h-11 w-14"
                          />
                          <div className="min-w-0">
                            <Link
                              to={`/shop/bookings/${booking.id}`}
                              className="font-semibold hover:text-accent hover:underline"
                            >
                              {booking.vehicleName}
                            </Link>
                            <p className="mt-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                              {booking.bookingReference}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <p className="text-sm font-medium">{booking.customerName}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {booking.customerPhone}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-xs text-muted-foreground">
                        <p>
                          {formatBookingDate(booking.pickupDate)} ·{' '}
                          {formatBookingTime(booking.pickupTime)}
                        </p>
                        <p className="mt-0.5">
                          to {formatBookingDate(booking.returnDate)}
                          {booking.returnTime
                            ? ` · ${formatBookingTime(booking.returnTime)}`
                            : ''}
                        </p>
                        <p className="mt-0.5">{booking.rentalDuration} days</p>
                      </td>
                      <td className="px-4 py-4 text-sm font-semibold">
                        {formatMoney(booking.estimatedRentalPrice)}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-col items-start gap-1.5">
                          <BookingStatusBadge status={booking.status} />
                          <PaymentStatusBadge status={booking.paymentStatus} />
                        </div>
                        {booking.status === 'pending' && <ConflictNote info={conflict} />}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end">
                          <RowActions
                            booking={booking}
                            confirmedConflict={(conflict?.confirmedRefs.length ?? 0) > 0}
                            onAction={(b, action) => setDialog({ booking: b, action })}
                          />
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </Card>

          <div className="mt-3 space-y-3 lg:hidden">
            {filtered.map((booking) => {
              const conflict = conflicts.get(booking.id)
              return (
                <Card key={booking.id} className="p-4">
                  <div className="flex items-start gap-3">
                    <BookingVehicleThumb
                      imageUrl={booking.vehicleImageUrl}
                      className="h-16 w-20"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/shop/bookings/${booking.id}`}
                          className="text-sm font-semibold hover:text-accent hover:underline"
                        >
                          {booking.vehicleName}
                        </Link>
                        <BookingStatusBadge status={booking.status} />
                        <PaymentStatusBadge status={booking.paymentStatus} />
                      </div>
                      <p className="mt-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                        {booking.bookingReference}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {booking.customerName} · {booking.customerPhone}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatBookingDate(booking.pickupDate)} →{' '}
                        {formatBookingDate(booking.returnDate)} · {booking.rentalDuration} days
                      </p>
                      <p className="mt-1 text-sm font-semibold">
                        {formatMoney(booking.estimatedRentalPrice)}
                      </p>
                    </div>
                  </div>
                  {booking.status === 'pending' && (
                    <div className="mt-2">
                      <ConflictNote info={conflict} />
                    </div>
                  )}
                  <div className="mt-3">
                    <RowActions
                      booking={booking}
                      confirmedConflict={(conflict?.confirmedRefs.length ?? 0) > 0}
                      onAction={(b, action) => setDialog({ booking: b, action })}
                    />
                  </div>
                </Card>
              )
            })}
          </div>
        </>
      )}

      <InfoNote className="mt-6">
        Confirming checks the ride's existing bookings, so two overlapping rentals cannot be
        confirmed for the same vehicle. Pending requests are not reservations until you confirm
        them.
      </InfoNote>

      <ShopBookingActionDialog
        booking={dialog?.booking ?? null}
        action={dialog?.action ?? null}
        onClose={() => setDialog(null)}
      />
    </div>
  )
}
