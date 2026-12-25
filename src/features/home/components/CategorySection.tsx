import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CategoryCard } from '@/features/vehicles/components/CategoryCard'
import { vehicleCategories } from '@/features/vehicles/data/categories'

export function CategorySection() {
  return (
    <section aria-labelledby="ride-categories" className="border-y border-border bg-card">
      <div className="shell py-16 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="flex w-fit items-center gap-2 rounded-full border border-primary/15 bg-primary/[0.07] px-3 py-1 text-[0.66rem] font-semibold uppercase tracking-[0.16em] text-primary">
              <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
              Ride categories
            </p>
            <h2
              id="ride-categories"
              className="mt-3 text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
            >
              Browse by category
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Choose the kind of ride that fits your trip.
            </p>
          </div>
          <Link
            to="/vehicles"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
          >
            View all rides
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {vehicleCategories.map((category) => (
            <CategoryCard key={category.slug} category={category} />
          ))}
        </div>
      </div>
    </section>
  )
}
