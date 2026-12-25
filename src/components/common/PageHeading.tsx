import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface PageHeadingProps {
  eyebrow?: string
  title: ReactNode
  description?: ReactNode
  align?: 'left' | 'center'
  size?: 'default' | 'compact'
  className?: string
  children?: ReactNode
}

export function PageHeading({
  eyebrow,
  title,
  description,
  align = 'left',
  size = 'default',
  className,
  children,
}: PageHeadingProps) {
  return (
    <div
      className={cn(
        'flex flex-col gap-4',
        align === 'center' && 'items-center text-center',
        className,
      )}
    >
      {eyebrow && (
        <p className="flex w-fit items-center gap-2 rounded-full border border-primary/15 bg-primary/[0.07] px-3 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-primary">
          <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
          {eyebrow}
        </p>
      )}
      <h1
        className={cn(
          'font-extrabold leading-[1.05] tracking-[-0.035em]',
          size === 'compact' ? 'text-3xl sm:text-4xl' : 'text-4xl sm:text-5xl',
        )}
      >
        {title}
      </h1>
      {description && (
        <p
          className={cn(
            'max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg',
            align === 'center' && 'mx-auto',
          )}
        >
          {description}
        </p>
      )}
      {children}
    </div>
  )
}
