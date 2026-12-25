import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { VehicleCategory } from '@/features/vehicles/data/categories'
import { cn } from '@/lib/utils'

interface CategoryCardProps {
  category: VehicleCategory
  className?: string
}

export function CategoryCard({ category, className }: CategoryCardProps) {
  const Icon = category.icon

  return (
    <Link
      to={`/vehicles?category=${category.slug}`}
      className={cn(
        'group block overflow-hidden rounded-2xl border border-border bg-card transition duration-300 ease-out hover:-translate-y-1 hover:border-primary/30 hover:shadow-card motion-reduce:hover:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        className,
      )}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-sand">
        <img
          src={category.image}
          srcSet={`${category.imageSmall} 640w, ${category.image} 1024w`}
          sizes="(min-width: 1024px) 31vw, (min-width: 640px) 46vw, 92vw"
          alt={category.alt}
          width={1024}
          height={768}
          loading="lazy"
          decoding="async"
          className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04] motion-reduce:group-hover:scale-100"
        />
        <span className="absolute left-3 top-3 grid size-9 place-items-center rounded-xl bg-white/95 text-primary shadow-soft backdrop-blur">
          <Icon className="size-4" aria-hidden="true" />
        </span>
      </div>

      <div className="flex items-start justify-between gap-4 px-5 py-4">
        <div className="min-w-0">
          <h3 className="text-base font-semibold tracking-tight text-foreground">
            {category.label}
          </h3>
          <p className="mt-1 text-sm leading-snug text-muted-foreground">{category.blurb}</p>
        </div>
        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
          <ArrowUpRight className="size-4" aria-hidden="true" />
        </span>
      </div>
    </Link>
  )
}
