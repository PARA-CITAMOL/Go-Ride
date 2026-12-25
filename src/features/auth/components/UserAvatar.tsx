import { cn } from '@/lib/utils'
import { initialsFor } from '../lib/mappers'

interface UserAvatarProps {
  src?: string | null
  name: string
  email: string
  className?: string
  imageClassName?: string
  decorative?: boolean
}

export function UserAvatar({
  src,
  name,
  email,
  className,
  imageClassName,
  decorative = true,
}: UserAvatarProps) {
  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center overflow-hidden rounded-full bg-sand text-sm font-semibold text-primary',
        className,
      )}
    >
      {src ? (
        <img
          src={src}
          alt={decorative ? '' : `Profile photo of ${name || 'RideLocal customer'}`}
          loading="lazy"
          decoding="async"
          className={cn('size-full object-cover', imageClassName)}
        />
      ) : (
        <span aria-hidden={decorative || undefined}>
          {initialsFor(name, email)}
        </span>
      )}
    </span>
  )
}
