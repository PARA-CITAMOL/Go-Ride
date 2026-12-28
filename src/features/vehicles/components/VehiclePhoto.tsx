import { cn } from '@/lib/utils'

interface VehiclePhotoProps {
  src: string
  alt: string
  className?: string
  imageClassName?: string
  loading?: 'lazy' | 'eager'
}

export function VehiclePhoto({
  src,
  alt,
  className,
  imageClassName,
  loading,
}: VehiclePhotoProps) {
  return (
    <div className={cn('relative size-full overflow-hidden bg-sand', className)}>
      <img
        src={src}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 size-full scale-110 object-cover blur-2xl"
      />
      <img
        src={src}
        alt={alt}
        loading={loading}
        className={cn('relative size-full object-contain', imageClassName)}
      />
    </div>
  )
}
