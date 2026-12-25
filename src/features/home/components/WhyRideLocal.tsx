import { ArrowRight, CalendarCheck, ShieldCheck, Tag } from 'lucide-react'
import { Link } from 'react-router-dom'
import { buttonVariants } from '@/components/ui/button'

const benefits = [
  {
    title: 'Verified local rental shops',
    description:
      'Every shop on RideLocal is an independent rental business, reviewed before it can list rides.',
    icon: ShieldCheck,
  },
  {
    title: 'Transparent rental pricing',
    description:
      'See the daily rate and rental terms up front, so there are no surprises when you book.',
    icon: Tag,
  },
  {
    title: 'Simple booking process',
    description:
      'Pick a location and dates, choose your ride, and confirm directly with the local shop.',
    icon: CalendarCheck,
  },
]

export function WhyRideLocal() {
  return (
    <section aria-labelledby="why-ridelocal" className="border-y border-border bg-secondary/60">
      <div className="shell py-16 sm:py-20">
        <div className="max-w-xl">
          <p className="flex w-fit items-center gap-2 rounded-full border border-primary/15 bg-card px-3 py-1 text-[0.66rem] font-semibold uppercase tracking-[0.16em] text-primary">
            <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
            Why RideLocal
          </p>
          <h2
            id="why-ridelocal"
            className="mt-3 text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            Rent with confidence
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            RideLocal connects you with independent rental shops and keeps the process
            straightforward from search to pickup.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-3">
          {benefits.map((benefit, index) => (
            <div
              key={benefit.title}
              className="animate-fade-up rounded-2xl border border-border bg-card p-6 shadow-[0_1px_2px_rgba(20,24,38,0.04)]"
              style={{ animationDelay: `${120 + index * 90}ms` }}
            >
              <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
                <benefit.icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-sm font-semibold text-foreground">
                {benefit.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {benefit.description}
              </p>
            </div>
          ))}
        </div>

        <div className="relative mt-8 overflow-hidden rounded-2xl bg-ink px-6 py-7 text-cream sm:px-9 sm:py-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-20 size-56 rounded-full bg-primary/25 blur-3xl"
          />
          <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-lg font-semibold">Run a local rental shop?</p>
              <p className="mt-1 max-w-md text-sm leading-relaxed text-cream/65">
                Apply to join RideLocal, get verified, and publish your fleet to riders
                in your city.
              </p>
            </div>
            <Link
              to="/register/partner"
              className={buttonVariants({ variant: 'default', className: 'shrink-0' })}
            >
              Become a partner
              <ArrowRight aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
