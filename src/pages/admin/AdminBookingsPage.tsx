import { useQuery } from '@tanstack/react-query'
import {
  Ban,
  CalendarCheck2,
  CircleCheckBig,
  ClipboardList,
  Clock3,
  Search,
  XCircle,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { EmptyStateCard } from '@/components/common/EmptyStateCard'
import { PageHeading } from '@/components/common/PageHeading'
import { InfoNote } from '@/components/common/InfoNote'
import { Reveal } from '@/components/common/Reveal'
import { StatTile } from '@/components/common/StatTile'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { AdminBookingDetailDialog } from '@/features/bookings/components/AdminBookingDetailDialog'
import { BookingStatusBadge } from '@/features/bookings/components/BookingStatusBadge'
import { PaymentStatusBadge } from '@/features/finance/components/PaymentStatusBadge'
import { getBookingErrorMessage } from '@/features/bookings/lib/bookingErrors'
import { bookingStatusOptions } from '@/features/bookings/lib/bookingLabels'
import {
  formatBookingDate,
  formatBookingDateTime,
  formatMoney,
} from '@/features/bookings/lib/bookingMath'
import { fetchBookingsForAdmin } from '@/features/bookings/services/bookingService'
import type { Booking, BookingStatus } from '@/features/bookings/types'
import { cn } from '@/lib/utils'

type StatusFilter = 'all' | BookingStatus

const statusFilterOptions: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'All' },
  ...bookingStatusOptions,
]

function isValidBookingStatus(value: string | null): value is BookingStatus {
  return (
    value === 'pending' ||
    value === 'confirmed' ||
    value === 'rejected' ||
    value === 'cancelled' ||
    value === 'completed'
  )
}

function ListSkeleton() {
  return (
    <Card className="mt-4 divide-y divide-border">
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex items-center gap-4 p-5">
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-64 max-w-full" />
            <Skeleton className="h-3 w-32" />
          </div>
          <Skeleton className="hidden h-8 w-24 rounded-full sm:block" />
        </div>
      ))}
    </Card>
  )
}

export default function AdminBookingsPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(() => {
    const value = searchParams.get('status')
    return isValidBookingStatus(value) ? value : 'all'
  })
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [selected, setSelected] = useState<Booking | null>(null)

  function syncParams(next: { q?: string; status?: StatusFilter }) {
    const params = new URLSearchParams(searchParams)
    const q = next.q ?? search
    const status = next.status ?? statusFilter
    if (q.trim()) params.set('q', q.trim())
    else params.delete('q')
    if (status !== 'all') params.set('status', status)
    else params.delete('status')
    setSearchParams(params, { replace: true })
  }

  function changeSearch(value: string) {
    setSearch(value)
    syncParams({ q: value })
  }

  function changeStatus(value: StatusFilter) {
    setStatusFilter(value)
    syncParams({ status: value })
  }

  const bookingsQuery = useQuery({
    queryKey: ['admin-bookings'],
    queryFn: fetchBookingsForAdmin,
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

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return bookings.filter((booking) => {
      if (statusFilter !== 'all' && booking.status !== statusFilter) return false
      if (dateFrom && booking.pickupDate < dateFrom) return false
      if (dateTo && booking.pickupDate > dateTo) return false
      if (!term) return true
      return [
        booking.bookingReference,
        booking.customerName,
        booking.customerEmail,
        booking.customerPhone,
        booking.shopName,
        booking.vehicleName,
      ].some((value) => value.toLowerCase().includes(term))
    })
  }, [bookings, statusFilter, dateFrom, dateTo, search])

  const hasFilters =
    search.trim().length > 0 ||
    statusFilter !== 'all' ||
    dateFrom !== '' ||
    dateTo !== ''

  function clearFilters() {
    setSearch('')
    setStatusFilter('all')
    setDateFrom('')
    setDateTo('')
    const params = new URLSearchParams(searchParams)
    params.delete('q')
    params.delete('status')
    setSearchParams(params, { replace: true })
  }

  return (
    <div>
      <Reveal>
        <PageHeading
          size="compact"
          eyebrow="Bookings"
          title="Booking monitor"
          description="Read-only view of every booking request, shop response and cancellation across the marketplace."
        />
      </Reveal>

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Reveal delay={70}>
          <StatTile
            label="Total bookings"
            hint="All rental requests"
            icon={ClipboardList}
            tone="primary"
            value={counts.all}
          />
        </Reveal>
        <Reveal delay={140}>
          <StatTile
            label="Pending"
            hint="Awaiting shop response"
            icon={Clock3}
            tone="amber"
            value={counts.pending}
          />
        </Reveal>
        <Reveal delay={210}>
          <StatTile
            label="Confirmed"
            hint="Active rentals"
            icon={CalendarCheck2}
            tone="emerald"
            value={counts.confirmed}
          />
        </Reveal>
        <Reveal delay={280}>
          <StatTile
            label="Completed"
            hint="Finished rentals"
            icon={CircleCheckBig}
            tone="teal"
            value={counts.completed}
          />
        </Reveal>
        <Reveal delay={350}>
          <StatTile
            label="Declined"
            hint="Rejected by shops"
            icon={XCircle}
            tone="rose"
            value={counts.rejected}
          />
        </Reveal>
        <Reveal delay={420}>
          <StatTile
            label="Cancelled"
            hint="Withdrawn requests"
            icon={Ban}
            tone="sky"
            value={counts.cancelled}
          />
        </Reveal>
      </div>

      {bookings.length > 0 && (
        <>
          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            <div className="relative sm:col-span-3 lg:col-span-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={search}
                onChange={(event) => changeSearch(event.target.value)}
                placeholder="Search reference, customer, shop or ride"
                aria-label="Search bookings by reference, customer, shop or vehicle"
                className="pl-10"
              />
            </div>
            <div>
              <label htmlFor="admin-booking-from" className="sr-only">
                Pickup on or after
              </label>
              <Input
                id="admin-booking-from"
                type="date"
                value={dateFrom}
                onChange={(event) => setDateFrom(event.target.value)}
                aria-label="Only show pickups on or after this date"
              />
            </div>
            <div>
              <label htmlFor="admin-booking-to" className="sr-only">
                Pickup on or before
              </label>
              <Input
                id="admin-booking-to"
                type="date"
                value={dateTo}
                onChange={(event) => setDateTo(event.target.value)}
                aria-label="Only show pickups on or before this date"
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
                onClick={() => changeStatus(option.value)}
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
          <FormAlert tone="error" title="Could not load bookings">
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
          title="No bookings to monitor"
          description="When travelers send rental requests, they appear here with status, pricing and shop responses."
          className="mt-8"
        />
      )}

      {bookings.length > 0 && filtered.length === 0 && (
        <EmptyStateCard
          icon={Search}
          title="No bookings match these filters"
          description="Try another search term, status or pickup date range."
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

          <Card className="mt-3 hidden overflow-hidden lg:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-sand/40 text-[0.62rem] uppercase tracking-[0.16em] text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">
                    Reference
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Customer
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Ride & shop
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Pickup
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Estimate
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">
                    Details
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((booking) => (
                  <tr key={booking.id} className="transition-colors hover:bg-sand/25">
                    <td className="px-5 py-4">
                      <p className="font-semibold">{booking.bookingReference}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {formatBookingDateTime(booking.createdAt)}
                      </p>
                    </td>
                    <td className="px-4 py-4">
                      <p className="text-sm font-medium">{booking.customerName}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {booking.customerPhone}
                      </p>
                    </td>
                    <td className="px-4 py-4">
                      <p className="text-sm">{booking.vehicleName}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {booking.shopName}
                      </p>
                    </td>
                    <td className="px-4 py-4 text-xs text-muted-foreground">
                      {formatBookingDate(booking.pickupDate)}
                      <span className="block">to {formatBookingDate(booking.returnDate)}</span>
                    </td>
                    <td className="px-4 py-4 text-sm font-semibold">
                      {formatMoney(booking.estimatedRentalPrice)}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col items-start gap-1.5">
                        <BookingStatusBadge status={booking.status} />
                        <PaymentStatusBadge status={booking.paymentStatus} />
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSelected(booking)}
                      >
                        View
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <div className="mt-3 space-y-3 lg:hidden">
            {filtered.map((booking) => (
              <Card key={booking.id} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold">{booking.bookingReference}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <BookingStatusBadge status={booking.status} />
                    <PaymentStatusBadge status={booking.paymentStatus} />
                  </div>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {booking.vehicleName} · {booking.shopName}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {booking.customerName} · {booking.customerPhone}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatBookingDate(booking.pickupDate)} →{' '}
                  {formatBookingDate(booking.returnDate)} · {booking.rentalDuration} days
                </p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">
                    {formatMoney(booking.estimatedRentalPrice)}
                  </span>
                  <Button size="sm" variant="outline" onClick={() => setSelected(booking)}>
                    View details
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      <InfoNote className="mt-6">
        Admins can review all bookings and their history. Status, pricing and customer details
        are managed by the customer and the owning shop.
      </InfoNote>

      <AdminBookingDetailDialog booking={selected} onClose={() => setSelected(null)} />
    </div>
  )
}
