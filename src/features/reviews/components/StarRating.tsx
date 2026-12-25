import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'

const starSizes = {
  sm: 'size-3.5',
  md: 'size-4',
  lg: 'size-5',
  xl: 'size-7',
} as const

interface StarRatingProps {
  value: number
  size?: keyof typeof starSizes
  showValue?: boolean
  className?: string
  label?: string
}

export function StarRating({
  value,
  size = 'sm',
  showValue = false,
  className,
  label,
}: StarRatingProps) {
  const clamped = Math.min(5, Math.max(0, value))
  const filled = Math.round(clamped)

  return (
    <span
      className={cn('inline-flex items-center gap-1.5', className)}
      role="img"
      aria-label={label ?? `${clamped.toFixed(1)} out of 5 stars`}
    >
      <span className="inline-flex items-center gap-0.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={cn(
              starSizes[size],
              star <= filled ? 'fill-amber-400 text-amber-500' : 'fill-transparent text-border',
            )}
            strokeWidth={1.6}
          />
        ))}
      </span>
      {showValue && (
        <span className="text-xs font-semibold text-foreground">
          {clamped > 0 ? clamped.toFixed(1) : '—'}
        </span>
      )}
    </span>
  )
}

interface RatingInputProps {
  value: number
  onChange: (value: number) => void
  disabled?: boolean
  invalid?: boolean
  describedBy?: string
}

const ratingWords = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent']

export function RatingInput({
  value,
  onChange,
  disabled = false,
  invalid = false,
  describedBy,
}: RatingInputProps) {
  return (
    <div>
      <div
        role="radiogroup"
        aria-label="Your rating"
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className="flex flex-wrap items-center gap-1.5"
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const checked = value === star
          return (
            <label
              key={star}
              className={cn(
                'group relative grid cursor-pointer place-items-center rounded-xl border p-1.5 transition-all duration-150',
                checked
                  ? 'border-amber-300 bg-amber-50'
                  : 'border-transparent hover:border-border hover:bg-sand/40',
                disabled && 'cursor-not-allowed opacity-60',
              )}
            >
              <input
                type="radio"
                name="rating"
                value={star}
                checked={checked}
                disabled={disabled}
                onChange={() => onChange(star)}
                className="peer sr-only"
              />
              <Star
                className={cn(
                  'size-8 transition-transform duration-150 group-hover:scale-105',
                  star <= value
                    ? 'fill-amber-400 text-amber-500'
                    : 'fill-transparent text-muted-foreground/40',
                )}
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <span className="sr-only">
                {star} {star === 1 ? 'star' : 'stars'}
              </span>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-xl ring-2 ring-transparent transition-colors peer-focus-visible:ring-ring/50"
              />
            </label>
          )
        })}
        <span className="ml-1 text-sm font-medium text-muted-foreground">
          {value > 0 ? ratingWords[value] : 'Select a rating'}
        </span>
      </div>
    </div>
  )
}
