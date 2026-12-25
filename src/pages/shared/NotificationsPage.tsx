import { Bell, CheckCheck, Inbox, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { EmptyStateCard } from '@/components/common/EmptyStateCard'
import { PageHeading } from '@/components/common/PageHeading'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useToast } from '@/components/ui/toast'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { NotificationItem } from '@/features/notifications/components/NotificationItem'
import { NotificationPreferencesCard } from '@/features/notifications/components/NotificationPreferencesCard'
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationFeed,
  useNotificationPreview,
  type NotificationTab,
} from '@/features/notifications/hooks/useNotifications'
import { notificationHref } from '@/features/notifications/lib/labels'
import type { AppNotification } from '@/features/notifications/types'
import { cn } from '@/lib/utils'

const PAGE_SIZE = 20

const tabs: { id: NotificationTab; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'read', label: 'Read' },
]

function parseTab(value: string | null): NotificationTab {
  if (value === 'unread' || value === 'read') return value
  return 'all'
}

export default function NotificationsPage() {
  const { user, profile } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = parseTab(searchParams.get('tab'))
  const [limit, setLimit] = useState(PAGE_SIZE)

  const userId = user?.id ?? null
  const feed = useNotificationFeed(userId, tab, limit)
  const { unreadCount } = useNotificationPreview(userId)
  const markRead = useMarkNotificationRead(userId)
  const markAll = useMarkAllNotificationsRead(userId)

  const notifications = feed.data ?? []
  const hasMore = notifications.length === limit

  function changeTab(next: NotificationTab) {
    setLimit(PAGE_SIZE)
    setSearchParams(next === 'all' ? {} : { tab: next }, { replace: true })
  }

  function openNotification(notification: AppNotification) {
    if (!notification.readAt) markRead.mutate(notification.id)
    const href = notificationHref(notification, profile?.role)
    if (href) navigate(href)
  }

  async function handleMarkAll() {
    try {
      await markAll.mutateAsync()
      toast('All notifications marked as read', { tone: 'success' })
    } catch {
      toast('Could not mark notifications as read', {
        tone: 'error',
        description: 'Nothing changed. Please try again.',
      })
    }
  }

  return (
    <div>
      <PageHeading
        size="compact"
        eyebrow="Inbox"
        title="Notifications"
        description="Every booking, listing and account update for your workspace, newest first."
      />

      <div className="mt-8 grid gap-4 lg:grid-cols-[1.55fr_1fr] lg:items-start">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              role="group"
              aria-label="Filter notifications"
              className="inline-flex items-center gap-1 rounded-full border border-border bg-card p-1"
            >
              {tabs.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={tab === item.id}
                  onClick={() => changeTab(item.id)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors',
                    tab === item.id
                      ? 'bg-primary text-primary-foreground shadow-soft'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {item.label}
                  {item.id === 'unread' && unreadCount > 0 && (
                    <span
                      className={cn(
                        'rounded-full px-1.5 text-[0.6rem] font-bold leading-4',
                        tab === 'unread' ? 'bg-white/20 text-white' : 'bg-accent/15 text-accent',
                      )}
                    >
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </button>
              ))}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={handleMarkAll}
              loading={markAll.isPending}
              disabled={unreadCount === 0}
            >
              <CheckCheck aria-hidden="true" />
              Mark all as read
            </Button>
          </div>

          <Card className="mt-4 overflow-hidden shadow-soft">
            {feed.isPending && (
              <div className="flex items-center justify-center gap-2 px-4 py-14 text-sm text-muted-foreground">
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Loading notifications…
              </div>
            )}

            {!feed.isPending && feed.isError && (
              <div className="px-4 py-14 text-center">
                <p className="text-sm font-medium text-red-700">
                  Could not load your notifications.
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Check your connection and try again.
                </p>
                <Button variant="outline" size="sm" className="mt-4" onClick={() => feed.refetch()}>
                  Retry
                </Button>
              </div>
            )}

            {!feed.isPending && !feed.isError && notifications.length === 0 && (
              <div className="px-4 py-10">
                <EmptyStateCard
                  icon={tab === 'unread' && unreadCount > 0 ? Bell : Inbox}
                  title={
                    tab === 'unread'
                      ? 'You’re all caught up'
                      : tab === 'read'
                        ? 'Nothing read yet'
                        : 'No notifications yet'
                  }
                  description={
                    tab === 'unread'
                      ? 'New booking, listing and account updates will appear here until you open them.'
                      : tab === 'read'
                        ? 'Notifications you open or mark as read will be listed here.'
                        : 'Booking requests, shop decisions, listing reviews and payment updates will appear here as they happen.'
                  }
                  className="shadow-none"
                />
              </div>
            )}

            {notifications.map((notification) => (
              <NotificationItem
                key={notification.id}
                notification={notification}
                onOpen={openNotification}
              />
            ))}
          </Card>

          {hasMore && !feed.isPending && !feed.isError && (
            <div className="mt-4 flex justify-center">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setLimit((value) => value + PAGE_SIZE)}
                loading={feed.isFetching}
              >
                Load older notifications
              </Button>
            </div>
          )}
        </div>

        <NotificationPreferencesCard />
      </div>
    </div>
  )
}
