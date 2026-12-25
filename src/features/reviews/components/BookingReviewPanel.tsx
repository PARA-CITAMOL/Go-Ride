import { useMutation, useQueryClient } from '@tanstack/react-query'
import { MessageSquarePlus, Pencil, ShieldAlert, Star } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/components/ui/toast'
import { FormAlert } from '@/features/auth/components/FormAlert'
import type { Booking } from '@/features/bookings/types'
import { cn } from '@/lib/utils'
import { useBookingReview, reviewKeys } from '../hooks/useReviews'
import { getReviewErrorMessage } from '../lib/reviewErrors'
import { formatReviewDate } from '../lib/reviewLabels'
import type { ReviewFormValues } from '../schemas/reviewSchemas'
import { submitBookingReview, updateBookingReview } from '../services/reviewService'
import { ReviewForm } from './ReviewForm'
import { StarRating } from './StarRating'

type EditorMode = 'closed' | 'create' | 'edit'

export function BookingReviewPanel({ booking }: { booking: Booking }) {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [mode, setMode] = useState<EditorMode>('closed')
  const [formError, setFormError] = useState<string | null>(null)

  const reviewQuery = useBookingReview(booking.id, booking.status === 'completed')
  const review = reviewQuery.data ?? null

  const saveMutation = useMutation({
    mutationFn: (values: ReviewFormValues) =>
      review
        ? updateBookingReview(review.id, values)
        : submitBookingReview(booking.id, values),
    onMutate: () => setFormError(null),
    onSuccess: async (saved) => {
      setMode('closed')
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: reviewKeys.bookingReview(booking.id) }),
        queryClient.invalidateQueries({ queryKey: ['shop-rating-summary', saved.shopId] }),
        queryClient.invalidateQueries({ queryKey: ['public-shop-reviews', saved.shopId] }),
        queryClient.invalidateQueries({ queryKey: ['shop-reviews', saved.shopId] }),
        queryClient.invalidateQueries({ queryKey: ['admin-reviews'] }),
        queryClient.invalidateQueries({ queryKey: ['admin-review-reports'] }),
      ])
      toast(review ? 'Review updated' : 'Review published', {
        tone: 'success',
        description: review
          ? 'Your updated rating and feedback are saved.'
          : `Thanks for reviewing ${booking.shopName}. Your review now counts towards their rating.`,
      })
    },
    onError: (error) => setFormError(getReviewErrorMessage(error)),
  })

  if (booking.status !== 'completed') return null

  const hidden = review?.status === 'hidden'
  const editing = mode === 'create' || mode === 'edit'

  async function handleSubmit(values: ReviewFormValues) {
    try {
      await saveMutation.mutateAsync(values)
    } catch {
      return
    }
  }

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold">Your review</h2>
        {review && (
          <Badge variant={hidden ? 'outline' : 'sand'} className={cn(hidden && 'border-red-200 text-red-700')}>
            {hidden ? (
              <>
                <ShieldAlert aria-hidden="true" />
                Hidden by moderation
              </>
            ) : (
              <>
                <Star aria-hidden="true" />
                Published
              </>
            )}
          </Badge>
        )}
      </div>

      {reviewQuery.isPending && (
        <div className="mt-4 space-y-3">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      )}

      {reviewQuery.isError && (
        <div className="mt-4">
          <FormAlert tone="error" title="Could not load your review">
            {getReviewErrorMessage(reviewQuery.error)}
          </FormAlert>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => void reviewQuery.refetch()}
          >
            Try again
          </Button>
        </div>
      )}

      {!reviewQuery.isPending && !reviewQuery.isError && !review && !editing && (
        <div className="mt-4">
          <p className="text-sm leading-relaxed text-muted-foreground">
            This rental is complete. Share how the bike, the handover and the shop’s
            communication went — your review helps other riders choose with confidence.
          </p>
          <Button size="sm" className="mt-4" onClick={() => setMode('create')}>
            <MessageSquarePlus aria-hidden="true" />
            Write a review
          </Button>
          <p className="mt-3 text-xs text-muted-foreground">
            One review per completed booking. You can edit it later while it stays published.
          </p>
        </div>
      )}

      {!reviewQuery.isPending && !reviewQuery.isError && !review && mode === 'create' && (
        <div className="mt-4">
          <ReviewForm
            submitLabel="Publish review"
            onSubmit={handleSubmit}
            onCancel={() => {
              setMode('closed')
              setFormError(null)
            }}
            error={formError}
          />
        </div>
      )}

      {!reviewQuery.isPending && !reviewQuery.isError && review && !editing && (
        <div className="mt-4">
          <div className="flex flex-wrap items-center gap-3">
            <StarRating value={review.rating} size="md" showValue />
            <span className="text-xs text-muted-foreground">
              {formatReviewDate(review.createdAt)}
            </span>
          </div>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
            {review.body || 'Rated without written feedback.'}
          </p>

          {hidden && (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-900">
              <p className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-red-700">
                Moderation note
              </p>
              <p className="mt-1 leading-relaxed">
                {review.moderationNote ||
                  'RideLocal hid this review after a moderation check.'}{' '}
                Hidden reviews do not count towards the shop rating and cannot be edited here.
              </p>
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {!hidden && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setFormError(null)
                  setMode('edit')
                }}
              >
                <Pencil aria-hidden="true" />
                Edit review
              </Button>
            )}
            <span className="text-xs text-muted-foreground">
              One review per booking.
            </span>
          </div>
        </div>
      )}

      {!reviewQuery.isPending && !reviewQuery.isError && review && mode === 'edit' && (
        <div className="mt-4">
          <ReviewForm
            key={review.id}
            initialRating={review.rating}
            initialBody={review.body}
            submitLabel="Save changes"
            onSubmit={handleSubmit}
            onCancel={() => {
              setMode('closed')
              setFormError(null)
            }}
            error={formError}
          />
        </div>
      )}
    </Card>
  )
}
