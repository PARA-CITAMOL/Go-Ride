import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

function Select({ className, children, ...props }: ComponentProps<'select'>) {
  return (
    <select
      className={cn(
        'h-11 w-full rounded-xl border border-input bg-card px-3.5 text-sm text-foreground transition-[border-color,box-shadow] duration-200 hover:border-primary/35 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50',
        'aria-[invalid=true]:border-red-400',
        className,
      )}
      {...props}
    >
      {children}
    </select>
  )
}

export { Select }
