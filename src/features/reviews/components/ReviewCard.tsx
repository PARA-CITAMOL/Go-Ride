import { Flag, Motorbike, ShieldAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { initialsFor } from '@/features/auth/lib/mappers'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { formatReviewDate, reviewStatusLabels } from '../lib/reviewLabels'
import type { ReviewStatus } from '../types'
import { StarRating } from './StarRating'

export interface ReviewCardData {
  id: string
  authorName: string
  rating: number
  body: string | null
  createdAt: string
  updatedAt: string
  vehicleName: string | null
  status?: ReviewStatus
  moderationNote?: string | null
}

interface ReviewCardProps {
  review: ReviewCardData
  context?: ReactNode
  onReport?: () => void
  reportDisabled?: boolean
  actions?: ReactNode
  className?: string
}

export function ReviewCard({
  review,
  context,
  onReport,
  reportDisabled = false,
  actions,
  className,
}: ReviewCardProps) {
  const edited =
    review.updatedAt &&
    new Date(review.updatedAt).getTime() !== new Date(review.createdAt).getTime()
  const hidden = review.status === 'hidden'

  return (
    <article
      className={cn(
        'rounded-2xl border border-border bg-card p-5 transition-colors',
        hidden && 'border-red-200 bg-red-50/40',
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sand text-xs font-semibold text-primary">
            {initialsFor(review.authorName, '')}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-foreground">
              {review.authorName}
            </p>
            <p className="mt-0.5 text-[0.68rem] text-muted-foreground">
              {formatReviewDate(review.createdAt)}
              {edited ? ` · edited ${formatReviewDate(review.updatedAt)}` : ''}
            </p>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <StarRating value={review.rating} size="sm" showValue />
          {hidden && (
            <Badge variant="outline" className="border-red-200 text-red-700">
              <ShieldAlert aria-hidden="true" />
              {reviewStatusLabels.hidden}
            </Badge>
          )}
        </div>
      </div>

      <p
        className={cn(
          'mt-3 whitespace-pre-line text-sm leading-relaxed',
          review.body ? 'text-muted-foreground' : 'italic text-muted-foreground/70',
        )}
      >
        {review.body || 'Rated without written feedback.'}
      </p>

      {hidden && review.moderationNote && (
        <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-900">
          <span className="font-semibold">Moderation note:</span> {review.moderationNote}
        </p>
      )}

      {(review.vehicleName || context || onReport || actions) && (
        <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-border pt-3">
          {review.vehicleName && (
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <Motorbike className="size-3.5" aria-hidden="true" />
              {review.vehicleName}
            </span>
          )}
          {context}
          <span className="ml-auto flex items-center gap-2">
            {actions}
            {onReport && (
              <button
                type="button"
                onClick={onReport}
                disabled={reportDisabled}
                className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[0.68rem] font-medium text-muted-foreground transition-colors hover:bg-sand hover:text-foreground disabled:opacity-50"
              >
                <Flag className="size-3" aria-hidden="true" />
                Report
              </button>
            )}
          </span>
        </div>
      )}
    </article>
  )
}
