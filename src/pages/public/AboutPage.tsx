import { ArrowRight, Compass, HeartHandshake, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { PageHeading } from '@/components/common/PageHeading'
import { buttonVariants } from '@/components/ui/button'

const values = [
  {
    title: 'Local first',
    description:
      'Independent rental shops keep their identity, their vehicles and their relationship with travelers.',
    icon: HeartHandshake,
  },
  {
    title: 'Transparent by design',
    description:
      'Clear rental terms and shared pricing information help travelers compare with confidence.',
    icon: ShieldCheck,
  },
  {
    title: 'Made for explorers',
    description:
      'The whole experience is built around one goal: spending less time arranging and more time riding.',
    icon: Compass,
  },
]

export default function AboutPage() {
  return (
    <div className="shell py-12 sm:py-16">
      <PageHeading
        eyebrow="About RideLocal"
        title="Built for local travel"
        description="RideLocal brings independent bike and scooter rental shops together in one trusted marketplace — so travelers can explore more freely, and local businesses can reach them."
      />

      <div className="mt-10 grid gap-10 lg:grid-cols-[0.95fr_1.05fr] lg:gap-14">
        <div className="space-y-5 text-sm leading-relaxed text-muted-foreground sm:text-base">
          <p>
            RideLocal does not own a rental fleet. The bikes and scooters belong to local
            rental shops in each destination.
          </p>
          <p>
            Our role is to make those shops discoverable. Travelers compare rides and prices in
            one place, then send booking requests directly to the shop that owns the vehicle.
          </p>
          <p>
            Shops stay in control of their vehicles, availability and pricing. RideLocal handles
            the marketplace experience and grows through transparent shop commissions.
          </p>
          <blockquote className="border-l-2 border-primary pl-5 text-2xl font-semibold leading-snug tracking-tight text-foreground">
            “Discover your destination. Ride your way.”
          </blockquote>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link to="/vehicles" className={buttonVariants()}>
              Explore rides
              <ArrowRight aria-hidden="true" />
            </Link>
            <Link to="/how-it-works" className={buttonVariants({ variant: 'outline' })}>
              How it works
            </Link>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          {values.map((value) => (
            <div
              key={value.title}
              className="flex gap-4 rounded-2xl border border-border bg-card p-5 shadow-soft sm:flex-col sm:gap-3"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-sand text-primary">
                <value.icon className="size-5" strokeWidth={1.7} aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-semibold tracking-tight">{value.title}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {value.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
