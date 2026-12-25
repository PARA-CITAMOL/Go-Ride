import { CalendarCheck, Compass, Search } from 'lucide-react'

const steps = [
  {
    title: 'Find your ride',
    description:
      'Enter your destination and travel dates to see bikes and scooters from local rental shops.',
    icon: Search,
  },
  {
    title: 'Book with a local shop',
    description:
      'Compare rides and prices, then confirm your rental directly with the shop that owns the bike.',
    icon: CalendarCheck,
  },
  {
    title: 'Explore your destination',
    description:
      'Pick up your ride and head out on your own schedule — coast roads, old towns, or mountain passes.',
    icon: Compass,
  },
]

export function HowItWorks() {
  return (
    <section aria-labelledby="how-it-works" className="bg-background">
      <div className="shell py-16 sm:py-20">
        <p className="flex w-fit items-center gap-2 rounded-full border border-primary/15 bg-primary/[0.07] px-3 py-1 text-[0.66rem] font-semibold uppercase tracking-[0.16em] text-primary">
          <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
          How it works
        </p>
        <h2
          id="how-it-works"
          className="mt-3 text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
        >
          Three steps to your ride
        </h2>
        <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted-foreground">
          From search to pickup, a local shop handles the handover.
        </p>

        <ol className="mt-10 grid gap-4 sm:grid-cols-3 sm:gap-5">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="group relative overflow-hidden rounded-2xl border border-border bg-card p-6 transition duration-300 hover:-translate-y-1 hover:border-primary/25 hover:shadow-card motion-reduce:hover:translate-y-0"
            >
              <div className="flex items-center justify-between">
                <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary transition-colors duration-300 group-hover:bg-primary group-hover:text-primary-foreground">
                  <step.icon className="size-5" aria-hidden="true" />
                </span>
                <span className="grid size-7 place-items-center rounded-full border border-border text-[0.68rem] font-semibold tabular-nums text-muted-foreground">
                  {index + 1}
                </span>
              </div>
              <h3 className="mt-5 text-sm font-semibold text-foreground">{step.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                {step.description}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
