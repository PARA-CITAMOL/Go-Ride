import { Check } from 'lucide-react'
import type { ReactNode } from 'react'
import authPhoto from '@/assets/images/auth-scooter-sunset.jpg'
import { Badge } from '@/components/ui/badge'

interface AuthShellProps {
  eyebrow: string
  title: string
  description: string
  children: ReactNode
  footer?: ReactNode
  variant?: 'split' | 'centered'
}

const highlights = [
  'Verified local rental shops',
  'Availability confirmed by the shop',
  'Book now, pay the shop directly',
]

function ShellBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    >
      <div className="animate-drift absolute -top-20 right-8 size-72 rounded-full bg-accent/10 blur-3xl" />
      <div
        className="animate-drift absolute bottom-0 left-0 size-64 rounded-full bg-primary/10 blur-3xl"
        style={{ animationDelay: '-8s' }}
      />
    </div>
  )
}

function CenteredShell({ eyebrow, title, description, children, footer }: AuthShellProps) {
  return (
    <div className="shell relative py-10 sm:py-14">
      <ShellBackdrop />

      <div className="animate-scale-in mx-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-border bg-card shadow-card">
        <div className="relative overflow-hidden bg-ink px-6 py-8 sm:px-10 sm:py-10">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-primary/35 blur-3xl"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 left-10 size-48 rounded-full bg-accent/20 blur-3xl"
          />
          <span className="relative inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-white/80">
            <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
            {eyebrow}
          </span>
          <h1 className="relative mt-4 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            {title}
          </h1>
          <p className="relative mt-2.5 max-w-xl text-sm leading-relaxed text-white/70">
            {description}
          </p>
        </div>

        <div className="p-6 sm:p-10">
          {children}
          {footer && (
            <div className="mt-8 border-t border-border pt-6 text-sm text-muted-foreground">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export function AuthShell({
  eyebrow,
  title,
  description,
  children,
  footer,
  variant = 'split',
}: AuthShellProps) {
  if (variant === 'centered') {
    return (
      <CenteredShell
        eyebrow={eyebrow}
        title={title}
        description={description}
        footer={footer}
      >
        {children}
      </CenteredShell>
    )
  }

  return (
    <div className="shell relative py-10 sm:py-14">
      <ShellBackdrop />

      <div className="animate-scale-in grid overflow-hidden rounded-2xl border border-border bg-card shadow-card lg:grid-cols-[0.94fr_1.06fr]">
        <aside className="relative hidden min-h-[560px] lg:block">
          <img
            src={authPhoto}
            alt="An orange and cream scooter parked on a stone seafront promenade at sunset"
            loading="eager"
            fetchPriority="high"
            decoding="async"
            className="absolute inset-0 size-full object-cover object-[60%_65%]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/45 to-ink/5"
          />
          <div className="absolute inset-x-8 bottom-8">
            <p className="text-[0.62rem] font-semibold uppercase tracking-[0.24em] text-white/60">
              RideLocal
            </p>
            <p className="mt-3 max-w-xs text-2xl font-bold leading-snug tracking-tight text-white">
              Discover your destination. Ride your way.
            </p>
            <ul className="mt-5 space-y-2.5">
              {highlights.map((item) => (
                <li
                  key={item}
                  className="flex items-center gap-2.5 text-xs leading-relaxed text-white/75"
                >
                  <span className="grid size-4.5 shrink-0 place-items-center rounded-full bg-white/15">
                    <Check className="size-2.5" strokeWidth={3} aria-hidden="true" />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <div className="p-6 sm:p-10 lg:p-12">
          <Badge variant="accent" className="animate-fade-up">
            {eyebrow}
          </Badge>
          <h1
            className="animate-fade-up mt-5 text-3xl font-extrabold tracking-tight sm:text-4xl"
            style={{ animationDelay: '70ms' }}
          >
            {title}
          </h1>
          <p
            className="animate-fade-up mt-3 max-w-md text-sm leading-relaxed text-muted-foreground"
            style={{ animationDelay: '140ms' }}
          >
            {description}
          </p>
          <div className="animate-fade-up mt-8" style={{ animationDelay: '210ms' }}>
            {children}
          </div>
          {footer && (
            <div
              className="animate-fade-up mt-8 border-t border-border pt-6 text-sm text-muted-foreground"
              style={{ animationDelay: '280ms' }}
            >
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
