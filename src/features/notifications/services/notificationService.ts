import { requireSupabase } from '@/lib/supabase/client'
import { toNotification, toNotificationPreferences } from '../lib/mappers'
import {
  defaultNotificationPreferences,
  type AppNotification,
  type NotificationPreferences,
  type NotificationPreferencesInput,
  type NotificationPreferencesRow,
  type NotificationRow,
} from '../types'

const NOTIFICATION_COLUMNS =
  'id, user_id, booking_id, kind, title, body, entity_type, entity_id, action_url, metadata, read_at, created_at'

interface NotificationQueryOptions {
  limit?: number
  offset?: number
  unreadOnly?: boolean
  readOnly?: boolean
}

export async function fetchMyNotifications(
  userId: string,
  options: NotificationQueryOptions = {},
): Promise<AppNotification[]> {
  const limit = options.limit ?? 30
  const offset = options.offset ?? 0

  let query = requireSupabase()
    .from('notifications')
    .select(NOTIFICATION_COLUMNS)
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1)

  if (options.unreadOnly) {
    query = query.is('read_at', null)
  } else if (options.readOnly) {
    query = query.not('read_at', 'is', null)
  }

  const { data, error } = await query
  if (error) throw error
  return ((data ?? []) as NotificationRow[]).map(toNotification)
}

export async function fetchUnreadNotificationCount(userId: string): Promise<number> {
  const { count, error } = await requireSupabase()
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .is('read_at', null)

  if (error) throw error
  return count ?? 0
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const { error } = await requireSupabase()
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', notificationId)
    .is('read_at', null)

  if (error) throw error
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  const { error } = await requireSupabase()
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', userId)
    .is('read_at', null)

  if (error) throw error
}

export async function fetchNotificationPreferences(
  userId: string,
): Promise<NotificationPreferences> {
  const { data, error } = await requireSupabase()
    .from('notification_preferences')
    .select(
      'user_id, in_app_enabled, email_enabled, booking_updates, shop_updates, platform_updates, marketing_updates, updated_at',
    )
    .eq('user_id', userId)
    .maybeSingle()

  if (error) throw error
  if (!data) return defaultNotificationPreferences(userId)

  return toNotificationPreferences(data as NotificationPreferencesRow)
}

export async function saveNotificationPreferences(
  userId: string,
  input: NotificationPreferencesInput,
): Promise<NotificationPreferences> {
  const { data, error } = await requireSupabase()
    .from('notification_preferences')
    .upsert(
      {
        user_id: userId,
        in_app_enabled: input.inAppEnabled,
        email_enabled: input.emailEnabled,
        booking_updates: input.bookingUpdates,
        shop_updates: input.shopUpdates,
        platform_updates: input.platformUpdates,
        marketing_updates: input.marketingUpdates,
      },
      { onConflict: 'user_id' },
    )
    .select(
      'user_id, in_app_enabled, email_enabled, booking_updates, shop_updates, platform_updates, marketing_updates, updated_at',
    )
    .single()

  if (error) throw error
  return toNotificationPreferences(data as NotificationPreferencesRow)
}

export function subscribeToNotifications(
  userId: string,
  onChange: () => void,
  onStatus?: (status: string) => void,
): () => void {
  const client = requireSupabase()
  const channel = client
    .channel(`notifications:${userId}:${Math.random().toString(36).slice(2, 10)}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      },
      () => onChange(),
    )
    .subscribe((status) => onStatus?.(status))

  return () => {
    void client.removeChannel(channel)
  }
}
