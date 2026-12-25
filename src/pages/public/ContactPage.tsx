import { ArrowRight, Compass, HeartHandshake, Store } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeading } from '@/components/common/PageHeading'
import { buttonVariants } from '@/components/ui/button'

const audiences = [
  {
    title: 'Riders',
    description:
      'Booking questions are best handled directly by the shop. Message them from any ride page or from your booking details.',
    icon: Compass,
    action: { label: 'Go to your bookings', to: '/dashboard/bookings' },
  },
  {
    title: 'Rental shops',
    description:
      'Ready to list your fleet? Send in your shop details and our team will review your application.',
    icon: Store,
    action: { label: 'Apply as a rental shop', to: '/register/partner' },
  },
  {
    title: 'Partners',
    description:
      'Tourism boards, hostels and travel platforms — see how RideLocal works with local destinations.',
    icon: HeartHandshake,
    action: { label: 'How RideLocal works', to: '/how-it-works' },
  },
]

export default function ContactPage() {
  return (
    <div className="shell py-12 sm:py-16">
      <PageHeading
        eyebrow="Contact"
        title="Talk to RideLocal"
        description="Questions about riding, listing your shop or partnering with us? Choose the right starting point below."
        align="center"
      />

      <div className="mx-auto mt-10 grid max-w-5xl gap-4 sm:grid-cols-3">
        {audiences.map((audience) => (
          <div
            key={audience.title}
            className="card-hover flex flex-col rounded-2xl border border-border bg-card p-6 shadow-soft"
          >
            <span className="grid size-11 place-items-center rounded-xl bg-sand text-primary">
              <audience.icon className="size-5" strokeWidth={1.7} aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-base font-semibold">{audience.title}</h2>
            <p className="mt-1.5 flex-1 text-sm leading-relaxed text-muted-foreground">
              {audience.description}
            </p>
            <Link
              to={audience.action.to}
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              {audience.action.label}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        ))}
      </div>

      <div className="mx-auto mt-8 flex max-w-5xl flex-col items-start gap-4 rounded-2xl border border-border bg-secondary/40 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
          Looking for your next ride? Browse bikes and scooters from verified local shops, or
          explore how the marketplace works.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link to="/how-it-works" className={buttonVariants({ variant: 'outline' })}>
            How it works
          </Link>
          <Link to="/vehicles" className={buttonVariants()}>
            Explore rides
            <ArrowRight aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  )
}
