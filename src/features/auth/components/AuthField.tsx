import type { ComponentProps } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'

interface AuthFieldProps extends ComponentProps<'input'> {
  label: string
  error?: string
  hint?: string
}

export function AuthField({ label, error, hint, id, className, ...props }: AuthFieldProps) {
  const fieldId = id ?? props.name ?? 'field'
  const errorId = `${fieldId}-error`
  const hintId = `${fieldId}-hint`

  return (
    <div>
      <Label htmlFor={fieldId}>{label}</Label>
      <Input
        id={fieldId}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : hint ? hintId : undefined}
        className={cn('mt-2', error && 'border-red-500 focus-visible:ring-red-500/25', className)}
        {...props}
      />
      {hint && !error && (
        <p id={hintId} className="mt-1.5 text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="mt-1.5 text-xs font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  )
}
