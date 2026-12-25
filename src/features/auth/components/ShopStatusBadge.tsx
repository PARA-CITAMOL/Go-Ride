import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { VerificationStatus } from '../types'

const statusConfig: Record<
  VerificationStatus,
  {
    label: string
    variant: 'default' | 'sand' | 'outline'
    dot: string
    className?: string
  }
> = {
  approved: {
    label: 'Approved',
    variant: 'default',
    dot: 'bg-emerald-300',
  },
  pending: {
    label: 'Pending review',
    variant: 'sand',
    dot: 'bg-amber-500',
  },
  rejected: {
    label: 'Rejected',
    variant: 'outline',
    dot: 'bg-red-500',
    className: 'border-red-200 bg-red-50 text-red-700',
  },
  suspended: {
    label: 'Suspended',
    variant: 'outline',
    dot: 'bg-amber-600',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
  },
}

export function ShopStatusBadge({
  status,
  className,
}: {
  status: VerificationStatus
  className?: string
}) {
  const config = statusConfig[status]

  return (
    <Badge variant={config.variant} className={cn('gap-1.5', config.className, className)}>
      <span className={cn('size-1.5 shrink-0 rounded-full', config.dot)} aria-hidden="true" />
      {config.label}
    </Badge>
  )
}
