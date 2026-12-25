export type NotificationKind =
  | 'booking_requested'
  | 'booking_submitted'
  | 'booking_confirmed'
  | 'booking_rejected'
  | 'booking_cancelled'
  | 'booking_completed'
  | 'payment_updated'
  | 'shop_application_submitted'
  | 'shop_application_approved'
  | 'shop_application_rejected'
  | 'shop_suspended'
  | 'vehicle_listing_submitted'
  | 'vehicle_listing_approved'
  | 'vehicle_listing_rejected'
  | 'review_submitted'
  | 'review_reported'
  | 'review_moderation'

export type NotificationEntityType = 'booking' | 'shop' | 'vehicle' | 'review'

export interface NotificationRow {
  id: string
  user_id: string
  booking_id: string | null
  kind: NotificationKind
  title: string
  body: string | null
  entity_type: NotificationEntityType | null
  entity_id: string | null
  action_url: string | null
  metadata: Record<string, unknown> | null
  read_at: string | null
  created_at: string
}

export interface AppNotification {
  id: string
  userId: string
  bookingId: string | null
  kind: NotificationKind
  title: string
  body: string | null
  entityType: NotificationEntityType | null
  entityId: string | null
  actionUrl: string | null
  metadata: Record<string, unknown>
  readAt: string | null
  createdAt: string
}

export interface NotificationPreferencesRow {
  user_id: string
  in_app_enabled: boolean
  email_enabled: boolean
  booking_updates: boolean
  shop_updates: boolean
  platform_updates: boolean
  marketing_updates: boolean
  updated_at: string
}

export interface NotificationPreferences {
  userId: string
  inAppEnabled: boolean
  emailEnabled: boolean
  bookingUpdates: boolean
  shopUpdates: boolean
  platformUpdates: boolean
  marketingUpdates: boolean
  updatedAt: string
}

export interface NotificationPreferencesInput {
  inAppEnabled: boolean
  emailEnabled: boolean
  bookingUpdates: boolean
  shopUpdates: boolean
  platformUpdates: boolean
  marketingUpdates: boolean
}

export function defaultNotificationPreferences(userId: string): NotificationPreferences {
  return {
    userId,
    inAppEnabled: true,
    emailEnabled: false,
    bookingUpdates: true,
    shopUpdates: true,
    platformUpdates: true,
    marketingUpdates: false,
    updatedAt: new Date(0).toISOString(),
  }
}
