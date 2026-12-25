import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  CheckCircle2,
  EyeOff,
  Flag,
  History,
  RotateCcw,
  Search,
  ShieldCheck,
  Star,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { EmptyStateCard } from '@/components/common/EmptyStateCard'
import { PageHeading } from '@/components/common/PageHeading'
import { InfoNote } from '@/components/common/InfoNote'
import { Reveal } from '@/components/common/Reveal'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/components/ui/toast'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { getReviewErrorMessage } from '@/features/reviews/lib/reviewErrors'
import {
  formatReviewDate,
  reportReasonLabels,
  reviewStatusLabels,
} from '@/features/reviews/lib/reviewLabels'
import {
  useAdminReviews,
  useReviewModerationHistory,
  useReviewReports,
} from '@/features/reviews/hooks/useReviews'
import { ReviewCard } from '@/features/reviews/components/ReviewCard'
import { StarRating } from '@/features/reviews/components/StarRating'
import {
  moderateReview,
  resolveReviewReport,
} from '@/features/reviews/services/reviewService'
import type { AdminReview, ReviewReport } from '@/features/reviews/types'
import { cn } from '@/lib/utils'

type AdminTab = 'reports' | 'reviews' | 'history'
type StatusFilter = 'all' | 'published' | 'hidden'

interface ModerationTarget {
  reviewId: string
  shopId: string
  shopName: string
  authorName: string
  action: 'hide' | 'restore'
}

const tabs: Array<{ value: AdminTab; label: string }> = [
  { value: 'reports', label: 'Reported' },
  { value: 'reviews', label: 'All reviews' },
  { value: 'history', label: 'History' },
]

function isAdminTab(value: string | null): value is AdminTab {
  return value === 'reports' || value === 'reviews' || value === 'history'
}

export default function AdminReviewsPage() {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [actionError, setActionError] = useState<string | null>(null)
  const [moderation, setModeration] = useState<ModerationTarget | null>(null)
  const [note, setNote] = useState('')
  const [dismissTarget, setDismissTarget] = useState<ReviewReport | null>(null)

  const tabParam = searchParams.get('tab')
  const tab: AdminTab = isAdminTab(tabParam) ? tabParam : 'reports'

  const reviewsQuery = useAdminReviews()
  const reportsQuery = useReviewReports()
  const historyQuery = useReviewModerationHistory()

  const reviews = useMemo(() => reviewsQuery.data ?? [], [reviewsQuery.data])
  const reports = useMemo(() => reportsQuery.data ?? [], [reportsQuery.data])
  const history = useMemo(() => historyQuery.data ?? [], [historyQuery.data])

  const counts = useMemo(() => {
    const next = { all: reviews.length, published: 0, hidden: 0 }
    for (const review of reviews) {
      next[review.status] += 1
    }
    return next
  }, [reviews])

  const filteredReviews = useMemo(() => {
    const term = search.trim().toLowerCase()
    return reviews.filter((review) => {
      if (statusFilter !== 'all' && review.status !== statusFilter) return false
      if (!term) return true
      return [review.shopName, review.authorName, review.bookingReference]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(term))
    })
  }, [reviews, statusFilter, search])

  function changeTab(value: AdminTab) {
    const params = new URLSearchParams(searchParams)
    if (value === 'reports') params.delete('tab')
    else params.set('tab', value)
    setSearchParams(params, { replace: true })
  }

  function invalidateAfterModeration(shopId: string) {
    void queryClient.invalidateQueries({ queryKey: ['admin-reviews'] })
    void queryClient.invalidateQueries({ queryKey: ['admin-review-reports'] })
    void queryClient.invalidateQueries({ queryKey: ['admin-review-history'] })
    void queryClient.invalidateQueries({ queryKey: ['shop-rating-summary', shopId] })
    void queryClient.invalidateQueries({ queryKey: ['public-shop-reviews', shopId] })
    void queryClient.invalidateQueries({ queryKey: ['shop-reviews', shopId] })
  }

  const moderationMutation = useMutation({
    mutationFn: (target: ModerationTarget) =>
      moderateReview(target.reviewId, target.action, note),
    onMutate: () => setActionError(null),
    onSuccess: async (_data, target) => {
      setModeration(null)
      setNote('')
      invalidateAfterModeration(target.shopId)
      toast(target.action === 'hide' ? 'Review hidden' : 'Review restored', {
        tone: 'success',
        description:
          target.action === 'hide'
            ? 'It is excluded from public ratings and the customer was notified.'
            : 'It counts towards the shop rating again.',
      })
    },
    onError: (error) => {
      const message = getReviewErrorMessage(error)
      setActionError(message)
      toast('Could not update this review', { tone: 'error', description: message })
    },
  })

  const resolveMutation = useMutation({
    mutationFn: (report: ReviewReport) =>
      resolveReviewReport(report.reportId, 'dismissed', null),
    onMutate: () => setActionError(null),
    onSuccess: async () => {
      setDismissTarget(null)
      await queryClient.invalidateQueries({ queryKey: ['admin-review-reports'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-review-history'] })
      toast('Report dismissed', {
        tone: 'success',
        description: 'The review stays visible and the reporter was notified.',
      })
    },
    onError: (error) => {
      const message = getReviewErrorMessage(error)
      setActionError(message)
      toast('Could not dismiss this report', { tone: 'error', description: message })
    },
  })

  function openModerationFromReport(report: ReviewReport) {
    setNote('')
    setModeration({
      reviewId: report.reviewId,
      shopId: report.shopId,
      shopName: report.shopName,
      authorName: report.reviewAuthor,
      action: 'hide',
    })
  }

  function openModerationFromReview(review: AdminReview) {
    setNote('')
    setModeration({
      reviewId: review.id,
      shopId: review.shopId,
      shopName: review.shopName,
      authorName: review.authorName,
      action: review.status === 'hidden' ? 'restore' : 'hide',
    })
  }

  return (
    <div>
      <Reveal>
        <PageHeading
          size="compact"
          eyebrow="Reviews"
          title="Review moderation"
          description="Check reported feedback, hide content that breaks the marketplace rules and restore reviews when a report is cleared. Every decision is logged."
        />
      </Reveal>

      <div className="mt-6 flex flex-wrap items-center gap-2" role="group" aria-label="Review moderation views">
        {tabs.map((item) => (
          <button
            key={item.value}
            type="button"
            aria-pressed={tab === item.value}
            onClick={() => changeTab(item.value)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
              tab === item.value
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-muted-foreground hover:border-primary/25 hover:text-foreground',
            )}
          >
            {item.label}
            {item.value === 'reports' && reports.length > 0 && (
              <span
                className={cn(
                  'rounded-full px-1.5 text-[0.62rem]',
                  tab === item.value
                    ? 'bg-primary-foreground/15 text-primary-foreground'
                    : 'bg-red-50 text-red-700',
                )}
              >
                {reports.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {actionError && (
        <FormAlert tone="error" className="mt-4">
          {actionError}
        </FormAlert>
      )}

      {tab === 'reports' && (
        <div className="mt-6">
          {reportsQuery.isPending && (
            <div className="space-y-3">
              {[0, 1].map((item) => (
                <Card key={item} className="p-5">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="mt-3 h-4 w-full" />
                  <Skeleton className="mt-2 h-4 w-2/3" />
                </Card>
              ))}
            </div>
          )}

          {reportsQuery.isError && (
            <div>
              <FormAlert tone="error" title="Could not load reports">
                {getReviewErrorMessage(reportsQuery.error)}
              </FormAlert>
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => void reportsQuery.refetch()}
              >
                Try again
              </Button>
            </div>
          )}

          {!reportsQuery.isPending && !reportsQuery.isError && reports.length === 0 && (
            <EmptyStateCard
              icon={CheckCircle2}
              title="No open reports"
              description="Reported reviews appear here for an admin to check. Shop owners and customers can report a review from the page where they see it."
            />
          )}

          {reports.length > 0 && (
            <div className="space-y-3">
              {reports.map((report) => (
                <Card key={report.reportId} className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="outline" className="border-amber-200 bg-amber-50 text-amber-800">
                      <Flag aria-hidden="true" />
                      {reportReasonLabels[report.reason]}
                    </Badge>
                    <span className="text-[0.68rem] text-muted-foreground">
                      Reported {formatReviewDate(report.reportedAt, true)}
                    </span>
                  </div>

                  <div className="mt-4 rounded-xl border border-border bg-background p-4">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <p className="text-sm font-semibold">{report.reviewAuthor}</p>
                      <StarRating value={report.reviewRating} />
                      <Link
                        to={`/admin/shops/${report.shopId}`}
                        className="text-xs font-medium text-muted-foreground hover:text-accent hover:underline"
                      >
                        {report.shopName}
                      </Link>
                      <span className="text-[0.68rem] text-muted-foreground">
                        {report.reviewStatus === 'hidden' ? reviewStatusLabels.hidden : 'Published'}
                      </span>
                    </div>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                      {report.reviewBody || 'Rated without written feedback.'}
                    </p>
                    <p className="mt-2 text-[0.68rem] text-muted-foreground">
                      Review posted {formatReviewDate(report.reviewCreatedAt)}
                    </p>
                  </div>

                  {report.details && (
                    <div className="mt-3 rounded-xl border border-border bg-sand/40 px-3.5 py-2.5">
                      <p className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                        Reporter details
                      </p>
                      <p className="mt-1 whitespace-pre-line text-xs leading-relaxed text-muted-foreground">
                        {report.details}
                      </p>
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    {report.reviewStatus === 'published' && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800"
                        onClick={() => openModerationFromReport(report)}
                      >
                        <EyeOff aria-hidden="true" />
                        Hide review
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setDismissTarget(report)}
                    >
                      Dismiss report
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'reviews' && (
        <div className="mt-6">
          <div className="relative max-w-md">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by shop, author or booking reference"
              aria-label="Search reviews"
              className="pl-10"
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filter reviews by status">
            {(
              [
                { value: 'all', label: 'All' },
                { value: 'published', label: 'Published' },
                { value: 'hidden', label: 'Hidden' },
              ] as Array<{ value: StatusFilter; label: string }>
            ).map((option) => (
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

          {reviewsQuery.isPending && (
            <div className="mt-4 space-y-3">
              {[0, 1, 2].map((item) => (
                <Card key={item} className="p-5">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="mt-3 h-4 w-full" />
                  <Skeleton className="mt-2 h-4 w-2/3" />
                </Card>
              ))}
            </div>
          )}

          {reviewsQuery.isError && (
            <div className="mt-4">
              <FormAlert tone="error" title="Could not load reviews">
                {getReviewErrorMessage(reviewsQuery.error)}
              </FormAlert>
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => void reviewsQuery.refetch()}
              >
                Try again
              </Button>
            </div>
          )}

          {!reviewsQuery.isPending && !reviewsQuery.isError && reviews.length === 0 && (
            <div className="mt-4">
              <EmptyStateCard
                icon={Star}
                title="No reviews yet"
                description="Reviews appear after customers complete rentals. Only real completed bookings can leave one."
              />
            </div>
          )}

          {!reviewsQuery.isPending &&
            !reviewsQuery.isError &&
            reviews.length > 0 &&
            filteredReviews.length === 0 && (
              <div className="mt-4">
                <EmptyStateCard
                  icon={Search}
                  title="No reviews match these filters"
                  description="Try a different shop, author, booking reference or status."
                >
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSearch('')
                      setStatusFilter('all')
                    }}
                  >
                    Clear filters
                  </Button>
                </EmptyStateCard>
              </div>
            )}

          {filteredReviews.length > 0 && (
            <div className="mt-4 space-y-3">
              {filteredReviews.map((review) => (
                <ReviewCard
                  key={review.id}
                  review={review}
                  context={
                    <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <Link
                        to={`/admin/shops/${review.shopId}`}
                        className="font-medium text-foreground hover:text-accent hover:underline"
                      >
                        {review.shopName}
                      </Link>
                      <span>Booking {review.bookingReference}</span>
                    </span>
                  }
                  actions={
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openModerationFromReview(review)}
                    >
                      {review.status === 'hidden' ? (
                        <>
                          <RotateCcw aria-hidden="true" />
                          Restore
                        </>
                      ) : (
                        <>
                          <EyeOff aria-hidden="true" />
                          Hide
                        </>
                      )}
                    </Button>
                  }
                />
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="mt-6">
          {historyQuery.isPending && (
            <div className="space-y-2">
              {[0, 1, 2, 3].map((item) => (
                <Skeleton key={item} className="h-16 w-full rounded-2xl" />
              ))}
            </div>
          )}

          {historyQuery.isError && (
            <div>
              <FormAlert tone="error" title="Could not load moderation history">
                {getReviewErrorMessage(historyQuery.error)}
              </FormAlert>
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => void historyQuery.refetch()}
              >
                Try again
              </Button>
            </div>
          )}

          {!historyQuery.isPending && !historyQuery.isError && history.length === 0 && (
            <EmptyStateCard
              icon={History}
              title="No moderation decisions yet"
              description="Hiding or restoring a review writes an entry here so every decision stays traceable."
            />
          )}

          {history.length > 0 && (
            <Card className="divide-y divide-border">
              {history.map((event) => (
                <div key={event.eventId} className="flex flex-col gap-1.5 p-5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={event.action === 'hidden' ? 'outline' : 'sand'}>
                        {event.action === 'hidden' ? 'Hidden' : 'Restored'}
                      </Badge>
                      <span className="text-sm font-semibold">{event.shopName}</span>
                      <span className="text-xs text-muted-foreground">
                        review by {event.authorName}
                      </span>
                    </div>
                    {event.note && (
                      <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                        {event.note}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 text-[0.68rem] text-muted-foreground sm:text-right">
                    <p>{event.adminName || 'RideLocal admin'}</p>
                    <p>{formatReviewDate(event.createdAt, true)}</p>
                  </div>
                </div>
              ))}
            </Card>
          )}
        </div>
      )}

      <Reveal delay={120}>
        <InfoNote className="mt-6">
          Hiding a review removes it from public ratings and notifies the author; restoring adds
          it back. Reviews are never deleted, so moderation history stays complete. Every change
          is recorded.
        </InfoNote>
      </Reveal>

      <div className="mt-4">
        <Link
          to="/admin"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          Back to overview
        </Link>
      </div>

      <ConfirmDialog
        open={moderation !== null}
        title={
          moderation?.action === 'restore'
            ? 'Restore this review?'
            : 'Hide this review from public ratings?'
        }
        description={
          moderation?.action === 'restore'
            ? `The review by ${moderation.authorName} will count towards ${moderation.shopName} again. Open reports are dismissed.`
            : `The review by ${moderation?.authorName ?? 'this customer'} will stop counting towards ${moderation?.shopName ?? 'the shop'}. The author is notified and the decision is logged.`
        }
        confirmLabel={moderation?.action === 'restore' ? 'Restore review' : 'Hide review'}
        tone={moderation?.action === 'restore' ? 'default' : 'danger'}
        loading={moderationMutation.isPending}
        confirmDisabled={
          moderation?.action === 'hide' && note.trim().length < 3
        }
        onConfirm={() => {
          if (moderation) moderationMutation.mutate(moderation)
        }}
        onCancel={() => {
          if (!moderationMutation.isPending) {
            setModeration(null)
            setNote('')
          }
        }}
      >
        {moderation?.action === 'hide' && (
          <div>
            <label
              htmlFor="moderation-note"
              className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
            >
              Reason for hiding
            </label>
            <textarea
              id="moderation-note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Shared with the review author so the decision is transparent."
              className="mt-2 w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-sm text-foreground transition-colors placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
            />
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <p className="text-[0.68rem] text-muted-foreground">
                Required — at least 3 characters.
              </p>
              <span className="text-[0.68rem] tabular-nums text-muted-foreground">
                {note.length}/500
              </span>
            </div>
          </div>
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={dismissTarget !== null}
        title="Dismiss this report?"
        description={
          dismissTarget
            ? `The review by ${dismissTarget.reviewAuthor} stays visible. The reporter is notified that RideLocal reviewed it.`
            : undefined
        }
        confirmLabel="Dismiss report"
        loading={resolveMutation.isPending}
        onConfirm={() => {
          if (dismissTarget) resolveMutation.mutate(dismissTarget)
        }}
        onCancel={() => {
          if (!resolveMutation.isPending) setDismissTarget(null)
        }}
      >
        <div className="flex items-start gap-2.5 rounded-xl border border-border bg-sand/40 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          Only dismiss when the review follows the marketplace rules. If it does not, hide it
          instead so it stops counting towards the shop rating.
        </div>
      </ConfirmDialog>
    </div>
  )
}
