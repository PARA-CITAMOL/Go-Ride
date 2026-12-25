import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Select } from '@/components/ui/select'
import { useToast } from '@/components/ui/toast'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { getReviewErrorMessage } from '../lib/reviewErrors'
import { reviewReportReasons } from '../schemas/reviewSchemas'
import type { ReviewReportReason } from '../types'
import { reportReview } from '../services/reviewService'

interface ReviewReportDialogProps {
  reviewId: string | null
  reviewAuthor?: string
  onClose: () => void
  onReported?: () => void
}

export function ReviewReportDialog({
  reviewId,
  reviewAuthor,
  onClose,
  onReported,
}: ReviewReportDialogProps) {
  const { toast } = useToast()
  const [reason, setReason] = useState<ReviewReportReason>('spam')
  const [details, setDetails] = useState('')
  const [error, setError] = useState<string | null>(null)

  function resetFields() {
    setReason('spam')
    setDetails('')
    setError(null)
  }

  const mutation = useMutation({
    mutationFn: () =>
      reportReview(reviewId ?? '', {
        reason,
        details,
      }),
    onSuccess: () => {
      toast('Report sent', {
        tone: 'success',
        description: 'A RideLocal admin will review this report.',
      })
      resetFields()
      onReported?.()
      onClose()
    },
    onError: (mutationError) => {
      setError(getReviewErrorMessage(mutationError))
    },
  })

  return (
    <ConfirmDialog
      open={Boolean(reviewId)}
      title="Report this review?"
      description={
        reviewAuthor
          ? `Tell RideLocal what is wrong with the review from ${reviewAuthor}. Reports are checked by an admin.`
          : 'Tell RideLocal what is wrong with this review. Reports are checked by an admin.'
      }
      confirmLabel="Send report"
      tone="danger"
      loading={mutation.isPending}
      onConfirm={() => mutation.mutate()}
      onCancel={() => {
        if (!mutation.isPending) {
          resetFields()
          onClose()
        }
      }}
    >
      <div className="space-y-4">
        {error && <FormAlert tone="error">{error}</FormAlert>}

        <div>
          <label
            htmlFor="report-reason"
            className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
          >
            Reason
          </label>
          <Select
            id="report-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value as ReviewReportReason)}
            className="mt-2"
            disabled={mutation.isPending}
          >
            {reviewReportReasons.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label
            htmlFor="report-details"
            className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
          >
            Details <span className="normal-case tracking-normal">(optional)</span>
          </label>
          <textarea
            id="report-details"
            rows={3}
            maxLength={500}
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            placeholder="Add anything that helps the admin check this review."
            className="mt-2 w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-sm text-foreground transition-colors placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
            disabled={mutation.isPending}
          />
          <div className="mt-1 flex items-center justify-between gap-3">
            <p className="text-[0.68rem] text-muted-foreground">
              One report per review. Multiple reports are not created.
            </p>
            <span className="text-[0.68rem] tabular-nums text-muted-foreground">
              {details.length}/500
            </span>
          </div>
        </div>
      </div>
    </ConfirmDialog>
  )
}
