import { Bell, CheckCheck, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useToast } from '@/components/ui/toast'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { NotificationItem } from './NotificationItem'
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationPreview,
  useNotificationRealtime,
} from '../hooks/useNotifications'
import { notificationHref, notificationsHome } from '../lib/labels'
import type { AppNotification } from '../types'

export function NotificationBell() {
  const { user, profile } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const { notifications, unreadCount, isLoading, isError } = useNotificationPreview(
    user?.id ?? null,
  )
  const realtimeState = useNotificationRealtime(user?.id ?? null)
  const markRead = useMarkNotificationRead(user?.id ?? null)
  const markAll = useMarkAllNotificationsRead(user?.id ?? null)

  useEffect(() => {
    if (!open) return

    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  if (!user) return null

  const inboxHref = notificationsHome(profile?.role)

  function openNotification(notification: AppNotification) {
    setOpen(false)
    if (!notification.readAt) {
      markRead.mutate(notification.id, {
        onError: () =>
          toast('Could not mark notification as read', {
            tone: 'error',
            description: 'It will stay unread until the next successful update.',
          }),
      })
    }
    const href = notificationHref(notification, profile?.role)
    if (href) navigate(href)
  }

  function handleMarkAll() {
    markAll.mutate(undefined, {
      onError: () =>
        toast('Could not mark notifications as read', {
          tone: 'error',
          description: 'Nothing changed. Please try again.',
        }),
    })
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={
          unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'
        }
        aria-haspopup="true"
        aria-expanded={open}
        className="relative inline-flex size-9 items-center justify-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:border-primary/25 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
      >
        <Bell className="size-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[0.58rem] font-bold leading-4 text-accent-foreground">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Notifications"
          className="absolute right-0 top-full z-50 mt-2 w-[min(21rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-border bg-card shadow-float"
        >
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <p className="text-sm font-semibold text-foreground">
              Notifications
              {unreadCount > 0 && (
                <span className="ml-2 rounded-full bg-accent/12 px-1.5 py-0.5 text-[0.6rem] font-bold text-accent">
                  {unreadCount} new
                </span>
              )}
            </p>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAll}
                disabled={markAll.isPending}
                className="inline-flex items-center gap-1 text-[0.68rem] font-medium text-accent transition-colors hover:text-foreground disabled:opacity-60"
              >
                <CheckCheck className="size-3.5" aria-hidden="true" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto">
            {isLoading && (
              <p className="px-4 py-6 text-center text-xs text-muted-foreground">
                Loading notifications…
              </p>
            )}
            {!isLoading && isError && (
              <p className="px-4 py-6 text-center text-xs text-red-600">
                Could not load notifications. Close and reopen to retry.
              </p>
            )}
            {!isLoading && !isError && notifications.length === 0 && (
              <p className="px-4 py-6 text-center text-xs text-muted-foreground">
                No notifications yet. Booking and account updates will appear here.
              </p>
            )}
            {!isLoading &&
              !isError &&
              notifications.map((notification) => (
                <NotificationItem
                  key={notification.id}
                  notification={notification}
                  onOpen={openNotification}
                  compact
                />
              ))}
          </div>

          <div className="border-t border-border bg-muted/30">
            <Link
              to={inboxHref}
              onClick={() => setOpen(false)}
              className="flex items-center justify-between px-4 py-2.5 text-xs font-semibold text-foreground transition-colors hover:text-accent"
            >
              View all notifications
              <ChevronRight className="size-3.5" aria-hidden="true" />
            </Link>
            {realtimeState === 'offline' && (
              <p className="px-4 pb-2 text-[0.62rem] text-muted-foreground">
                Live updates are offline — refreshing every minute.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
