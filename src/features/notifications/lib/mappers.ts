import type {
  AppNotification,
  NotificationPreferences,
  NotificationPreferencesRow,
  NotificationRow,
} from '../types'

export function toNotification(row: NotificationRow): AppNotification {
  return {
    id: row.id,
    userId: row.user_id,
    bookingId: row.booking_id,
    kind: row.kind,
    title: row.title,
    body: row.body,
    entityType: row.entity_type,
    entityId: row.entity_id,
    actionUrl: row.action_url,
    metadata: row.metadata ?? {},
    readAt: row.read_at,
    createdAt: row.created_at,
  }
}

export function toNotificationPreferences(
  row: NotificationPreferencesRow,
): NotificationPreferences {
  return {
    userId: row.user_id,
    inAppEnabled: row.in_app_enabled,
    emailEnabled: row.email_enabled,
    bookingUpdates: row.booking_updates,
    shopUpdates: row.shop_updates,
    platformUpdates: row.platform_updates,
    marketingUpdates: row.marketing_updates,
    updatedAt: row.updated_at,
  }
}
