import {
  BadgeCheck,
  Ban,
  Bike,
  CalendarCheck2,
  CalendarClock,
  CalendarPlus,
  CalendarX2,
  CircleDollarSign,
  Flag,
  ShieldAlert,
  ShieldCheck,
  Star,
  Store,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { AppRole } from '@/features/auth/types'
import type { AppNotification, NotificationKind } from '../types'

interface NotificationKindMeta {
  label: string
  icon: LucideIcon
  tone: 'sand' | 'accent' | 'outline'
}

export const notificationKindMeta: Record<NotificationKind, NotificationKindMeta> = {
  booking_requested: { label: 'New request', icon: CalendarClock, tone: 'accent' },
  booking_submitted: { label: 'Request sent', icon: CalendarPlus, tone: 'sand' },
  booking_confirmed: { label: 'Confirmed', icon: CalendarCheck2, tone: 'accent' },
  booking_rejected: { label: 'Declined', icon: CalendarX2, tone: 'outline' },
  booking_cancelled: { label: 'Cancelled', icon: Ban, tone: 'outline' },
  booking_completed: { label: 'Completed', icon: BadgeCheck, tone: 'sand' },
  payment_updated: { label: 'Payment', icon: CircleDollarSign, tone: 'sand' },
  shop_application_submitted: { label: 'Shop application', icon: Store, tone: 'accent' },
  shop_application_approved: { label: 'Shop approved', icon: Store, tone: 'accent' },
  shop_application_rejected: { label: 'Application declined', icon: Store, tone: 'outline' },
  shop_suspended: { label: 'Shop suspended', icon: ShieldAlert, tone: 'outline' },
  vehicle_listing_submitted: { label: 'Listing submitted', icon: Bike, tone: 'accent' },
  vehicle_listing_approved: { label: 'Listing approved', icon: Bike, tone: 'sand' },
  vehicle_listing_rejected: { label: 'Listing declined', icon: Bike, tone: 'outline' },
  review_submitted: { label: 'New review', icon: Star, tone: 'sand' },
  review_reported: { label: 'Review reported', icon: Flag, tone: 'accent' },
  review_moderation: { label: 'Moderation update', icon: ShieldCheck, tone: 'sand' },
}

const TIMEZONE = 'Asia/Dhaka'

export function formatNotificationTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  const diffMs = Date.now() - date.getTime()
  if (diffMs >= 0) {
    if (diffMs < 60_000) return 'Just now'
    if (diffMs < 3_600_000) return `${Math.floor(diffMs / 60_000)} min ago`
    if (diffMs < 86_400_000) return `${Math.floor(diffMs / 3_600_000)} h ago`
  }

  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: TIMEZONE,
  }).format(date)
}

function safeInternalPath(value: string | null): string | null {
  if (!value) return null
  if (!value.startsWith('/') || value.startsWith('//')) return null
  return value
}

export function notificationHref(
  notification: AppNotification,
  role: AppRole | undefined,
): string | null {
  const stored = safeInternalPath(notification.actionUrl)
  if (stored) return stored

  if (!notification.bookingId) return null
  if (role === 'shop_owner') return `/shop/bookings/${notification.bookingId}`
  if (role === 'admin') return '/admin/bookings'
  return `/dashboard/bookings/${notification.bookingId}`
}

export function notificationsHome(role: AppRole | undefined): string {
  if (role === 'admin') return '/admin/notifications'
  if (role === 'shop_owner') return '/shop/notifications'
  return '/dashboard/notifications'
}
