import { Info } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface InfoNoteProps {
  children: ReactNode
  className?: string
}

export function InfoNote({ children, className }: InfoNoteProps) {
  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-2xl border border-border bg-sand/60 px-4 py-3 text-sm leading-relaxed text-muted-foreground',
        className,
      )}
    >
      <Info className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
      <p>{children}</p>
    </div>
  )
}
