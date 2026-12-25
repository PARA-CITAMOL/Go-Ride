import { Bike } from 'lucide-react'
import { cn } from '@/lib/utils'

interface LogoProps {
  variant?: 'dark' | 'light'
  className?: string
  showTagline?: boolean
}

export function Logo({ variant = 'dark', className, showTagline = true }: LogoProps) {
  const light = variant === 'light'

  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow-[0_8px_18px_-10px_rgba(46,107,255,0.8)]">
        <Bike className="size-5" strokeWidth={2.1} aria-hidden="true" />
      </span>
      <span className="flex flex-col">
        <span
          className={cn(
            'text-[1.08rem] font-extrabold leading-none tracking-[-0.03em]',
            light ? 'text-cream' : 'text-foreground',
          )}
        >
          RideLocal
        </span>
        {showTagline && (
          <span
            className={cn(
              'mt-1 text-[0.58rem] font-semibold uppercase tracking-[0.2em]',
              light ? 'text-cream/55' : 'text-muted-foreground',
            )}
          >
            Ride your way
          </span>
        )}
      </span>
    </span>
  )
}
