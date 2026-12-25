import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import {
  fetchMyNotifications,
  fetchNotificationPreferences,
  fetchUnreadNotificationCount,
  markAllNotificationsRead,
  markNotificationRead,
  saveNotificationPreferences,
  subscribeToNotifications,
} from '../services/notificationService'
import type { NotificationPreferencesInput } from '../types'

export type NotificationTab = 'all' | 'unread' | 'read'

export const notificationKeys = {
  all: ['notifications'] as const,
  preview: (userId: string) => ['notifications', userId, 'preview'] as const,
  count: (userId: string) => ['notifications', userId, 'count'] as const,
  page: (userId: string, tab: NotificationTab, limit: number) =>
    ['notifications', userId, 'page', tab, limit] as const,
  preferences: (userId: string) => ['notification-preferences', userId] as const,
}

export type NotificationRealtimeState = 'connecting' | 'live' | 'offline'

export function useNotificationRealtime(userId: string | null): NotificationRealtimeState {
  const queryClient = useQueryClient()
  const [state, setState] = useState<NotificationRealtimeState>('connecting')

  useEffect(() => {
    if (!userId) return

    const unsubscribe = subscribeToNotifications(
      userId,
      () => {
        void queryClient.invalidateQueries({ queryKey: notificationKeys.all })
      },
      (status) => {
        if (status === 'SUBSCRIBED') setState('live')
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') setState('offline')
        else setState('connecting')
      },
    )

    return unsubscribe
  }, [userId, queryClient])

  return state
}

export function useNotificationPreview(userId: string | null) {
  const listQuery = useQuery({
    queryKey: notificationKeys.preview(userId ?? 'anonymous'),
    queryFn: () => fetchMyNotifications(userId!, { limit: 12 }),
    enabled: Boolean(userId),
    refetchInterval: 60_000,
  })

  const countQuery = useQuery({
    queryKey: notificationKeys.count(userId ?? 'anonymous'),
    queryFn: () => fetchUnreadNotificationCount(userId!),
    enabled: Boolean(userId),
    refetchInterval: 60_000,
  })

  const unreadCount =
    countQuery.data ?? (listQuery.data ?? []).filter((item) => !item.readAt).length

  return {
    notifications: listQuery.data ?? [],
    unreadCount,
    isLoading: listQuery.isPending || countQuery.isPending,
    isError: listQuery.isError || countQuery.isError,
  }
}

export function useNotificationFeed(
  userId: string | null,
  tab: NotificationTab,
  limit: number,
) {
  return useQuery({
    queryKey: notificationKeys.page(userId ?? 'anonymous', tab, limit),
    queryFn: () =>
      fetchMyNotifications(userId!, {
        limit,
        unreadOnly: tab === 'unread',
        readOnly: tab === 'read',
      }),
    enabled: Boolean(userId),
    refetchInterval: 60_000,
  })
}

export function useMarkNotificationRead(userId: string | null) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: markNotificationRead,
    onSuccess: () => {
      if (userId) {
        void queryClient.invalidateQueries({ queryKey: notificationKeys.all })
      }
    },
  })
}

export function useMarkAllNotificationsRead(userId: string | null) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => markAllNotificationsRead(userId!),
    onSuccess: () => {
      if (userId) {
        void queryClient.invalidateQueries({ queryKey: notificationKeys.all })
      }
    },
  })
}

export function useNotificationPreferences(userId: string | null) {
  return useQuery({
    queryKey: notificationKeys.preferences(userId ?? 'anonymous'),
    queryFn: () => fetchNotificationPreferences(userId!),
    enabled: Boolean(userId),
    staleTime: Infinity,
  })
}

export function useSaveNotificationPreferences(userId: string | null) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: NotificationPreferencesInput) =>
      saveNotificationPreferences(userId!, input),
    onSuccess: (saved) => {
      queryClient.setQueryData(notificationKeys.preferences(saved.userId), saved)
    },
  })
}
