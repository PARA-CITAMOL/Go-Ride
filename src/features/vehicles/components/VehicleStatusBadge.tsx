import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { vehicleStatusConfig } from '../lib/vehicleLabels'
import type { VehicleStatus } from '../types'

export function VehicleStatusBadge({
  status,
  className,
}: {
  status: VehicleStatus
  className?: string
}) {
  const config = vehicleStatusConfig[status]

  return (
    <Badge variant={config.badge} className={cn('gap-1.5', config.className, className)}>
      <span className={cn('size-1.5 shrink-0 rounded-full', config.dot)} aria-hidden="true" />
      {config.label}
    </Badge>
  )
}
