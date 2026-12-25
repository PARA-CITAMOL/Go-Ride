import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  Bike,
  CalendarCheck2,
  Check,
  MapPin,
  ShieldBan,
  Store,
  Users,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { EmptyStateCard } from '@/components/common/EmptyStateCard'
import { PageHeading } from '@/components/common/PageHeading'
import { Reveal } from '@/components/common/Reveal'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/components/ui/toast'
import { fetchAdminShopActivity } from '@/features/admin/services/adminService'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { ShopStatusBadge } from '@/features/auth/components/ShopStatusBadge'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import { fetchAdminShopById, reviewShop } from '@/features/auth/services/shopService'
import type { VerificationStatus } from '@/features/auth/types'
import { BookingStatusBadge } from '@/features/bookings/components/BookingStatusBadge'
import { bookingStatusConfig } from '@/features/bookings/lib/bookingLabels'
import { formatBookingDate } from '@/features/bookings/lib/bookingMath'
import { vehicleStatusConfig } from '@/features/vehicles/lib/vehicleLabels'

const actionCopy: Record<
  VerificationStatus,
  { title: string; description: string; confirmLabel: string }
> = {
  approved: {
    title: 'Approve this shop?',
    description:
      'Approving unlocks the shop workspace and lists the shop publicly. Owners cannot change verification status themselves.',
    confirmLabel: 'Approve shop',
  },
  rejected: {
    title: 'Reject this application?',
    description:
      'The owner sees your reason on their application page and can update details and resubmit.',
    confirmLabel: 'Reject application',
  },
  suspended: {
    title: 'Suspend this shop?',
    description:
      'Suspending hides the public shop page and locks shop tools until a RideLocal admin restores access.',
    confirmLabel: 'Suspend shop',
  },
  pending: {
    title: 'Move this shop back to review?',
    description:
      'The shop returns to the pending queue and its public page stays hidden until it is approved again.',
    confirmLabel: 'Mark as pending',
  },
}

function formatDate(value: string | null) {
  if (!value) return 'Not yet'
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
    <div className="mt-8 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
      <Card className="p-6">
        <Skeleton className="h-36 w-full rounded-2xl" />
        <Skeleton className="mt-5 h-6 w-56" />
        <div className="mt-4 space-y-3">
          <Skeleton className="h-3.5 w-full" />
          <Skeleton className="h-3.5 w-4/5" />
          <Skeleton className="h-3.5 w-2/3" />
        </div>
      </Card>
      <Card className="p-6">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="mt-4 h-8 w-24 rounded-full" />
        <Skeleton className="mt-4 h-3.5 w-full" />
        <Skeleton className="mt-2 h-3.5 w-3/4" />
      </Card>
    </div>
  )
}

export default function AdminShopDetailPage() {
  const { shopId } = useParams<{ shopId: string }>()
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [actionError, setActionError] = useState<string | null>(null)
  const [pendingStatus, setPendingStatus] = useState<VerificationStatus | null>(null)
  const [reason, setReason] = useState('')

  const shopQuery = useQuery({
    queryKey: ['admin-shop', shopId],
    queryFn: () => fetchAdminShopById(shopId ?? ''),
    enabled: Boolean(shopId),
  })

  const activityQuery = useQuery({
    queryKey: ['admin-shop-activity', shopId],
    queryFn: () => fetchAdminShopActivity(shopId ?? ''),
    enabled: Boolean(shopId),
  })

  const reviewMutation = useMutation({
    mutationFn: ({
      status,
      rejectionReason,
    }: {
      status: VerificationStatus
      rejectionReason?: string
    }) => reviewShop(shopId ?? '', status, rejectionReason),
    onMutate: () => {
      setActionError(null)
    },
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({ queryKey: ['admin-shop', shopId] })
      await queryClient.invalidateQueries({ queryKey: ['admin-shops'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-overview'] })
      toast(
        variables.status === 'approved'
          ? 'Shop approved'
          : variables.status === 'rejected'
            ? 'Application rejected'
            : 'Shop suspended',
        { tone: 'success' },
      )
    },
    onError: (error) => {
      const message = getAuthErrorMessage(error)
      setActionError(message)
      toast('Could not update shop status', { tone: 'error', description: message })
    },
  })

  async function confirmAction() {
    if (!pendingStatus) return
    if (pendingStatus === 'rejected' && !reason.trim()) return

    try {
      await reviewMutation.mutateAsync({
        status: pendingStatus,
        rejectionReason: pendingStatus === 'rejected' ? reason.trim() : undefined,
      })
      setPendingStatus(null)
      setReason('')
    } catch {
      setPendingStatus(null)
    }
  }

  const shop = shopQuery.data ?? null

  if (shopQuery.isLoading) {
    return (
      <div>
        <Skeleton className="h-3 w-40" />
        <Skeleton className="mt-4 h-8 w-72 max-w-full" />
        <DetailSkeleton />
      </div>
    )
  }

  if (shopQuery.isError) {
    return (
      <div>
        <FormAlert tone="error" title="Could not load this shop">
          {getAuthErrorMessage(shopQuery.error)}
        </FormAlert>
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => void shopQuery.refetch()}>
            Try again
          </Button>
          <Link to="/admin/shops" className={buttonVariants({ variant: 'ghost' })}>
            Back to shops
          </Link>
        </div>
      </div>
    )
  }

  if (!shop) {
    return (
      <EmptyStateCard
        icon={Store}
        title="Shop not found"
        description="This shop may have been removed, or the link is incorrect."
      >
        <Link to="/admin/shops" className={buttonVariants()}>
          Back to shop queue
        </Link>
      </EmptyStateCard>
    )
  }

  const isApproved = shop.verificationStatus === 'approved'
  const isRejected = shop.verificationStatus === 'rejected'
  const isSuspended = shop.verificationStatus === 'suspended'

  return (
    <div>
      <Reveal>
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs">
          <Link
            to="/admin/shops"
            className="inline-flex items-center gap-1 text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Shop queue
          </Link>
          <span className="text-border" aria-hidden="true">
            /
          </span>
          <span className="font-medium text-foreground">{shop.name}</span>
        </nav>

        <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
          <PageHeading
            size="compact"
            eyebrow="Shop review"
            title={shop.name}
            description={
              [shop.city, shop.region].filter(Boolean).join(', ') ||
              'Rental partner application'
            }
          />
          <div className="flex flex-wrap items-center gap-2">
            <ShopStatusBadge status={shop.verificationStatus} />
            {isApproved && (
              <Link
                to={`/shops/${shop.slug}`}
                className={buttonVariants({ variant: 'outline', size: 'sm' })}
              >
                Public page
                <ArrowUpRight aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </Reveal>

      {actionError && (
        <FormAlert tone="error" className="mt-6">
          {actionError}
        </FormAlert>
      )}

      <div className="mt-8 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Reveal delay={60}>
          <Card className="overflow-hidden shadow-soft">
            <div className="relative h-36 bg-sand">
              {shop.coverImageUrl ? (
                <img
                  src={shop.coverImageUrl}
                  alt={`${shop.name} cover`}
                  className="size-full object-cover"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-[radial-gradient(120%_140%_at_85%_0%,rgba(46,107,255,0.16),transparent_60%),linear-gradient(140deg,#eef2fb,#e1e7f6)]"
                />
              )}
            </div>
            <div className="px-6 pb-6">
              <div className="-mt-8 flex items-end gap-4">
                {shop.logoUrl ? (
                  <img
                    src={shop.logoUrl}
                    alt={`${shop.name} logo`}
                    className="size-16 shrink-0 rounded-2xl border-4 border-card object-cover shadow-card"
                  />
                ) : (
                  <span className="grid size-16 shrink-0 place-items-center rounded-2xl border-4 border-card bg-primary text-white shadow-card">
                    <Store className="size-6" strokeWidth={1.6} aria-hidden="true" />
                  </span>
                )}
                <p className="pb-1 text-xs text-muted-foreground">/{shop.slug}</p>
              </div>

              <section className="mt-5">
                <h2 className="text-base font-semibold">Business details</h2>
                <dl className="mt-3 grid gap-4 sm:grid-cols-2">
                  <div>
                    <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                      Contact
                    </dt>
                    <dd className="mt-1 text-sm font-medium">
                      {shop.phone ?? 'No phone'}
                      {shop.email ? ` · ${shop.email}` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                      Location
                    </dt>
                    <dd className="mt-1 inline-flex items-start gap-1.5 text-sm font-medium">
                      <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                      {[shop.address, shop.city, shop.region].filter(Boolean).join(', ') ||
                        'No address provided'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                      Applied
                    </dt>
                    <dd className="mt-1 text-sm font-medium">{formatDate(shop.createdAt)}</dd>
                  </div>
                  <div>
                    <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                      Last reviewed
                    </dt>
                    <dd className="mt-1 text-sm font-medium">{formatDate(shop.reviewedAt)}</dd>
                  </div>
                </dl>
              </section>

              <section className="mt-6 border-t border-border pt-5">
                <h2 className="text-base font-semibold">About the shop</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {shop.description || 'No description provided by the owner.'}
                </p>
              </section>

              {isRejected && shop.rejectionReason && (
                <section className="mt-6 rounded-2xl border border-red-200 bg-red-50/70 p-4">
                  <h2 className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-red-700">
                    Rejection reason
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-red-900">
                    {shop.rejectionReason}
                  </p>
                </section>
              )}
            </div>
          </Card>
        </Reveal>

        <div className="space-y-4">
          <Reveal delay={120}>
            <Card className="p-6">
              <h2 className="text-base font-semibold">Owner account</h2>
              <dl className="mt-3 space-y-3 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted-foreground">Name</dt>
                  <dd className="text-right font-medium">{shop.ownerName || 'Unknown'}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted-foreground">Email</dt>
                  <dd className="break-all text-right font-medium">
                    {shop.ownerEmail || 'Unknown'}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-muted-foreground">Owner ID</dt>
                  <dd className="break-all text-right font-mono text-xs text-muted-foreground">
                    {shop.ownerId}
                  </dd>
                </div>
              </dl>
            </Card>
          </Reveal>

          <Reveal delay={180}>
            <Card className="border-border bg-sand/35 p-6 shadow-none">
              <span className="grid size-11 place-items-center rounded-xl bg-card text-primary shadow-soft">
                <BadgeCheck className="size-5" strokeWidth={1.7} aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-base font-semibold">Verification actions</h2>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {isApproved
                  ? 'This shop is live. Suspend access if the business should be hidden and locked.'
                  : isSuspended
                    ? 'This shop is suspended. Reactivate it to restore the public page and shop tools.'
                    : 'Approve the shop to unlock its workspace, or reject with a reason the owner can act on.'}
              </p>
              <div className="mt-4 flex flex-col gap-2">
                {!isApproved && (
                  <Button
                    onClick={() => {
                      setReason('')
                      setPendingStatus('approved')
                    }}
                    loading={reviewMutation.isPending && pendingStatus === 'approved'}
                    disabled={reviewMutation.isPending}
                  >
                    <Check aria-hidden="true" />
                    {isSuspended ? 'Reactivate shop' : 'Approve shop'}
                  </Button>
                )}
                {isApproved && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setReason('')
                      setPendingStatus('suspended')
                    }}
                    loading={reviewMutation.isPending && pendingStatus === 'suspended'}
                    disabled={reviewMutation.isPending}
                  >
                    <ShieldBan aria-hidden="true" />
                    Suspend shop
                  </Button>
                )}
                {!isApproved && !isRejected && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setReason('')
                      setPendingStatus('rejected')
                    }}
                    loading={reviewMutation.isPending && pendingStatus === 'rejected'}
                    disabled={reviewMutation.isPending}
                  >
                    <X aria-hidden="true" />
                    Reject application
                  </Button>
                )}
              </div>
            </Card>
          </Reveal>

          <Reveal delay={240}>
            <Link
              to="/admin/shops"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              Back to shop queue
            </Link>
          </Reveal>
        </div>
      </div>

      {activityQuery.isLoading && (
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <Card key={item} className="space-y-3 p-6">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-4/5" />
              <Skeleton className="h-3 w-2/3" />
            </Card>
          ))}
        </div>
      )}

      {activityQuery.isError && (
        <FormAlert tone="error" className="mt-4" title="Could not load shop activity">
          {getAuthErrorMessage(activityQuery.error)}
        </FormAlert>
      )}

      {activityQuery.data && (
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          <Reveal delay={80}>
            <Card className="h-full p-6">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Users className="size-4 text-muted-foreground" aria-hidden="true" />
                Team members
              </h2>
              {activityQuery.data.team.length === 0 ? (
                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                  No shop members are linked to this shop yet.
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-border/70">
                  {activityQuery.data.team.map((member) => (
                    <li key={`${member.userId}-${member.role}`} className="py-2.5 first:pt-0 last:pb-0">
                      <p className="truncate text-sm font-medium">{member.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {member.email || 'No email on profile'}
                      </p>
                      <p className="mt-0.5 text-[0.68rem] uppercase tracking-[0.12em] text-muted-foreground">
                        {member.role} · joined {formatDate(member.joinedAt)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </Reveal>

          <Reveal delay={140}>
            <Card className="h-full p-6">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <Bike className="size-4 text-muted-foreground" aria-hidden="true" />
                Listing activity
                <span className="rounded-full bg-muted px-1.5 text-[0.62rem] text-muted-foreground">
                  {activityQuery.data.vehicles.total}
                </span>
              </h2>
              <dl className="mt-3 space-y-2 text-sm">
                {(Object.keys(vehicleStatusConfig) as Array<keyof typeof vehicleStatusConfig>).map(
                  (status) => (
                    <div key={status} className="flex items-center justify-between gap-3">
                      <dt className="text-muted-foreground">
                        {vehicleStatusConfig[status].label}
                      </dt>
                      <dd className="font-semibold">{activityQuery.data.vehicles[status]}</dd>
                    </div>
                  ),
                )}
              </dl>
              <Link
                to={`/admin/vehicles?shop=${shop.id}`}
                className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary underline-offset-4 hover:underline"
              >
                Review this shop's listings
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </Card>
          </Reveal>

          <Reveal delay={200}>
            <Card className="h-full p-6">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <CalendarCheck2 className="size-4 text-muted-foreground" aria-hidden="true" />
                Booking activity
                <span className="rounded-full bg-muted px-1.5 text-[0.62rem] text-muted-foreground">
                  {activityQuery.data.bookings.total}
                </span>
              </h2>
              {activityQuery.data.bookings.total === 0 ? (
                <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
                  This shop has not received any booking requests yet.
                </p>
              ) : (
                <>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {(
                      Object.keys(bookingStatusConfig) as Array<
                        keyof typeof bookingStatusConfig
                      >
                    )
                      .filter((status) => activityQuery.data.bookings.byStatus[status] > 0)
                      .map((status) => (
                        <span
                          key={status}
                          className="rounded-full border border-border px-2 py-0.5 text-[0.68rem] text-muted-foreground"
                        >
                          {bookingStatusConfig[status].label}{' '}
                          <strong className="text-foreground">
                            {activityQuery.data.bookings.byStatus[status]}
                          </strong>
                        </span>
                      ))}
                  </div>
                  <ul className="mt-3 divide-y divide-border/70">
                    {activityQuery.data.bookings.recent.map((booking) => (
                      <li key={booking.id} className="py-2 first:pt-0 last:pb-0">
                        <Link
                          to={`/admin/bookings?q=${encodeURIComponent(booking.bookingReference)}`}
                          className="group block"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-semibold group-hover:text-primary">
                              {booking.bookingReference}
                            </span>
                            <BookingStatusBadge status={booking.status} />
                          </div>
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {booking.customerName} · {formatBookingDate(booking.pickupDate)}
                          </p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Card>
          </Reveal>
        </div>
      )}

      <ConfirmDialog
        open={pendingStatus !== null}
        title={pendingStatus ? actionCopy[pendingStatus].title : ''}
        description={pendingStatus ? actionCopy[pendingStatus].description : undefined}
        confirmLabel={pendingStatus ? actionCopy[pendingStatus].confirmLabel : 'Confirm'}
        tone={
          pendingStatus === 'rejected' || pendingStatus === 'suspended' ? 'danger' : 'default'
        }
        loading={reviewMutation.isPending}
        confirmDisabled={pendingStatus === 'rejected' && !reason.trim()}
        onConfirm={() => void confirmAction()}
        onCancel={() => {
          if (!reviewMutation.isPending) {
            setPendingStatus(null)
            setReason('')
          }
        }}
      >
        {pendingStatus === 'rejected' && (
          <div>
            <label
              htmlFor="detail-rejection-reason"
              className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
            >
              Reason for rejection
            </label>
            <textarea
              id="detail-rejection-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={1000}
              rows={4}
              placeholder="Explain what the owner needs to fix before resubmitting."
              className="mt-2 w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-sm text-foreground transition-colors placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
            />
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <p className="text-[0.68rem] text-muted-foreground">
                Required — shared with the shop owner.
              </p>
              <span className="text-[0.68rem] text-muted-foreground">{reason.length}/1000</span>
            </div>
          </div>
        )}
      </ConfirmDialog>
    </div>
  )
}
