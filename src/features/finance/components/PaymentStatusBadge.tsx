import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { paymentStatusConfig } from '../lib/paymentLabels'
import type { PaymentStatus } from '../types'

export function PaymentStatusBadge({
  status,
  className,
}: {
  status: PaymentStatus
  className?: string
}) {
  const config = paymentStatusConfig[status]

  return (
    <Badge
      variant={config.badge}
      className={cn('gap-1.5', config.className, className)}
      title={config.description}
    >
      <span className={cn('size-1.5 shrink-0 rounded-full', config.dot)} aria-hidden="true" />
      {config.shortLabel}
    </Badge>
  )
}
