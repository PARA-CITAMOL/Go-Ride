import type { LucideIcon } from 'lucide-react'
import {
  BadgeCheck,
  Banknote,
  CircleAlert,
  CircleDollarSign,
  Clock3,
  RotateCcw,
  Undo2,
  XCircle,
} from 'lucide-react'
import type {
  PaymentProvider,
  PaymentStatus,
  PayoutStatus,
  RefundStatus,
} from '../types'

export type BadgeVariant = 'default' | 'sand' | 'outline' | 'accent'

interface PaymentStatusConfig {
  label: string
  shortLabel: string
  description: string
  badge: BadgeVariant
  dot: string
  className?: string
  icon: LucideIcon
}

export const paymentStatusConfig: Record<PaymentStatus, PaymentStatusConfig> = {
  unpaid: {
    label: 'Unpaid',
    shortLabel: 'Unpaid',
    description: 'No payment has been recorded for this booking.',
    badge: 'outline',
    dot: 'bg-slate-400',
    icon: Banknote,
  },
  pending: {
    label: 'Payment pending',
    shortLabel: 'Pending',
    description: 'A payment attempt is awaiting confirmation from the provider.',
    badge: 'sand',
    dot: 'bg-amber-500',
    className: 'text-amber-800',
    icon: Clock3,
  },
  advance_due: {
    label: 'Advance due',
    shortLabel: 'Advance due',
    description: 'The booking is confirmed but the shop advance is still outstanding.',
    badge: 'sand',
    dot: 'bg-orange-500',
    className: 'text-orange-800',
    icon: CircleAlert,
  },
  partially_paid: {
    label: 'Partially paid',
    shortLabel: 'Partial',
    description: 'Part of the booking total has been received.',
    badge: 'outline',
    dot: 'bg-sky-500',
    className: 'border-sky-200 bg-sky-50 text-sky-800',
    icon: CircleDollarSign,
  },
  paid: {
    label: 'Paid',
    shortLabel: 'Paid',
    description: 'The recorded payments cover the agreed amount.',
    badge: 'outline',
    dot: 'bg-emerald-500',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    icon: BadgeCheck,
  },
  failed: {
    label: 'Payment failed',
    shortLabel: 'Failed',
    description: 'The last payment attempt did not complete.',
    badge: 'outline',
    dot: 'bg-red-500',
    className: 'border-red-200 bg-red-50 text-red-700',
    icon: XCircle,
  },
  refunded: {
    label: 'Refunded',
    shortLabel: 'Refunded',
    description: 'The recorded amount has been refunded.',
    badge: 'outline',
    dot: 'bg-violet-500',
    className: 'border-violet-200 bg-violet-50 text-violet-800',
    icon: RotateCcw,
  },
  partially_refunded: {
    label: 'Partially refunded',
    shortLabel: 'Part refund',
    description: 'Part of the recorded amount has been refunded.',
    badge: 'outline',
    dot: 'bg-violet-400',
    className: 'border-violet-200 bg-violet-50 text-violet-800',
    icon: Undo2,
  },
}

export const paymentStatusOptions: Array<{ value: PaymentStatus; label: string }> = (
  Object.keys(paymentStatusConfig) as PaymentStatus[]
).map((value) => ({ value, label: paymentStatusConfig[value].label }))

export const paymentProviderLabels: Record<PaymentProvider, string> = {
  bkash: 'bKash',
  nagad: 'Nagad',
  bank_transfer: 'Bank transfer',
  other: 'Other',
}

export const refundStatusLabels: Record<RefundStatus, string> = {
  requested: 'Requested',
  processing: 'Processing',
  completed: 'Completed',
  failed: 'Failed',
  cancelled: 'Cancelled',
}

export const payoutStatusLabels: Record<PayoutStatus, string> = {
  pending: 'Pending',
  processing: 'Processing',
  paid: 'Paid',
  failed: 'Failed',
  cancelled: 'Cancelled',
}

export const PAYMENTS_NOT_ACTIVATED_NOTE =
  'RideLocal does not collect payments online yet. The agreed advance and remaining balance are recorded here so both sides have the same breakdown — payment is arranged directly with the shop.'
