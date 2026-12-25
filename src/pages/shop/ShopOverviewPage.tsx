import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  CalendarCheck2,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock3,
  FileText,
  Mail,
  MapPin,
  Motorbike,
  Plus,
  ShieldAlert,
  Star,
  Store,
  Wallet,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyStateCard } from '@/components/common/EmptyStateCard'
import { PageHeading } from '@/components/common/PageHeading'
import { InfoNote } from '@/components/common/InfoNote'
import { Reveal } from '@/components/common/Reveal'
import { StatTile } from '@/components/common/StatTile'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/components/ui/toast'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { ShopStatusBadge } from '@/features/auth/components/ShopStatusBadge'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import { resubmitShopApplication } from '@/features/auth/services/shopService'
import type { Shop } from '@/features/auth/types'
import { fetchShopBookings } from '@/features/bookings/services/bookingService'
import { formatPercentage } from '@/features/finance/lib/money'
import { formatReviewDate } from '@/features/reviews/lib/reviewLabels'
import { useShopRatingSummary, useShopReviews } from '@/features/reviews/hooks/useReviews'
import { RatingSummaryCard } from '@/features/reviews/components/RatingSummaryCard'
import { StarRating } from '@/features/reviews/components/StarRating'
import { fetchVehicleCountsForShop } from '@/features/vehicles/services/vehicleService'
import { cn } from '@/lib/utils'

const baseOnboarding = [
  {
    title: 'Register your shop',
    description: 'Create the partner account tied to your rental business.',
    done: true,
  },
  {
    title: 'Submit verification',
    description: 'Your business details have been reviewed by RideLocal.',
    done: true,
  },
]

function formatDate(value: string | null) {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function ApprovedOverview({ shop }: { shop: Shop }) {
  const countsQuery = useQuery({
    queryKey: ['shop-vehicle-counts', shop.id],
    queryFn: () => fetchVehicleCountsForShop(shop.id),
  })

  const bookingsQuery = useQuery({
    queryKey: ['shop-bookings', shop.id],
    queryFn: () => fetchShopBookings(shop.id),
  })

  const ratingQuery = useShopRatingSummary(shop.id)
  const recentReviewsQuery = useShopReviews(shop.id, 3)
  const recentReviews = recentReviewsQuery.data ?? []
  const ratingSummary = ratingQuery.data

  const counts = countsQuery.data
  const bookings = bookingsQuery.data ?? []
  const pendingBookings = bookings.filter((booking) => booking.status === 'pending').length
  const confirmedBookings = bookings.filter(
    (booking) => booking.status === 'confirmed',
  ).length
  const hasPublished = (counts?.published ?? 0) > 0
  const onboarding = [
    ...baseOnboarding,
    {
      title: 'Publish your first vehicle',
      description: hasPublished
        ? 'At least one ride from your fleet is live in the public catalog.'
        : 'Add photos, specs and daily pricing, then submit a listing for admin review.',
      done: hasPublished,
    },
  ]
  const completed = onboarding.filter((step) => step.done).length

  return (
    <>
      <Reveal>
        <PageHeading
          size="compact"
          eyebrow="Shop overview"
          title={shop.name}
          description="Your partner account is verified. Manage your fleet, answer booking requests and keep listings accurate."
        />

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <ShopStatusBadge status="approved" />
          {shop.city && (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <MapPin className="size-3.5" aria-hidden="true" />
              {[shop.city, shop.region].filter(Boolean).join(', ')}
            </span>
          )}
          <Link
            to={`/shops/${shop.slug}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
          >
            View public shop page
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </Reveal>

      {(countsQuery.isError || bookingsQuery.isError) && (
        <div className="mt-6">
          <FormAlert tone="error" title="Could not load dashboard counts">
            {getAuthErrorMessage(countsQuery.error ?? bookingsQuery.error)}
          </FormAlert>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => {
              void countsQuery.refetch()
              void bookingsQuery.refetch()
            }}
          >
            Try again
          </Button>
        </div>
      )}

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <Reveal delay={80}>
          <StatTile
            label="Total vehicles"
            hint="Every ride in your inventory"
            icon={Motorbike}
            tone="primary"
            value={counts?.total}
          />
        </Reveal>
        <Reveal delay={150}>
          <StatTile
            label="Published"
            hint="Live in the public catalog"
            icon={CheckCircle2}
            tone="emerald"
            value={counts?.published}
          />
        </Reveal>
        <Reveal delay={220}>
          <StatTile
            label="Drafts"
            hint="Saved but not submitted"
            icon={FileText}
            tone="sky"
            value={counts?.draft}
          />
        </Reveal>
        <Reveal delay={290}>
          <StatTile
            label="Under review"
            hint="Waiting for a RideLocal admin"
            icon={Clock3}
            tone="amber"
            value={counts?.underReview}
          />
        </Reveal>
        <Reveal delay={360}>
          <StatTile
            label="Pending requests"
            hint="Bookings awaiting your response"
            icon={ClipboardList}
            tone="violet"
            value={pendingBookings}
          />
        </Reveal>
        <Reveal delay={430}>
          <StatTile
            label="Confirmed rentals"
            hint="Reserved rides"
            icon={CalendarCheck2}
            tone="teal"
            value={confirmedBookings}
          />
        </Reveal>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <Reveal delay={280}>
          <Card className="card-hover h-full p-6 shadow-soft">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold">Onboarding checklist</h2>
              <span className="rounded-full border border-border bg-card px-2.5 py-0.5 text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {completed} of {onboarding.length}
              </span>
            </div>

            <div
              className="mt-4 h-1.5 overflow-hidden rounded-full bg-sand"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={onboarding.length}
              aria-valuenow={completed}
              aria-label="Onboarding progress"
            >
              <div
                className="animate-grow-x h-full rounded-full bg-gradient-to-r from-primary to-primary/70"
                style={{ width: `${(completed / onboarding.length) * 100}%` }}
              />
            </div>

            <ol className="mt-5 space-y-4">
              {onboarding.map((step, index) => (
                <li key={step.title} className="flex gap-3.5">
                  <span
                    className={cn(
                      'grid size-7 shrink-0 place-items-center rounded-full border text-xs font-semibold transition-colors',
                      step.done
                        ? 'border-transparent bg-primary text-primary-foreground'
                        : 'border-border bg-background text-muted-foreground',
                    )}
                  >
                    {step.done ? <Check className="size-3.5" aria-hidden="true" /> : index + 1}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-foreground">{step.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      {step.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
              <Link
                to="/shop/vehicles"
                className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              >
                Open vehicle inventory
                <ArrowRight
                  className="size-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
              <Link
                to="/shop/bookings"
                className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              >
                Open booking requests
                <ArrowRight
                  className="size-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </Card>
        </Reveal>

        <Reveal delay={340}>
          <Card className="card-hover group h-full border-border bg-gradient-to-b from-sand/60 to-sand/25 p-6 shadow-none">
            <span className="grid size-11 place-items-center rounded-xl bg-primary text-white shadow-[0_10px_22px_-10px_rgba(46,107,255,0.85)] transition-transform duration-300 group-hover:-translate-y-0.5">
              <Store className="size-5" strokeWidth={1.7} aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-base font-semibold">Grow your fleet</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Add vehicles with photos, specifications and daily pricing. New listings appear
              in the catalog after a quick RideLocal review.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link to="/shop/vehicles/new" className={buttonVariants({ size: 'sm' })}>
                <Plus aria-hidden="true" />
                Add a vehicle
              </Link>
              <Link
                to="/shop/vehicles"
                className="group inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              >
                Manage inventory
                <ArrowRight
                  className="size-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </Card>
        </Reveal>
      </div>

      <Reveal delay={460}>
        <Card className="mt-5 flex flex-col gap-4 p-6 shadow-soft sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-emerald-500 text-white shadow-[0_10px_22px_-10px_rgba(16,185,129,0.85)]">
              <Wallet className="size-5" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold">Advance payment policy</h2>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                {shop.advancePercentage === 0
                  ? 'You currently require no advance — customers settle the full amount with you directly.'
                  : `New bookings ask customers for a ${formatPercentage(shop.advancePercentage)} advance. Existing bookings keep the terms they were created with.`}
              </p>
            </div>
          </div>
          <Link
            to="/shop/finance"
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
          >
            Manage payments
          </Link>
        </Card>
      </Reveal>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_1.15fr]">
        <Reveal delay={480}>
          {ratingQuery.isPending ? (
            <Card className="h-full p-6 shadow-soft">
              <p className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Customer rating
              </p>
              <div className="mt-4 flex items-end gap-4">
                <Skeleton className="h-10 w-16" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-3 w-40" />
                </div>
              </div>
            </Card>
          ) : ratingQuery.isError ? (
            <Card className="flex h-full flex-col justify-center p-6 shadow-soft">
              <h2 className="text-base font-semibold">Customer rating</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Reviews could not be loaded right now.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3 self-start"
                onClick={() => void ratingQuery.refetch()}
              >
                Try again
              </Button>
            </Card>
          ) : ratingSummary ? (
            <RatingSummaryCard
              summary={ratingSummary}
              showDistribution={false}
              className="h-full shadow-soft"
            />
          ) : null}
        </Reveal>

        <Reveal delay={520}>
          <Card className="flex h-full flex-col p-6 shadow-soft">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-base font-semibold">
                <Star className="size-4 text-amber-500" aria-hidden="true" />
                Recent reviews
              </h2>
              <Link
                to="/shop/reviews"
                className="group inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                All reviews
                <ArrowRight
                  className="size-3.5 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>

            {recentReviewsQuery.isPending && (
              <div className="mt-4 space-y-3">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            )}

            {recentReviewsQuery.isError && (
              <div className="mt-4">
                <p className="text-sm text-muted-foreground">
                  Reviews could not be loaded right now.
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3"
                  onClick={() => void recentReviewsQuery.refetch()}
                >
                  Try again
                </Button>
              </div>
            )}

            {!recentReviewsQuery.isPending &&
              !recentReviewsQuery.isError &&
              recentReviews.length === 0 && (
                <div className="mt-4 flex flex-1 flex-col items-start justify-center rounded-xl border border-dashed border-border bg-background p-4">
                  <p className="text-sm font-medium text-foreground">No reviews yet</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Customers can review your shop after a completed rental. Real reviews will
                    appear here automatically.
                  </p>
                </div>
              )}

            {recentReviews.length > 0 && (
              <div className="mt-4 flex flex-1 flex-col">
                {recentReviews.map((review, index) => (
                  <div
                    key={review.id}
                    className={cn(
                      'py-3 first:pt-0 last:pb-0',
                      index > 0 && 'border-t border-border',
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium text-foreground">{review.authorName}</p>
                      <StarRating value={review.rating} />
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {review.body || 'Rated without written feedback.'}
                    </p>
                    <p className="mt-1 text-[0.68rem] text-muted-foreground">
                      {formatReviewDate(review.createdAt)}
                      {review.status === 'hidden' ? ' · hidden by moderation' : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </Reveal>
      </div>

      <Reveal delay={400}>
        <InfoNote className="mt-6">
          Listing counts and booking requests update live from your shop. Pending requests are
          not reservations — confirm them from the bookings page once you have checked
          availability. Ratings come from customers with a completed rental; shops cannot edit
          or delete reviews.
        </InfoNote>
      </Reveal>
    </>
  )
}

export default function ShopOverviewPage() {
  const { shops, refresh } = useAuth()
  const { toast } = useToast()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [resubmitting, setResubmitting] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const approvedAccess = shops.find(
    (access) => access.shop.verificationStatus === 'approved',
  )
  const shop = (approvedAccess ?? shops[0])?.shop ?? null

  if (!shop) {
    return (
      <EmptyStateCard
        icon={Store}
        title="No shop linked to this account"
        description="Apply as a rental partner to create a shop profile and track its verification."
      >
        <Link to="/shop/application" className={buttonVariants()}>
          Open partner application
        </Link>
      </EmptyStateCard>
    )
  }

  async function handleResubmit() {
    if (!shop) return
    setResubmitting(true)
    setActionError(null)
    try {
      await resubmitShopApplication(shop.id)
      await refresh()
      setConfirmOpen(false)
      toast('Application resubmitted', {
        tone: 'success',
        description: 'A RideLocal admin will review your shop again.',
      })
    } catch (error) {
      const message = getAuthErrorMessage(error)
      setActionError(message)
      toast('Could not resubmit application', { tone: 'error', description: message })
    } finally {
      setResubmitting(false)
    }
  }

  if (shop.verificationStatus === 'approved') {
    return <ApprovedOverview shop={shop} />
  }

  const isPending = shop.verificationStatus === 'pending'
  const isRejected = shop.verificationStatus === 'rejected'

  return (
    <div>
      <Reveal>
        <PageHeading
          size="compact"
          eyebrow="Shop overview"
          title={shop.name}
          description={
            isPending
              ? 'Your application is in review. Shop tools unlock as soon as a RideLocal admin approves it.'
              : isRejected
                ? 'Your application needs changes before it can be approved.'
                : 'Shop tools are paused while this account is suspended.'
          }
        />

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <ShopStatusBadge status={shop.verificationStatus} />
          {shop.city && (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <MapPin className="size-3.5" aria-hidden="true" />
              {[shop.city, shop.region].filter(Boolean).join(', ')}
            </span>
          )}
          {shop.email && (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Mail className="size-3.5" aria-hidden="true" />
              {shop.email}
            </span>
          )}
        </div>
      </Reveal>

      {actionError && (
        <FormAlert tone="error" className="mt-6">
          {actionError}
        </FormAlert>
      )}

      <Reveal delay={90}>
        <Card className="mt-8 p-6 shadow-soft sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <span
                className={cn(
                  'relative grid size-12 shrink-0 place-items-center rounded-2xl',
                  isRejected ? 'bg-red-50 text-red-600' : 'bg-sand text-primary',
                )}
              >
                {isPending && (
                  <span
                    className="absolute inset-0 animate-pulse-ring rounded-2xl"
                    aria-hidden="true"
                  />
                )}
                {isPending ? (
                  <Clock3 className="size-5" strokeWidth={1.7} aria-hidden="true" />
                ) : (
                  <ShieldAlert className="size-5" strokeWidth={1.7} aria-hidden="true" />
                )}
              </span>
              <div>
                <h2 className="text-lg font-semibold">
                  {isPending
                    ? 'Awaiting RideLocal review'
                    : isRejected
                      ? 'Application not approved'
                      : 'Partner access suspended'}
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Applied {formatDate(shop.createdAt) ?? 'recently'}
                  {shop.reviewedAt ? ` · Reviewed ${formatDate(shop.reviewedAt)}` : ''}
                </p>
              </div>
            </div>
          </div>

          {isPending && (
            <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
              The RideLocal team is checking your business details. You can update your shop
              profile while you wait — changes are saved to your application immediately.
            </p>
          )}

          {isRejected && (
            <div className="mt-5 rounded-2xl border border-red-200 bg-red-50/70 p-4">
              <p className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-red-700">
                Review notes
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-red-900">
                {shop.rejectionReason ||
                  'No specific reason was recorded. Update your shop details and resubmit, or contact support for details.'}
              </p>
            </div>
          )}

          {!isPending && !isRejected && (
            <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
              This shop cannot operate on RideLocal right now. Profile edits and the public
              shop page stay locked until a platform admin restores partner access.
            </p>
          )}

          <dl className="mt-6 grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
            <div>
              <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Shop contact
              </dt>
              <dd className="mt-1 text-sm font-medium">
                {shop.phone ?? 'Not provided'}
                {shop.email ? ` · ${shop.email}` : ''}
              </dd>
            </div>
            <div>
              <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Public shop page
              </dt>
              <dd className="mt-1 text-sm font-medium">Unlocks after approval</dd>
            </div>
          </dl>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              to="/shop/application"
              className={buttonVariants({ variant: isRejected ? 'outline' : 'default' })}
            >
              View application status
            </Link>
            <Link to="/shop/profile" className={buttonVariants({ variant: 'outline' })}>
              Edit shop details
            </Link>
            {isRejected && (
              <Button onClick={() => setConfirmOpen(true)} loading={resubmitting}>
                Resubmit for review
              </Button>
            )}
          </div>
        </Card>
      </Reveal>

      <Reveal delay={160}>
        <InfoNote className="mt-6">
          {isPending
            ? 'Verification is handled by the RideLocal team. Your application stays pending until it is reviewed.'
            : isRejected
              ? 'Resubmitting sends your application back for review. Approval is always decided by the RideLocal team.'
              : 'Contact the RideLocal team to discuss restoring partner access.'}
        </InfoNote>
      </Reveal>

      <ConfirmDialog
        open={confirmOpen}
        title="Resubmit this application?"
        description="Make sure your shop profile is up to date. A RideLocal admin will review the application again — resubmitting does not approve the shop automatically."
        confirmLabel="Resubmit application"
        loading={resubmitting}
        onConfirm={() => void handleResubmit()}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  )
}
