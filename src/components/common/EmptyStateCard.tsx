import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface EmptyStateCardProps {
  icon: LucideIcon
  title: string
  description: string
  children?: ReactNode
  className?: string
}

export function EmptyStateCard({
  icon: Icon,
  title,
  description,
  children,
  className,
}: EmptyStateCardProps) {
  return (
    <div
      className={cn(
        'group animate-scale-in relative overflow-hidden rounded-2xl border border-border bg-card p-8 text-center shadow-soft sm:p-10',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[radial-gradient(28rem_10rem_at_50%_-40%,rgba(46,107,255,0.10),transparent)]"
      />
      <span className="relative mx-auto grid size-14 place-items-center rounded-2xl bg-sand text-primary shadow-soft transition-transform duration-500 group-hover:-translate-y-1">
        <Icon className="size-6" strokeWidth={1.6} aria-hidden="true" />
      </span>
      <h2 className="relative mt-5 text-lg font-semibold">{title}</h2>
      <p className="relative mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        {description}
      </p>
      {children && (
        <div className="relative mt-6 flex flex-wrap items-center justify-center gap-3">
          {children}
        </div>
      )}
    </div>
  )
}
