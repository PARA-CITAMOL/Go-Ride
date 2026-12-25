import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  CalendarCheck2,
  CalendarDays,
  CircleCheck,
  Clock3,
  Motorbike,
  Settings,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { EmptyStateCard } from '@/components/common/EmptyStateCard'
import { PageHeading } from '@/components/common/PageHeading'
import { StatTile } from '@/components/common/StatTile'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { UserAvatar } from '@/features/auth/components/UserAvatar'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { BookingStatusBadge } from '@/features/bookings/components/BookingStatusBadge'
import { BookingVehicleThumb } from '@/features/bookings/components/BookingVehicleThumb'
import { getBookingErrorMessage } from '@/features/bookings/lib/bookingErrors'
import {
  formatBookingDate,
  formatMoney,
  todayInDhaka,
} from '@/features/bookings/lib/bookingMath'
import { fetchCustomerBookings } from '@/features/bookings/services/bookingService'
import type { Booking } from '@/features/bookings/types'

const quickLinks = [
  { label: 'My bookings', to: '/dashboard/bookings', hint: 'Track requests and shop responses' },
  { label: 'Explore rides', to: '/vehicles', hint: 'Browse bikes and scooters' },
  { label: 'My profile', to: '/dashboard/profile', hint: 'Update name, phone and photo' },
  { label: 'Account settings', to: '/dashboard/settings', hint: 'Password and session' },
]

function formatUpdated(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function formatMonthYear(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Recently'
  return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(date)
}

function BookingRow({ booking, showUpdated = false }: { booking: Booking; showUpdated?: boolean }) {
  return (
    <li>
      <Link
        to={`/dashboard/bookings/${booking.id}`}
        className="group -mx-2 flex items-start gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-muted/60"
      >
        <BookingVehicleThumb imageUrl={booking.vehicleImageUrl} className="size-12" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate text-sm font-semibold transition-colors group-hover:text-primary">
              {booking.vehicleName}
            </span>
            <BookingStatusBadge status={booking.status} />
          </div>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {booking.shopName}
            {booking.shopCity ? ` · ${booking.shopCity}` : ''}
          </p>
          <p className="mt-1 truncate text-xs text-muted-foreground">
            {showUpdated ? (
              <>Updated {formatUpdated(booking.updatedAt)}</>
            ) : (
              <>
                Pickup {formatBookingDate(booking.pickupDate)} ·{' '}
                {formatMoney(booking.estimatedRentalPrice)} estimate
              </>
            )}
          </p>
        </div>
        <ArrowRight
          className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform duration-300 group-hover:translate-x-0.5 group-hover:text-primary"
          aria-hidden="true"
        />
      </Link>
    </li>
  )
}

function SectionCard({
  title,
  description,
  count,
  to,
  linkLabel,
  emptyTitle,
  emptyDescription,
  children,
}: {
  title: ReactNode
  description: string
  count: number
  to?: string
  linkLabel?: string
  emptyTitle: string
  emptyDescription: string
  children?: ReactNode
}) {
  return (
    <Card className="h-full p-6 shadow-soft sm:p-7">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            {title}
            <Badge variant="outline">{count}</Badge>
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">{description}</p>
        </div>
        {to && linkLabel && count > 0 && (
          <Link
            to={to}
            className="shrink-0 text-xs font-semibold text-primary underline-offset-4 hover:underline"
          >
            {linkLabel}
          </Link>
        )}
      </div>
      {count > 0 ? (
        <ul className="mt-3 divide-y divide-border/70">{children}</ul>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-5">
          <p className="text-sm font-medium">{emptyTitle}</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{emptyDescription}</p>
        </div>
      )}
    </Card>
  )
}

function OverviewSkeleton() {
  return (
    <div className="mt-8 space-y-4" aria-hidden="true">
      <Card className="flex items-center gap-4 p-5">
        <Skeleton className="size-14 rounded-full" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-44" />
          <Skeleton className="h-3 w-60 max-w-full" />
        </div>
      </Card>
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <Card key={item} className="space-y-3 p-5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-8 w-12" />
            <Skeleton className="h-3 w-32" />
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {[0, 1].map((item) => (
          <Card key={item} className="space-y-3 p-5">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
          </Card>
        ))}
      </div>
    </div>
  )
}

export default function CustomerOverviewPage() {
  const { profile, user } = useAuth()
  const firstName = profile?.fullName.trim().split(/\s+/)[0] ?? ''

  const bookingsQuery = useQuery({
    queryKey: ['customer-bookings', user?.id],
    queryFn: () => fetchCustomerBookings(user!.id),
    enabled: Boolean(user),
  })

  const bookings = bookingsQuery.data ?? []
  const today = todayInDhaka()

  const pendingBookings = bookings.filter((booking) => booking.status === 'pending')
  const upcomingBookings = bookings
    .filter((booking) => booking.status === 'confirmed' && booking.pickupDate >= today)
    .sort((a, b) => a.pickupDate.localeCompare(b.pickupDate))
  const completedCount = bookings.filter((booking) => booking.status === 'completed').length
  const recentActivity = [...bookings]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 5)

  return (
    <div>
      <PageHeading
        size="compact"
        eyebrow="Customer overview"
        title={firstName ? `Welcome back, ${firstName}` : 'Welcome to your travel hub'}
        description="Track rental requests, shop responses and completed trips — all from real account data."
      />

      {bookingsQuery.isLoading && (
        <>
          <span className="sr-only" role="status">
            Loading your dashboard
          </span>
          <OverviewSkeleton />
        </>
      )}

      {bookingsQuery.isError && (
        <div className="mt-8">
          <FormAlert tone="error" title="Could not load your dashboard">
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

      {!bookingsQuery.isLoading && !bookingsQuery.isError && (
        <>
          {profile && (
            <Card className="mt-8 flex flex-col gap-4 p-5 shadow-soft sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <div className="flex min-w-0 items-center gap-4">
                <UserAvatar
                  src={profile.avatarUrl}
                  name={profile.fullName}
                  email={profile.email}
                  className="size-16 ring-4 ring-sand/60"
                />
                <div className="min-w-0">
                  <p className="truncate text-base font-semibold">
                    {profile.fullName || 'Traveler account'}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{profile.email}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    <Badge variant="sand">Customer</Badge>
                    <Badge variant="outline">
                      Member since {formatMonthYear(profile.createdAt)}
                    </Badge>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  to="/dashboard/profile"
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                >
                  View profile
                </Link>
                <Link
                  to="/dashboard/settings"
                  className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                >
                  <Settings aria-hidden="true" />
                  Settings
                </Link>
              </div>
            </Card>
          )}

          <div className="mt-5 grid gap-5 sm:grid-cols-3">
            <StatTile
              label="Upcoming rides"
              hint="Confirmed with pickup ahead"
              icon={CalendarCheck2}
              tone="emerald"
              value={upcomingBookings.length}
            />
            <StatTile
              label="Pending requests"
              hint="Waiting for a shop response"
              icon={Clock3}
              tone="amber"
              value={pendingBookings.length}
            />
            <StatTile
              label="Completed trips"
              hint="Marked complete by shops"
              icon={CircleCheck}
              tone="primary"
              value={completedCount}
            />
          </div>

          {bookings.length === 0 ? (
            <EmptyStateCard
              icon={Motorbike}
              title="No booking activity yet"
              description="Find a bike or scooter from a local shop and send your first rental request. Pending requests, shop responses and trip history will appear here."
              className="mt-6"
            >
              <Link to="/vehicles" className={buttonVariants()}>
                Explore rides
              </Link>
              <Link
                to="/how-it-works"
                className={buttonVariants({ variant: 'outline' })}
              >
                How booking works
              </Link>
            </EmptyStateCard>
          ) : (
            <div className="mt-5 grid gap-5 lg:grid-cols-2">
              <SectionCard
                title={
                  <>
                    <Clock3 className="size-4 text-accent" aria-hidden="true" />
                    Pending requests
                  </>
                }
                description="Sent to shops, waiting for a response."
                count={pendingBookings.length}
                to="/dashboard/bookings"
                linkLabel="View all"
                emptyTitle="No pending requests"
                emptyDescription="Requests you send appear here until the shop confirms or declines."
              >
                {pendingBookings.slice(0, 3).map((booking) => (
                  <BookingRow key={booking.id} booking={booking} />
                ))}
              </SectionCard>

              <SectionCard
                title={
                  <>
                    <CalendarCheck2 className="size-4 text-emerald-600" aria-hidden="true" />
                    Confirmed bookings
                  </>
                }
                description="Confirmed by the shop with pickup ahead."
                count={upcomingBookings.length}
                to="/dashboard/bookings"
                linkLabel="View all"
                emptyTitle="No confirmed rides ahead"
                emptyDescription="When a shop confirms your request, the trip shows up here."
              >
                {upcomingBookings.slice(0, 3).map((booking) => (
                  <BookingRow key={booking.id} booking={booking} />
                ))}
              </SectionCard>

              <SectionCard
                title={
                  <>
                    <CalendarDays className="size-4 text-primary/70" aria-hidden="true" />
                    Recent activity
                  </>
                }
                description="Your latest booking updates, newest first."
                count={recentActivity.length}
                to="/dashboard/bookings"
                linkLabel="All bookings"
                emptyTitle="No booking updates yet"
                emptyDescription="Status changes on your requests appear here as soon as they happen."
              >
                {recentActivity.map((booking) => (
                  <BookingRow key={booking.id} booking={booking} showUpdated />
                ))}
              </SectionCard>

              <Card className="h-full p-5 shadow-soft sm:p-6">
                <h2 className="text-sm font-semibold">Quick navigation</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Jump straight to the page you need.
                </p>
                <ul className="mt-3 divide-y divide-border/70">
                  {quickLinks.map((link) => (
                    <li key={link.to}>
                      <Link
                        to={link.to}
                        className="group -mx-2 flex items-center justify-between gap-4 rounded-lg px-2 py-3 text-sm transition-colors hover:bg-muted/60"
                      >
                        <span>
                          <span className="font-medium text-foreground transition-colors group-hover:text-primary">
                            {link.label}
                          </span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">
                            {link.hint}
                          </span>
                        </span>
                        <ArrowRight
                          className="size-4 shrink-0 text-muted-foreground transition-transform duration-300 group-hover:translate-x-1 group-hover:text-primary"
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  ))}
                  <li>
                    <Link
                      to="/shops"
                      className="group -mx-2 flex items-center justify-between gap-4 rounded-lg px-2 py-3 text-sm transition-colors hover:bg-muted/60"
                    >
                      <span>
                        <span className="font-medium text-foreground transition-colors group-hover:text-primary">
                          Rental shops
                        </span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">
                          Browse verified local partners
                        </span>
                      </span>
                      <ArrowRight
                        className="size-4 shrink-0 text-muted-foreground transition-transform duration-300 group-hover:translate-x-1 group-hover:text-primary"
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                </ul>
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  )
}
