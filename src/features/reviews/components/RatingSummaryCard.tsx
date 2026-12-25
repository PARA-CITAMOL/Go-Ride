import { Star } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/utils'
import { formatAverageRating } from '../lib/reviewLabels'
import type { RatingSummary } from '../types'
import { StarRating } from './StarRating'

interface RatingSummaryCardProps {
  summary: RatingSummary
  title?: string
  showDistribution?: boolean
  className?: string
}

const distributionRows = [5, 4, 3, 2, 1] as const

export function RatingSummaryCard({
  summary,
  title = 'Customer rating',
  showDistribution = true,
  className,
}: RatingSummaryCardProps) {
  const hasReviews = summary.total > 0 && summary.average != null

  return (
    <Card className={cn('p-6', className)}>
      <p className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
        {title}
      </p>

      <div className="mt-3 flex flex-wrap items-end gap-x-5 gap-y-2">
        <span className="text-4xl font-bold tracking-tight text-foreground">
          {hasReviews ? formatAverageRating(summary.average) : '—'}
        </span>
        <div className="pb-0.5">
          <StarRating
            value={summary.average ?? 0}
            size="md"
            label={
              hasReviews
                ? `${formatAverageRating(summary.average)} out of 5 from ${summary.total} ${
                    summary.total === 1 ? 'review' : 'reviews'
                  }`
                : 'No customer reviews yet'
            }
          />
          <p className="mt-1 text-xs text-muted-foreground">
            {hasReviews
              ? `${summary.total} ${summary.total === 1 ? 'review' : 'reviews'} from completed rentals`
              : 'No reviews yet — only completed rentals can be reviewed.'}
          </p>
        </div>
      </div>

      {showDistribution && (
        <div className="mt-6 space-y-2">
          {distributionRows.map((stars) => {
            const count = summary.counts[stars]
            const percentage = summary.total > 0 ? Math.round((count / summary.total) * 100) : 0
            return (
              <div key={stars} className="flex items-center gap-3">
                <span className="inline-flex w-9 shrink-0 items-center gap-1 text-xs font-medium text-muted-foreground">
                  {stars}
                  <Star className="size-3 fill-amber-400 text-amber-500" aria-hidden="true" />
                </span>
                <span
                  className="h-2 flex-1 overflow-hidden rounded-full bg-sand"
                  role="img"
                  aria-label={`${stars} star: ${count} ${
                    count === 1 ? 'review' : 'reviews'
                  }, ${percentage}%`}
                >
                  <span
                    className="block h-full rounded-full bg-amber-400 transition-[width] duration-500"
                    style={{ width: `${percentage}%` }}
                  />
                </span>
                <span className="w-8 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                  {count}
                </span>
              </div>
            )
          })}
        </div>
      )}
    </Card>
  )
}
