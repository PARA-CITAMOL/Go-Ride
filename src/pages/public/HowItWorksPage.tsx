import { ArrowRight, CalendarCheck, KeyRound, Search, Store } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeading } from '@/components/common/PageHeading'
import { buttonVariants } from '@/components/ui/button'

const steps = [
  {
    title: 'Find your ride',
    description:
      'Search by destination and dates, then compare bikes and scooters from local shops side by side.',
    icon: Search,
  },
  {
    title: 'Send a booking request',
    description:
      'Contact the shop directly through RideLocal. The shop confirms availability and final details.',
    icon: CalendarCheck,
  },
  {
    title: 'Pick up and explore',
    description:
      'Collect your ride from the local shop, get a quick handover, and head out at your own pace.',
    icon: KeyRound,
  },
]

export default function HowItWorksPage() {
  return (
    <div className="shell py-12 sm:py-16">
      <PageHeading
        eyebrow="How it works"
        title="Three steps to the open road"
        description="RideLocal keeps the process simple for travelers — and keeps rental shops in control of their own rides."
        align="center"
      />

      <ol className="mt-10 grid gap-4 lg:grid-cols-3">
        {steps.map((step, index) => (
          <li
            key={step.title}
            className="relative rounded-2xl border border-border bg-card p-6 shadow-soft"
          >
            <span className="grid size-11 place-items-center rounded-xl bg-secondary text-primary">
              <step.icon className="size-5" strokeWidth={1.7} aria-hidden="true" />
            </span>
            <span
              className="absolute right-5 top-4 text-3xl font-black leading-none text-border"
              aria-hidden="true"
            >
              0{index + 1}
            </span>
            <h2 className="mt-5 text-lg font-semibold tracking-tight">{step.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {step.description}
            </p>
          </li>
        ))}
      </ol>

      <div className="mt-8 grid gap-5 rounded-2xl border border-border bg-secondary/40 p-6 sm:grid-cols-[1fr_auto] sm:items-center sm:p-8">
        <div>
          <p className="flex items-center gap-2 text-[0.64rem] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            <Store className="size-3.5 text-accent" aria-hidden="true" />
            For rental shops
          </p>
          <h2 className="mt-2 text-xl font-bold tracking-tight sm:text-2xl">
            Own the bikes? Bring them to RideLocal.
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
            Verified shops can list vehicles, set prices, manage availability and respond to
            booking requests from one dashboard.
          </p>
        </div>
        <Link to="/register" className={buttonVariants()}>
          Register your shop
          <ArrowRight aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}
