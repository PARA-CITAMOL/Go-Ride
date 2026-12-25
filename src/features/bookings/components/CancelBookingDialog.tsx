import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Label } from '@/components/ui/label'
import { useToast } from '@/components/ui/toast'
import { getBookingErrorMessage } from '../lib/bookingErrors'
import { cancelBooking } from '../services/bookingService'
import type { Booking } from '../types'

const textareaClass =
  'mt-2 min-h-20 w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-sm text-foreground transition-colors placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25'

export function CancelBookingDialog({
  booking,
  onClose,
}: {
  booking: Booking | null
  onClose: () => void
}) {
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<{ bookingId: string; text: string } | null>(null)

  const reason = booking && draft?.bookingId === booking.id ? draft.text : ''

  const cancelMutation = useMutation({
    mutationFn: ({ id, note }: { id: string; note: string | null }) =>
      cancelBooking(id, note),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['customer-bookings'] })
      queryClient.invalidateQueries({ queryKey: ['booking', updated.id] })
      queryClient.invalidateQueries({ queryKey: ['shop-bookings'] })
      queryClient.invalidateQueries({ queryKey: ['admin-bookings'] })
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
      toast('Booking cancelled', {
        tone: 'success',
        description: `Reference ${updated.bookingReference} is now cancelled.`,
      })
      onClose()
    },
  })

  return (
    <ConfirmDialog
      open={booking !== null}
      title="Cancel this booking request?"
      description={
        booking
          ? `This cancels ${booking.bookingReference} (${booking.vehicleName} with ${booking.shopName}). You can send a new request later if the ride is still available.`
          : undefined
      }
      confirmLabel="Cancel booking"
      cancelLabel="Keep booking"
      tone="danger"
      loading={cancelMutation.isPending}
      onConfirm={() => {
        if (!booking) return
        const note = reason.trim()
        cancelMutation.mutate({ id: booking.id, note: note ? note : null })
      }}
      onCancel={() => {
        if (!cancelMutation.isPending) onClose()
      }}
    >
      <Label htmlFor="cancel-booking-reason">Reason (optional)</Label>
      <textarea
        id="cancel-booking-reason"
        value={reason}
        onChange={(event) => {
          if (!booking) return
          setDraft({ bookingId: booking.id, text: event.target.value })
        }}
        maxLength={500}
        placeholder="Let the shop know why you are cancelling."
        className={textareaClass}
      />
      {cancelMutation.isError && (
        <p role="alert" className="mt-2 text-xs font-medium text-red-600">
          {getBookingErrorMessage(cancelMutation.error)}
        </p>
      )}
    </ConfirmDialog>
  )
}
