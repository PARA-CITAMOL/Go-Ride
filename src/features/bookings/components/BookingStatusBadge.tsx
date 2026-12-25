import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { bookingStatusConfig } from '../lib/bookingLabels'
import type { BookingStatus } from '../types'

export function BookingStatusBadge({
  status,
  className,
}: {
  status: BookingStatus
  className?: string
}) {
  const config = bookingStatusConfig[status]

  return (
    <Badge variant={config.badge} className={cn('gap-1.5', config.className, className)}>
      <span className={cn('size-1.5 shrink-0 rounded-full', config.dot)} aria-hidden="true" />
      {config.label}
    </Badge>
  )
}
