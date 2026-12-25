import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export type StatTone = 'primary' | 'emerald' | 'amber' | 'violet' | 'sky' | 'rose' | 'teal'

const toneTile: Record<StatTone, string> = {
  primary: 'bg-primary text-white shadow-[0_10px_22px_-10px_rgba(46,107,255,0.85)]',
  emerald: 'bg-emerald-500 text-white shadow-[0_10px_22px_-10px_rgba(16,185,129,0.85)]',
  amber: 'bg-amber-400 text-amber-950 shadow-[0_10px_22px_-10px_rgba(245,158,11,0.85)]',
  violet: 'bg-violet-500 text-white shadow-[0_10px_22px_-10px_rgba(139,92,246,0.85)]',
  sky: 'bg-sky-500 text-white shadow-[0_10px_22px_-10px_rgba(14,165,233,0.85)]',
  rose: 'bg-rose-500 text-white shadow-[0_10px_22px_-10px_rgba(244,63,94,0.85)]',
  teal: 'bg-teal-600 text-white shadow-[0_10px_22px_-10px_rgba(13,148,136,0.85)]',
}

const toneGlow: Record<StatTone, string> = {
  primary: 'from-primary/20',
  emerald: 'from-emerald-500/20',
  amber: 'from-amber-400/25',
  violet: 'from-violet-500/20',
  sky: 'from-sky-500/20',
  rose: 'from-rose-500/20',
  teal: 'from-teal-600/20',
}

interface StatTileProps {
  label: string
  hint: string
  icon: LucideIcon
  value?: ReactNode
  tone?: StatTone
  className?: string
}

export function StatTile({
  label,
  hint,
  icon: Icon,
  value,
  tone = 'primary',
  className,
}: StatTileProps) {
  const hasValue = value !== undefined && value !== null

  return (
    <div
      className={cn(
        'card-hover group relative overflow-hidden rounded-2xl border border-border bg-card p-5 sm:p-6',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute -right-10 -top-12 size-32 rounded-full bg-gradient-to-br to-transparent opacity-70 transition-transform duration-500 group-hover:scale-110',
          toneGlow[tone],
        )}
      />
      <div className="relative flex items-start justify-between gap-3">
        <p className="pt-1 text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          {label}
        </p>
        <span
          className={cn(
            'grid size-11 shrink-0 place-items-center rounded-xl transition-transform duration-300 group-hover:-translate-y-0.5',
            toneTile[tone],
          )}
        >
          <Icon className="size-5" aria-hidden="true" />
        </span>
      </div>
      <p
        className={cn(
          'relative mt-4 text-4xl font-bold tracking-tight tabular-nums break-words',
          hasValue
            ? 'text-foreground'
            : 'text-foreground/25 transition-colors duration-300 group-hover:text-foreground/45',
        )}
      >
        {hasValue ? value : '—'}
      </p>
      <p className="relative mt-1.5 text-xs leading-relaxed text-muted-foreground">{hint}</p>
    </div>
  )
}
