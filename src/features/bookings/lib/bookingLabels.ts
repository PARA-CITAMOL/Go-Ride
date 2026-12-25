import type { LucideIcon } from 'lucide-react'
import {
  Ban,
  CalendarCheck2,
  CircleCheckBig,
  Clock3,
  XCircle,
} from 'lucide-react'
import type { BookingStatus } from '../types'

interface BookingStatusConfig {
  label: string
  badge: 'default' | 'sand' | 'outline' | 'accent'
  dot: string
  icon: LucideIcon
  className?: string
}

export const bookingStatusConfig: Record<BookingStatus, BookingStatusConfig> = {
  pending: {
    label: 'Pending',
    badge: 'sand',
    dot: 'bg-amber-500',
    icon: Clock3,
    className: 'text-amber-800',
  },
  confirmed: {
    label: 'Confirmed',
    badge: 'default',
    dot: 'bg-emerald-300',
    icon: CalendarCheck2,
  },
  rejected: {
    label: 'Declined',
    badge: 'outline',
    dot: 'bg-red-500',
    icon: XCircle,
    className: 'border-red-200 bg-red-50 text-red-700',
  },
  cancelled: {
    label: 'Cancelled',
    badge: 'outline',
    dot: 'bg-slate-400',
    icon: Ban,
  },
  completed: {
    label: 'Completed',
    badge: 'accent',
    dot: 'bg-emerald-400',
    icon: CircleCheckBig,
  },
}

export const bookingStatusOptions: Array<{ value: BookingStatus; label: string }> = (
  Object.keys(bookingStatusConfig) as BookingStatus[]
).map((value) => ({ value, label: bookingStatusConfig[value].label }))

export const bookingStatusHelp: Record<BookingStatus, string> = {
  pending: 'Waiting for the shop to check availability and confirm your request.',
  confirmed: 'The shop confirmed this rental. Contact the shop to arrange handover.',
  rejected: 'The shop declined this request. You can send a new request for other dates.',
  cancelled: 'This request was cancelled and is no longer active.',
  completed: 'The rental was marked completed by the shop after the ride.',
}

export const TIMEZONE = 'Asia/Dhaka'
export const CURRENCY_SYMBOL = '৳'
