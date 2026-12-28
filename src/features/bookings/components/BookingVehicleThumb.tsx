import { Motorbike } from 'lucide-react'
import { cn } from '@/lib/utils'

export function BookingVehicleThumb({
  imageUrl,
  className,
}: {
  imageUrl: string | null
  className?: string
}) {
  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center overflow-hidden rounded-xl border border-border bg-sand',
        className,
      )}
    >
      {imageUrl ? (
        <img src={imageUrl} alt="" loading="lazy" className="size-full object-contain" />
      ) : (
        <Motorbike className="size-5 text-primary/50" strokeWidth={1.5} aria-hidden="true" />
      )}
    </span>
  )
}
