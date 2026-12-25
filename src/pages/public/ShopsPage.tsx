import { useQuery } from '@tanstack/react-query'
import { ArrowRight, BadgeCheck, MapPin, Search, Store } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyStateCard } from '@/components/common/EmptyStateCard'
import { PageHeading } from '@/components/common/PageHeading'
import { Reveal } from '@/components/common/Reveal'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import { fetchPublicShops } from '@/features/auth/services/shopService'
import type { PublicShop } from '@/features/auth/types'
import { cn } from '@/lib/utils'

function shopLocation(shop: PublicShop) {
  return [shop.city, shop.region].filter(Boolean).join(', ')
}

function ShopCard({ shop }: { shop: PublicShop }) {
  return (
    <Link
      to={`/shops/${shop.slug}`}
      className={cn(
        'group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition duration-300 ease-out',
        'hover:-translate-y-1 hover:border-primary/30 hover:shadow-card',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        'motion-reduce:hover:translate-y-0',
      )}
    >
      <div className="relative h-40 overflow-hidden bg-sand">
        {shop.coverImageUrl ? (
          <img
            src={shop.coverImageUrl}
            alt=""
            loading="lazy"
            className="size-full object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transform-none"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(120%_140%_at_85%_0%,rgba(46,107,255,0.18),transparent_60%),linear-gradient(140deg,#eef2fb,#e1e7f6)]"
          />
        )}
        <Badge variant="glass" className="absolute left-4 top-4">
          <BadgeCheck aria-hidden="true" />
          Verified partner
        </Badge>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center gap-3">
          {shop.logoUrl ? (
            <img
              src={shop.logoUrl}
              alt=""
              loading="lazy"
              className="size-11 shrink-0 rounded-xl border border-border object-cover"
            />
          ) : (
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
              <Store className="size-5" strokeWidth={1.7} aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-foreground">{shop.name}</h2>
            <p className="mt-0.5 flex items-center gap-1 truncate text-xs text-muted-foreground">
              <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
              {shopLocation(shop) || 'Local rental partner'}
            </p>
          </div>
        </div>

        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
          {shop.description || 'A local RideLocal rental partner with bikes and scooters.'}
        </p>

        <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-semibold text-primary">
          View shop
          <ArrowRight
            className="size-4 transition-transform duration-300 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
      </div>
    </Link>
  )
}

function ShopsSkeleton() {
  return (
    <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2, 3, 4, 5].map((item) => (
        <Card key={item} className="overflow-hidden">
          <Skeleton className="h-40 w-full rounded-none" />
          <div className="space-y-3 p-5">
            <div className="flex items-center gap-3">
              <Skeleton className="size-11 rounded-2xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-3 w-24" />
              </div>
            </div>
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-4/5" />
          </div>
        </Card>
      ))}
    </div>
  )
}

export default function ShopsPage() {
  const [search, setSearch] = useState('')
  const [city, setCity] = useState('all')

  const shopsQuery = useQuery({
    queryKey: ['public-shops'],
    queryFn: fetchPublicShops,
  })

  const shops = useMemo(() => shopsQuery.data ?? [], [shopsQuery.data])

  const cities = useMemo(
    () =>
      [...new Set(shops.map((shop) => shop.city).filter((value): value is string => Boolean(value)))]
        .sort((a, b) => a.localeCompare(b)),
    [shops],
  )

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return shops.filter((shop) => {
      if (city !== 'all' && shop.city !== city) return false
      if (term && !shop.name.toLowerCase().includes(term)) return false
      return true
    })
  }, [shops, search, city])

  const hasFilters = search.trim().length > 0 || city !== 'all'

  return (
    <div>
      <section className="border-b border-border bg-card">
        <div className="shell py-10 sm:py-12">
          <PageHeading
            eyebrow="Local partners"
            title="Rental shops"
            description="Meet the independent bike and scooter shops on RideLocal. Every shop listed here has been reviewed and approved by our team."
          />

          <div className="mt-7 rounded-2xl border border-border bg-background p-2.5 shadow-soft sm:p-3">
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search by shop name"
                  aria-label="Search shops by name"
                  className="pl-10"
                />
              </div>
              <div className="sm:w-56">
                <label htmlFor="shop-city-filter" className="sr-only">
                  Filter by city
                </label>
                <Select
                  id="shop-city-filter"
                  value={city}
                  onChange={(event) => setCity(event.target.value)}
                >
                  <option value="all">All cities</option>
                  {cities.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="shell py-10 sm:py-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-xl font-bold tracking-tight">Approved shops</h2>
          {!shopsQuery.isLoading && !shopsQuery.isError && (
            <p className="text-xs text-muted-foreground">
              {filtered.length} {filtered.length === 1 ? 'shop' : 'shops'}
              {hasFilters ? ` of ${shops.length}` : ''}
            </p>
          )}
        </div>

        {shopsQuery.isLoading && <ShopsSkeleton />}

        {shopsQuery.isError && (
          <div className="mt-8">
            <FormAlert tone="error" title="Could not load shops">
              {getAuthErrorMessage(shopsQuery.error)}
            </FormAlert>
            <Button
              variant="outline"
              className="mt-4"
              onClick={() => void shopsQuery.refetch()}
            >
              Try again
            </Button>
          </div>
        )}

        {!shopsQuery.isLoading && !shopsQuery.isError && shops.length === 0 && (
          <EmptyStateCard
            icon={Store}
            title="No rental shops listed yet"
            description="Approved rental partners will appear here. If you run a bike or scooter shop, you can apply to join RideLocal."
            className="mt-8"
          >
            <Link to="/register/partner" className={buttonVariants()}>
              List your shop
            </Link>
          </EmptyStateCard>
        )}

        {!shopsQuery.isLoading && !shopsQuery.isError && shops.length > 0 && filtered.length === 0 && (
          <EmptyStateCard
            icon={Search}
            title="No shops match your search"
            description="Try a different shop name or choose another city."
            className="mt-8"
          >
            <Button
              variant="outline"
              onClick={() => {
                setSearch('')
                setCity('all')
              }}
            >
              Clear filters
            </Button>
          </EmptyStateCard>
        )}

        {filtered.length > 0 && (
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((shop, index) => (
              <Reveal key={shop.id} delay={index * 60} className="h-full">
                <ShopCard shop={shop} />
              </Reveal>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
