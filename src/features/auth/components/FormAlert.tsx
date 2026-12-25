import { AlertCircle, CheckCircle2, Info } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

type FormAlertTone = 'error' | 'success' | 'info'

interface FormAlertProps {
  tone?: FormAlertTone
  title?: string
  children: ReactNode
  className?: string
}

const tones: Record<FormAlertTone, { frame: string; icon: typeof AlertCircle }> = {
  error: {
    frame: 'border-red-200 bg-red-50 text-red-800',
    icon: AlertCircle,
  },
  success: {
    frame: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    icon: CheckCircle2,
  },
  info: {
    frame: 'border-border bg-sand/60 text-foreground',
    icon: Info,
  },
}

export function FormAlert({ tone = 'error', title, children, className }: FormAlertProps) {
  const { frame, icon: Icon } = tones[tone]

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'animate-scale-in flex items-start gap-3 rounded-xl border px-4 py-3 text-sm',
        frame,
        className,
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 leading-relaxed">
        {title && <p className="font-semibold">{title}</p>}
        <div className={cn(title && 'mt-0.5 text-[0.83rem]')}>{children}</div>
      </div>
    </div>
  )
}
