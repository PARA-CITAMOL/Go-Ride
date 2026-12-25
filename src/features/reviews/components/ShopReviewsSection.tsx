import { MessageSquare, Star } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { getReviewErrorMessage } from '../lib/reviewErrors'
import { usePublicShopReviews, useShopRatingSummary } from '../hooks/useReviews'
import { RatingSummaryCard } from './RatingSummaryCard'
import { ReviewCard } from './ReviewCard'
import { ReviewReportDialog } from './ReviewReportDialog'

export function ShopReviewsSection({ shopId }: { shopId: string }) {
  const { profile } = useAuth()
  const [limit, setLimit] = useState(5)
  const [reporting, setReporting] = useState<{ id: string; author: string } | null>(null)

  const summaryQuery = useShopRatingSummary(shopId)
  const reviewsQuery = usePublicShopReviews(shopId, limit)

  const summary = summaryQuery.data
  const reviews = reviewsQuery.data ?? []
  const isPending = summaryQuery.isPending || reviewsQuery.isPending
  const error = summaryQuery.error ?? reviewsQuery.error
  const hasMore = summary ? reviews.length < summary.total : false

  if (isPending) {
    return (
      <div className="space-y-4">
        <Card className="p-6">
          <Skeleton className="h-3 w-24" />
          <div className="mt-4 flex items-end gap-4">
            <Skeleton className="h-10 w-16" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-40" />
            </div>
          </div>
          <div className="mt-6 space-y-2">
            {[0, 1, 2, 3, 4].map((row) => (
              <Skeleton key={row} className="h-2 w-full" />
            ))}
          </div>
        </Card>
      </div>
    )
  }

  if (error) {
    return (
      <Card className="p-6">
        <h2 className="text-base font-semibold">Ratings &amp; reviews</h2>
        <FormAlert tone="error" className="mt-4" title="Could not load reviews">
          {getReviewErrorMessage(error)}
        </FormAlert>
        <Button
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={() => {
            void summaryQuery.refetch()
            void reviewsQuery.refetch()
          }}
        >
          Try again
        </Button>
      </Card>
    )
  }

  if (!summary || summary.total === 0) {
    return (
      <Card className="p-6">
        <h2 className="text-base font-semibold">Ratings &amp; reviews</h2>
        <div className="mt-4 rounded-2xl border border-dashed border-border bg-background p-6 text-center">
          <span className="mx-auto grid size-11 place-items-center rounded-xl bg-sand text-primary">
            <Star className="size-5" strokeWidth={1.7} aria-hidden="true" />
          </span>
          <p className="mt-3 text-sm font-medium text-foreground">No reviews yet</p>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
            Reviews appear here after customers complete a rental with this shop.
          </p>
        </div>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <RatingSummaryCard summary={summary} title="Ratings & reviews" />

      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold">Customer feedback</h2>
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
            <MessageSquare className="size-3.5" aria-hidden="true" />
            From completed rentals only
          </span>
        </div>

        <div className="mt-4 space-y-3">
          {reviews.map((review) => (
            <ReviewCard
              key={review.id}
              review={review}
              onReport={
                profile
                  ? () => setReporting({ id: review.id, author: review.authorName })
                  : undefined
              }
            />
          ))}
        </div>

        {hasMore && (
          <div className="mt-4 flex justify-center">
            <Button
              variant="outline"
              size="sm"
              loading={reviewsQuery.isFetching}
              onClick={() => setLimit((current) => current + 5)}
            >
              Show more reviews
            </Button>
          </div>
        )}
      </Card>

      <ReviewReportDialog
        reviewId={reporting?.id ?? null}
        reviewAuthor={reporting?.author}
        onClose={() => setReporting(null)}
      />
    </div>
  )
}
