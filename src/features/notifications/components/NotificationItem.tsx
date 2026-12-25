import { cn } from '@/lib/utils'
import { formatNotificationTime, notificationKindMeta } from '../lib/labels'
import type { AppNotification } from '../types'

interface NotificationItemProps {
  notification: AppNotification
  onOpen: (notification: AppNotification) => void
  compact?: boolean
}

export function NotificationItem({ notification, onOpen, compact }: NotificationItemProps) {
  const meta = notificationKindMeta[notification.kind]
  const Icon = meta?.icon ?? notificationKindMeta.payment_updated.icon
  const unread = !notification.readAt

  return (
    <button
      type="button"
      onClick={() => onOpen(notification)}
      className={cn(
        'flex w-full items-start gap-3 border-b border-border/60 px-4 text-left transition-colors last:border-b-0 hover:bg-muted/60',
        compact ? 'py-3' : 'py-4',
        unread && 'bg-sand/40',
      )}
    >
      <span
        className={cn(
          'mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl',
          unread ? 'bg-accent/12 text-accent' : 'bg-muted text-muted-foreground',
        )}
      >
        <Icon className="size-4" aria-hidden="true" />
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-start justify-between gap-2">
          <span
            className={cn(
              'text-xs leading-snug',
              unread ? 'font-semibold text-foreground' : 'font-medium text-foreground/85',
            )}
          >
            {notification.title}
          </span>
          {unread && (
            <span
              className="mt-1 size-1.5 shrink-0 rounded-full bg-accent"
              aria-label="Unread"
            />
          )}
        </span>

        {notification.body && (
          <span
            className={cn(
              'mt-1 block text-[0.72rem] leading-relaxed text-muted-foreground',
              compact && 'line-clamp-2',
            )}
          >
            {notification.body}
          </span>
        )}

        <span className="mt-1 flex flex-wrap items-center gap-2 text-[0.62rem] text-muted-foreground/80">
          <span className="rounded-full border border-border px-1.5 py-px font-medium uppercase tracking-[0.1em] text-muted-foreground/80">
            {meta?.label ?? 'Update'}
          </span>
          {formatNotificationTime(notification.createdAt)}
        </span>
      </span>
    </button>
  )
}
