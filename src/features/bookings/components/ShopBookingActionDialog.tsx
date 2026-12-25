import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Label } from '@/components/ui/label'
import { useToast } from '@/components/ui/toast'
import { getBookingErrorMessage } from '../lib/bookingErrors'
import { formatBookingDate } from '../lib/bookingMath'
import {
  completeBooking,
  confirmBooking,
  rejectBooking,
} from '../services/bookingService'
import type { Booking } from '../types'

export type ShopBookingAction = 'confirm' | 'reject' | 'complete'

const textareaClass =
  'mt-2 min-h-20 w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-sm text-foreground transition-colors placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25'

const copy: Record<
  ShopBookingAction,
  {
    title: string
    description: (booking: Booking) => string
    confirmLabel: string
    cancelLabel: string
    tone: 'default' | 'danger'
    noteLabel?: string
    notePlaceholder?: string
    successTitle: string
  }
> = {
  confirm: {
    title: 'Confirm this booking?',
    description: (booking) =>
      `${booking.bookingReference}: confirm ${booking.vehicleName} for ${booking.customerName} from ${formatBookingDate(booking.pickupDate)} to ${formatBookingDate(booking.returnDate)}? The ride is then reserved for these dates.`,
    confirmLabel: 'Confirm booking',
    cancelLabel: 'Not yet',
    tone: 'default',
    noteLabel: 'Note to customer (optional)',
    notePlaceholder: 'Share handover instructions, documents to bring or pickup details.',
    successTitle: 'Booking confirmed',
  },
  reject: {
    title: 'Decline this request?',
    description: (booking) =>
      `${booking.bookingReference}: decline ${booking.customerName}'s request for ${booking.vehicleName}? The customer sees your reason if you add one. This cannot be undone.`,
    confirmLabel: 'Decline request',
    cancelLabel: 'Keep pending',
    tone: 'danger',
    noteLabel: 'Reason (optional)',
    notePlaceholder: 'For example: the ride is already booked, or the dates cannot be covered.',
    successTitle: 'Request declined',
  },
  complete: {
    title: 'Mark this rental completed?',
    description: (booking) =>
      `${booking.bookingReference}: mark the ${booking.vehicleName} rental for ${booking.customerName} as completed? Do this after the ride has been returned. The customer will be notified.`,
    confirmLabel: 'Mark completed',
    cancelLabel: 'Not yet',
    tone: 'default',
    successTitle: 'Rental marked completed',
  },
}

export function ShopBookingActionDialog({
  booking,
  action,
  onClose,
}: {
  booking: Booking | null
  action: ShopBookingAction | null
  onClose: () => void
}) {
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<{ bookingId: string; text: string }>({
    bookingId: '',
    text: '',
  })

  const note = booking && draft.bookingId === booking.id ? draft.text : ''

  const mutation = useMutation({
    mutationFn: async (): Promise<Booking> => {
      if (!booking || !action) throw new Error('No booking action selected.')
      const trimmed = note.trim()
      if (action === 'confirm') return confirmBooking(booking.id, trimmed || null)
      if (action === 'reject') return rejectBooking(booking.id, trimmed || null)
      return completeBooking(booking.id)
    },
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['shop-bookings'] })
      queryClient.invalidateQueries({ queryKey: ['customer-bookings'] })
      queryClient.invalidateQueries({ queryKey: ['admin-bookings'] })
      queryClient.invalidateQueries({ queryKey: ['booking', updated.id] })
      queryClient.invalidateQueries({ queryKey: ['vehicle-booking-schedule'] })
      queryClient.invalidateQueries({ queryKey: ['shop-booking-counts'] })
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
      if (action) {
        toast(copy[action].successTitle, {
          tone: 'success',
          description: `Reference ${updated.bookingReference} · ${updated.customerName}`,
        })
      }
      onClose()
    },
  })

  const config = action ? copy[action] : null

  return (
    <ConfirmDialog
      open={booking !== null && action !== null}
      title={config?.title ?? ''}
      description={booking && config ? config.description(booking) : undefined}
      confirmLabel={config?.confirmLabel}
      cancelLabel={config?.cancelLabel}
      tone={config?.tone}
      loading={mutation.isPending}
      onConfirm={() => mutation.mutate()}
      onCancel={() => {
        if (!mutation.isPending) onClose()
      }}
    >
      {booking && action && action !== 'complete' && (
        <>
          <Label htmlFor={`shop-booking-${action}-note`}>{copy[action].noteLabel}</Label>
          <textarea
            id={`shop-booking-${action}-note`}
            value={note}
            onChange={(event) =>
              setDraft({ bookingId: booking.id, text: event.target.value })
            }
            maxLength={500}
            placeholder={copy[action].notePlaceholder}
            className={textareaClass}
          />
        </>
      )}
      {mutation.isError && (
        <p role="alert" className="mt-2 text-xs font-medium text-red-600">
          {getBookingErrorMessage(mutation.error)}
        </p>
      )}
    </ConfirmDialog>
  )
}
