import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { reviewFormSchema, type ReviewFormValues } from '../schemas/reviewSchemas'
import { RatingInput } from './StarRating'

interface ReviewFormProps {
  initialRating?: number
  initialBody?: string | null
  submitLabel?: string
  onSubmit: (values: ReviewFormValues) => Promise<void>
  onCancel?: () => void
  error?: string | null
}

export function ReviewForm({
  initialRating = 0,
  initialBody = '',
  submitLabel = 'Submit review',
  onSubmit,
  onCancel,
  error,
}: ReviewFormProps) {
  const {
    control,
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ReviewFormValues>({
    resolver: zodResolver(reviewFormSchema),
    defaultValues: {
      rating: initialRating,
      body: initialBody ?? '',
    },
  })

  const body = watch('body') ?? ''

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {error && <FormAlert tone="error">{error}</FormAlert>}

      <div>
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          Your rating
        </p>
        <div className="mt-2">
          <Controller
            control={control}
            name="rating"
            render={({ field, fieldState }) => (
              <div>
                <RatingInput
                  value={field.value}
                  onChange={field.onChange}
                  disabled={isSubmitting}
                  invalid={Boolean(fieldState.error)}
                  describedBy={fieldState.error ? 'review-rating-error' : undefined}
                />
                {fieldState.error && (
                  <p
                    id="review-rating-error"
                    role="alert"
                    className="mt-2 text-xs font-medium text-red-700"
                  >
                    {fieldState.error.message}
                  </p>
                )}
              </div>
            )}
          />
        </div>
      </div>

      <div>
        <label
          htmlFor="review-body"
          className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
        >
          Your experience <span className="normal-case tracking-normal">(optional)</span>
        </label>
        <textarea
          id="review-body"
          rows={5}
          maxLength={1500}
          placeholder="How was the bike, the handover and the shop's communication?"
          className="mt-2 w-full rounded-xl border border-input bg-card px-3.5 py-3 text-sm text-foreground transition-colors placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
          aria-invalid={errors.body ? true : undefined}
          aria-describedby={errors.body ? 'review-body-error' : 'review-body-help'}
          {...register('body')}
        />
        <div className="mt-1.5 flex items-start justify-between gap-3">
          <p id="review-body-help" className="text-[0.68rem] leading-relaxed text-muted-foreground">
            Minimum 10 characters if you write anything. Your first name and last initial are
            shown publicly.
          </p>
          <span className="shrink-0 text-[0.68rem] tabular-nums text-muted-foreground">
            {body.length}/1500
          </span>
        </div>
        {errors.body && (
          <p id="review-body-error" role="alert" className="mt-1 text-xs font-medium text-red-700">
            {errors.body.message}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" loading={isSubmitting}>
          {submitLabel}
        </Button>
        {onCancel && (
          <Button
            type="button"
            variant="ghost"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
        )}
      </div>
    </form>
  )
}
