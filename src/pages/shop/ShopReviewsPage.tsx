import { ArrowRight, Star } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyStateCard } from '@/components/common/EmptyStateCard'
import { PageHeading } from '@/components/common/PageHeading'
import { InfoNote } from '@/components/common/InfoNote'
import { Reveal } from '@/components/common/Reveal'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { getReviewErrorMessage } from '@/features/reviews/lib/reviewErrors'
import { useShopRatingSummary, useShopReviews } from '@/features/reviews/hooks/useReviews'
import { RatingSummaryCard } from '@/features/reviews/components/RatingSummaryCard'
import { ReviewCard } from '@/features/reviews/components/ReviewCard'
import { ReviewReportDialog } from '@/features/reviews/components/ReviewReportDialog'

export default function ShopReviewsPage() {
  const { shops } = useAuth()
  const [limit, setLimit] = useState(20)
  const [reporting, setReporting] = useState<{ id: string; author: string } | null>(null)

  const shop =
    (shops.find((access) => access.shop.verificationStatus === 'approved') ?? shops[0])?.shop ??
    null

  const summaryQuery = useShopRatingSummary(shop?.id)
  const reviewsQuery = useShopReviews(shop?.id, limit, Boolean(shop))

  const summary = summaryQuery.data
  const reviews = reviewsQuery.data ?? []
  const error = summaryQuery.error ?? reviewsQuery.error
  const isPending = summaryQuery.isPending || reviewsQuery.isPending
  const hasMore = reviews.length === limit

  if (!shop) {
    return (
      <EmptyStateCard
        icon={Star}
        title="No shop linked to this account"
        description="Reviews appear here once your shop is approved and customers complete rentals."
      >
        <Link to="/shop/application" className={buttonVariants()}>
          View application status
        </Link>
      </EmptyStateCard>
    )
  }

  return (
    <div>
      <Reveal>
        <PageHeading
          size="compact"
          eyebrow="Reviews"
          title="Customer feedback"
          description="Ratings from customers with a completed rental at your shop. RideLocal moderates reported reviews — shops cannot edit or delete them."
        />
      </Reveal>

      {error && (
        <div className="mt-6">
          <FormAlert tone="error" title="Could not load reviews">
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
        </div>
      )}

      {isPending && (
        <div className="mt-6 space-y-4">
          <Card className="p-6">
            <Skeleton className="h-3 w-24" />
            <div className="mt-4 flex items-end gap-4">
              <Skeleton className="h-10 w-16" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-44" />
              </div>
            </div>
            <div className="mt-5 space-y-2">
              {[0, 1, 2, 3, 4].map((row) => (
                <Skeleton key={row} className="h-2 w-full" />
              ))}
            </div>
          </Card>
          <Skeleton className="h-40 w-full rounded-2xl" />
        </div>
      )}

      {!isPending && !error && summary && reviews.length === 0 && (
        <div className="mt-6">
          <EmptyStateCard
            icon={Star}
            title="No reviews yet"
            description="When a customer completes a rental with your shop, they can rate the experience. Only real completed bookings can leave a review."
          >
            <Link to="/shop/bookings" className={buttonVariants({ variant: 'outline' })}>
              View bookings
            </Link>
          </EmptyStateCard>
        </div>
      )}

      {!isPending && !error && summary && reviews.length > 0 && (
        <>
          <div className="mt-6">
            <RatingSummaryCard summary={summary} />
          </div>

          <div className="mt-4 space-y-3">
            {reviews.map((review) => (
              <ReviewCard
                key={review.id}
                review={review}
                context={
                  <span className="text-xs text-muted-foreground">
                    Booking {review.bookingReference}
                  </span>
                }
                onReport={() => setReporting({ id: review.id, author: review.authorName })}
              />
            ))}
          </div>

          {hasMore && (
            <div className="mt-4 flex justify-center">
              <Button
                variant="outline"
                size="sm"
                loading={reviewsQuery.isFetching}
                onClick={() => setLimit((current) => current + 20)}
              >
                Load more reviews
              </Button>
            </div>
          )}
        </>
      )}

      <Reveal delay={120}>
        <InfoNote className="mt-6">
          Public ratings use published reviews only. If a review breaks the marketplace rules,
          report it instead of contacting the customer directly — a RideLocal admin decides
          whether to hide it.
        </InfoNote>
      </Reveal>

      <div className="mt-4">
        <Link
          to="/shop/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          Back to overview
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>

      <ReviewReportDialog
        reviewId={reporting?.id ?? null}
        reviewAuthor={reporting?.author}
        onClose={() => setReporting(null)}
      />
    </div>
  )
}
