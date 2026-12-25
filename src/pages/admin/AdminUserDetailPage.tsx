import { useQuery } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  ClipboardList,
  Mail,
  Phone,
  Store,
  UserRound,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { EmptyStateCard } from '@/components/common/EmptyStateCard'
import { PageHeading } from '@/components/common/PageHeading'
import { InfoNote } from '@/components/common/InfoNote'
import { Reveal } from '@/components/common/Reveal'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { AdminBookingDetailDialog } from '@/features/bookings/components/AdminBookingDetailDialog'
import { BookingStatusBadge } from '@/features/bookings/components/BookingStatusBadge'
import {
  formatBookingDate,
  formatBookingDateTime,
  formatMoney,
} from '@/features/bookings/lib/bookingMath'
import { bookingStatusOptions } from '@/features/bookings/lib/bookingLabels'
import type { Booking } from '@/features/bookings/types'
import {
  adminRoleLabel,
  fetchAdminUserDetail,
} from '@/features/admin/services/adminService'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { ShopStatusBadge } from '@/features/auth/components/ShopStatusBadge'
import { UserAvatar } from '@/features/auth/components/UserAvatar'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import type { AppRole, ShopMemberRole } from '@/features/auth/types'

const roleBadgeClass: Record<AppRole, string> = {
  customer: '',
  shop_owner: 'border-transparent bg-sand text-primary',
  admin: 'border-transparent bg-primary text-primary-foreground',
}

const memberRoleLabel: Record<ShopMemberRole, string> = {
  owner: 'Owner',
  manager: 'Manager',
  staff: 'Staff',
}

const roleHelp: Record<AppRole, string> = {
  customer: 'Browses rides, sends rental requests and manages their own profile.',
  shop_owner: 'Manages a rental shop, its vehicle listings and incoming bookings.',
  admin: 'Reviews shops and listings and monitors platform activity across RideLocal.',
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function DetailSkeleton() {
  return (
    <div className="mt-8 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
      <div className="space-y-4">
        {[0, 1, 2].map((card) => (
          <Card key={card} className="space-y-3 p-6">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-4/5" />
            <Skeleton className="h-3.5 w-2/3" />
          </Card>
        ))}
      </div>
      <div className="space-y-4">
        {[0, 1].map((card) => (
          <Card key={card} className="space-y-3 p-6">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-3/4" />
          </Card>
        ))}
      </div>
    </div>
  )
}

export default function AdminUserDetailPage() {
  const { userId } = useParams<{ userId: string }>()
  const [selected, setSelected] = useState<Booking | null>(null)

  const userQuery = useQuery({
    queryKey: ['admin-user', userId],
    queryFn: () => fetchAdminUserDetail(userId ?? ''),
    enabled: Boolean(userId),
  })

  if (userQuery.isLoading) {
    return (
      <div>
        <Skeleton className="h-3 w-32" />
        <Skeleton className="mt-4 h-8 w-64 max-w-full" />
        <DetailSkeleton />
      </div>
    )
  }

  if (userQuery.isError) {
    return (
      <div>
        <FormAlert tone="error" title="Could not load this account">
          {getAuthErrorMessage(userQuery.error)}
        </FormAlert>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => void userQuery.refetch()}>
            Try again
          </Button>
          <Link to="/admin/users" className={buttonVariants({ variant: 'ghost' })}>
            Back to users
          </Link>
        </div>
      </div>
    )
  }

  if (!userQuery.data) {
    return (
      <EmptyStateCard
        icon={UserRound}
        title="Account not found"
        description="This account may have been removed, or the link is incorrect."
      >
        <Link to="/admin/users" className={buttonVariants()}>
          Back to users
        </Link>
      </EmptyStateCard>
    )
  }

  const { profile, ownedShops, memberShops, bookings, bookingCounts } = userQuery.data
  const visibleBookings = bookings.slice(0, 20)
  const hasShops = ownedShops.length > 0 || memberShops.length > 0

  return (
    <div>
      <Reveal>
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs">
          <Link
            to="/admin/users"
            className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Users
          </Link>
          <span aria-hidden="true" className="text-border">
            /
          </span>
          <span className="font-medium text-foreground">{profile.fullName || 'Account'}</span>
        </nav>

        <div className="mt-5 flex flex-wrap items-start gap-4">
          <UserAvatar
            src={profile.avatarUrl}
            name={profile.fullName}
            email={profile.email}
            className="size-16 text-lg"
          />
          <div className="min-w-0 flex-1">
            <PageHeading
              size="compact"
              eyebrow="Account review"
              title={profile.fullName || 'Unnamed account'}
              description={profile.email}
            />
          </div>
          <Badge className={roleBadgeClass[profile.role]}>{adminRoleLabel(profile.role)}</Badge>
        </div>
      </Reveal>

      <div className="mt-8 grid gap-4 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-4">
          <Reveal delay={60}>
            <Card className="p-6 shadow-soft">
              <h2 className="text-base font-semibold">Profile information</h2>
              <dl className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    Full name
                  </dt>
                  <dd className="mt-1 text-sm font-medium">{profile.fullName || 'Not set'}</dd>
                </div>
                <div>
                  <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    Role
                  </dt>
                  <dd className="mt-1 text-sm font-medium">{adminRoleLabel(profile.role)}</dd>
                </div>
                <div>
                  <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    Email
                  </dt>
                  <dd className="mt-1 flex items-start gap-1.5 break-all text-sm font-medium">
                    <Mail className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    {profile.email}
                  </dd>
                </div>
                <div>
                  <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    Phone
                  </dt>
                  <dd className="mt-1 flex items-start gap-1.5 text-sm font-medium">
                    <Phone className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    {profile.phone || 'Not added'}
                  </dd>
                </div>
                <div>
                  <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    Registered
                  </dt>
                  <dd className="mt-1 flex items-start gap-1.5 text-sm font-medium">
                    <CalendarDays className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                    {formatDate(profile.createdAt)}
                  </dd>
                </div>
                <div>
                  <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    Profile updated
                  </dt>
                  <dd className="mt-1 text-sm font-medium">
                    {formatBookingDateTime(profile.updatedAt)}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    Account ID
                  </dt>
                  <dd className="mt-1 break-all font-mono text-xs text-muted-foreground">
                    {profile.id}
                  </dd>
                </div>
              </dl>
            </Card>
          </Reveal>

          <Reveal delay={120}>
            <Card className="p-6 shadow-soft">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">Linked shops</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Businesses this account owns or helps manage.
                  </p>
                </div>
                <Badge variant="outline">
                  {ownedShops.length + memberShops.length}
                </Badge>
              </div>

              {!hasShops ? (
                <div className="mt-4 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-5">
                  <p className="text-sm font-medium">No shops linked</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    This account does not own or manage a rental shop yet.
                  </p>
                </div>
              ) : (
                <ul className="mt-4 divide-y divide-border/70">
                  {ownedShops.map((shop) => (
                    <li key={shop.id} className="flex items-start gap-3 py-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-sand text-primary">
                        <Store className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/admin/shops/${shop.id}`}
                            className="truncate text-sm font-semibold hover:text-accent hover:underline"
                          >
                            {shop.name}
                          </Link>
                          <ShopStatusBadge status={shop.verificationStatus} />
                        </div>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          Owner · {[shop.city, shop.region].filter(Boolean).join(', ') || 'No location set'}
                        </p>
                      </div>
                      <ArrowUpRight
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    </li>
                  ))}

                  {memberShops.map((access) => (
                    <li key={access.shop.id} className="flex items-start gap-3 py-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-sand text-primary">
                        <Store className="size-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/admin/shops/${access.shop.id}`}
                            className="truncate text-sm font-semibold hover:text-accent hover:underline"
                          >
                            {access.shop.name}
                          </Link>
                          <ShopStatusBadge status={access.shop.verificationStatus} />
                        </div>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">
                          {memberRoleLabel[access.memberRole]} ·{' '}
                          {[access.shop.city, access.shop.region].filter(Boolean).join(', ') ||
                            'No location set'}
                        </p>
                      </div>
                      <ArrowUpRight
                        className="size-4 shrink-0 text-muted-foreground"
                        aria-hidden="true"
                      />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </Reveal>

          <Reveal delay={180}>
            <Card className="p-6 shadow-soft">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold">Booking history</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Requests this account sent as a customer.
                  </p>
                </div>
                {bookingCounts.total > 0 && (
                  <Link
                    to={`/admin/bookings?q=${encodeURIComponent(profile.email)}`}
                    className="text-xs font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    Open in booking monitor
                  </Link>
                )}
              </div>

              {bookingCounts.total === 0 ? (
                <div className="mt-4 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-5">
                  <p className="text-sm font-medium">No booking requests</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Rental requests sent by this account will appear here.
                  </p>
                </div>
              ) : (
                <>
                  <ul className="mt-4 flex flex-wrap gap-2">
                    {bookingStatusOptions.map((option) => (
                      <li
                        key={option.value}
                        className="rounded-full border border-border bg-card px-2.5 py-1 text-[0.68rem] text-muted-foreground"
                      >
                        {option.label}{' '}
                        <span className="font-semibold text-foreground">
                          {bookingCounts[option.value]}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <ul className="mt-3 divide-y divide-border/70">
                    {visibleBookings.map((booking) => (
                      <li key={booking.id} className="flex flex-wrap items-start gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold">
                              {booking.bookingReference}
                            </span>
                            <BookingStatusBadge status={booking.status} />
                          </div>
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {booking.vehicleName} · {booking.shopName}
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {formatBookingDate(booking.pickupDate)} →{' '}
                            {formatBookingDate(booking.returnDate)} ·{' '}
                            {formatMoney(booking.estimatedRentalPrice)}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setSelected(booking)}
                        >
                          View
                        </Button>
                      </li>
                    ))}
                  </ul>

                  {bookings.length > visibleBookings.length && (
                    <p className="mt-3 text-xs text-muted-foreground">
                      Showing the {visibleBookings.length} most recent of {bookings.length}{' '}
                      bookings.
                    </p>
                  )}
                </>
              )}
            </Card>
          </Reveal>
        </div>

        <div className="space-y-4">
          <Reveal delay={90}>
            <Card className="p-6">
              <h2 className="text-base font-semibold">Account summary</h2>
              <dl className="mt-3 space-y-3 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted-foreground">Owned shops</dt>
                  <dd className="text-right font-medium">{ownedShops.length}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted-foreground">Team memberships</dt>
                  <dd className="text-right font-medium">{memberShops.length}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted-foreground">Booking requests</dt>
                  <dd className="text-right font-medium">{bookingCounts.total}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted-foreground">Registered</dt>
                  <dd className="text-right font-medium">{formatDate(profile.createdAt)}</dd>
                </div>
              </dl>
            </Card>
          </Reveal>

          <Reveal delay={150}>
            <Card className="border-border bg-sand/35 p-6 shadow-none">
              <span className="grid size-11 place-items-center rounded-xl bg-card text-primary shadow-soft">
                <ClipboardList className="size-5" strokeWidth={1.7} aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-base font-semibold">Role & access</h2>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {roleHelp[profile.role]}
              </p>
              <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                This panel is read-only. Roles change through the shop approval process and
                cannot be edited here.
              </p>
            </Card>
          </Reveal>

          <Reveal delay={210}>
            <Link
              to="/admin/users"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Back to all users
            </Link>
          </Reveal>
        </div>
      </div>

      <InfoNote className="mt-6">
        Only profile and marketplace records are shown here. Passwords and sign-in credentials
        are never exposed in the admin panel.
      </InfoNote>

      <AdminBookingDetailDialog booking={selected} onClose={() => setSelected(null)} />
    </div>
  )
}
