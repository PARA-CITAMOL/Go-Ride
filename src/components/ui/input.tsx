import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

function Input({ className, type, ...props }: ComponentProps<'input'>) {
  return (
    <input
      type={type}
      className={cn(
        'flex h-11 w-full rounded-xl border border-input bg-card px-3.5 py-2 text-sm text-foreground transition-[border-color,box-shadow,background-color] duration-200 placeholder:text-muted-foreground/70 hover:border-primary/35 focus-visible:border-ring focus-visible:shadow-[0_0_0_4px_rgba(46,107,255,0.12)] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50',
        'aria-[invalid=true]:border-red-400 aria-[invalid=true]:focus-visible:ring-2 aria-[invalid=true]:focus-visible:ring-red-500/20',
        className,
      )}
      {...props}
    />
  )
}

export { Input }
