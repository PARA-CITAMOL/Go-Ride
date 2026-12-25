import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'
import { formatDate } from '@/utils/date'

const weekdayLabels = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

const monthFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric',
})

const dayFormatter = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
})

function parseIso(value: string | undefined | null): Date | null {
  if (!value) return null
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
}

function toIso(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function firstOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

interface DatePickerFieldProps {
  id: string
  label: string
  value: string
  min?: string
  onChange: (value: string) => void
  placeholder?: string
  error?: boolean
  className?: string
}

export function DatePickerField({
  id,
  label,
  value,
  min,
  onChange,
  placeholder = 'Select date',
  error = false,
  className,
}: DatePickerFieldProps) {
  const selected = parseIso(value)
  const minDate = parseIso(min)
  const [today] = useState(() => startOfDay(new Date()))

  const [open, setOpen] = useState(false)
  const [view, setView] = useState(() => firstOfMonth(selected ?? minDate ?? today))
  const fieldRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function handlePointerDown(event: PointerEvent) {
      if (!fieldRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [open])

  useEffect(() => {
    if (!open) return
    panelRef.current
      ?.querySelector<HTMLButtonElement>('[data-autofocus="true"]')
      ?.focus()
  }, [open])

  function openCalendar() {
    setView(firstOfMonth(selected ?? minDate ?? today))
    setOpen(true)
  }

  function isDisabled(day: Date) {
    return Boolean(minDate && day < minDate)
  }

  const monthStart = new Date(view.getFullYear(), view.getMonth(), 1)
  const daysInMonth = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate()
  const leadingBlanks = monthStart.getDay()

  const cells: Array<Date | null> = []
  for (let index = 0; index < leadingBlanks; index += 1) cells.push(null)
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(new Date(view.getFullYear(), view.getMonth(), day))
  }
  while (cells.length % 7 !== 0) cells.push(null)

  const prevDisabled = Boolean(
    minDate && new Date(view.getFullYear(), view.getMonth(), 0) < minDate,
  )
  const todayDisabled = Boolean(minDate && today < minDate)

  const firstEnabled =
    cells.find((day): day is Date => day !== null && !isDisabled(day)) ?? null
  const focusTarget = selected && !isDisabled(selected) ? selected : firstEnabled

  function selectDate(day: Date) {
    onChange(toIso(day))
    setOpen(false)
  }

  function shiftMonth(offset: number) {
    setView(new Date(view.getFullYear(), view.getMonth() + offset, 1))
  }

  return (
    <div
      ref={fieldRef}
      className={cn(
        'relative flex min-w-0 flex-col justify-center rounded-xl px-3.5 py-3 transition-colors focus-within:bg-muted',
        className,
      )}
    >
      <label
        htmlFor={id}
        className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
      >
        <CalendarDays className="size-3.5 text-primary" aria-hidden="true" />
        {label}
      </label>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-invalid={error || undefined}
        onClick={() => (open ? setOpen(false) : openCalendar())}
        className="mt-1.5 flex w-full min-w-0 items-center justify-between gap-2 border-0 bg-transparent p-0 text-left text-sm font-medium outline-none"
      >
        <span
          className={cn(
            'truncate',
            selected ? 'text-foreground' : 'text-muted-foreground/70',
          )}
        >
          {selected ? formatDate(value) : placeholder}
        </span>
        <CalendarDays
          className={cn(
            'size-4 shrink-0 transition-colors',
            open ? 'text-primary' : 'text-muted-foreground',
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label={`${label} calendar`}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault()
              setOpen(false)
              triggerRef.current?.focus()
            }
          }}
          className="absolute left-0 top-full z-40 mt-2.5 w-[19.5rem] max-w-[calc(100vw-2.5rem)] animate-slide-down rounded-2xl border border-border bg-card p-3 shadow-float"
        >
          <div className="flex items-center justify-between gap-2 pb-2">
            <p className="text-sm font-semibold text-foreground">
              {monthFormatter.format(view)}
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                disabled={prevDisabled}
                aria-label="Previous month"
                className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 text-center">
            {weekdayLabels.map((weekday) => (
              <span
                key={weekday}
                className="py-1 text-[0.65rem] font-semibold uppercase tracking-wide text-muted-foreground"
              >
                {weekday}
              </span>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-0.5">
            {cells.map((day, index) => {
              if (!day) return <span key={`blank-${index}`} aria-hidden="true" />
              const iso = toIso(day)
              const disabled = isDisabled(day)
              const isSelected = iso === value
              const isToday = iso === toIso(today)
              return (
                <button
                  key={iso}
                  type="button"
                  disabled={disabled}
                  data-autofocus={
                    !disabled && focusTarget && iso === toIso(focusTarget)
                      ? 'true'
                      : undefined
                  }
                  onClick={() => selectDate(day)}
                  aria-label={dayFormatter.format(day)}
                  aria-pressed={isSelected}
                  className={cn(
                    'grid h-9 place-items-center rounded-lg text-sm tabular-nums transition-colors',
                    disabled && 'cursor-not-allowed text-muted-foreground/35',
                    !disabled && !isSelected && 'text-foreground hover:bg-secondary',
                    !isSelected && isToday && 'font-semibold text-primary',
                    isSelected &&
                      'bg-primary font-semibold text-white shadow-[0_10px_20px_-12px_rgba(46,107,255,0.9)] hover:bg-primary',
                  )}
                >
                  {day.getDate()}
                </button>
              )
            })}
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-border/70 pt-2">
            <button
              type="button"
              onClick={() => {
                onChange('')
                setOpen(false)
              }}
              className="rounded-lg px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => selectDate(today)}
              disabled={todayDisabled}
              className="rounded-lg px-2 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-40"
            >
              Today
            </button>
          </div>
        </div>
      )}
    </div>
  )
}