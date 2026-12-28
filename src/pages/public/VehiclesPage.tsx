import { useQuery } from '@tanstack/react-query'
import { Motorbike, Search, Shapes, SlidersHorizontal, Store, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { EmptyStateCard } from '@/components/common/EmptyStateCard'
import { PageHeading } from '@/components/common/PageHeading'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { SelectMenu } from '@/components/ui/select-menu'
import { Skeleton } from '@/components/ui/skeleton'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import { VehicleCard } from '@/features/vehicles/components/VehicleCard'
import { vehicleCategories } from '@/features/vehicles/data/categories'
import {
  categoryNameToSlug,
  publicCategoryToVehicleCategory,
  vehicleCategoryLabels,
  vehicleTransmissionLabels,
} from '@/features/vehicles/lib/vehicleLabels'
import { fetchPublicVehicles } from '@/features/vehicles/services/vehicleService'
import type { VehicleCategory, VehicleTransmission } from '@/features/vehicles/types'
import { cn } from '@/lib/utils'

type SortOption = 'newest' | 'price-asc' | 'price-desc'

const sortOptions: Array<{ value: SortOption; label: string }> = [
  { value: 'newest', label: 'Newest first' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
]

const SORT_VALUES = sortOptions.map((option) => option.value)

const CUSTOM_CATEGORY_PREFIX = 'custom-'

interface CustomCategoryFilter {
  slug: string
  name: string
}

const categoryPillClass =
  'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors'
const categoryPillInactiveClass =
  'border-border bg-card text-muted-foreground hover:border-primary/35 hover:text-foreground'
const categoryPillActiveClass = 'border-transparent bg-ink text-white'

const sidebarLinkClass =
  'flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors'
const sidebarLinkInactiveClass =
  'text-muted-foreground hover:bg-muted hover:text-foreground'
const sidebarLinkActiveClass = 'bg-ink text-white'

function CatalogSkeleton() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {[0, 1, 2, 3, 4, 5].map((card) => (
        <Card key={card} className="overflow-hidden p-0">
          <Skeleton className="aspect-[4/3] w-full rounded-none" />
          <div className="space-y-2.5 p-5">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-4/5" />
            <Skeleton className="h-3 w-2/5" />
            <Skeleton className="mt-3 h-6 w-1/3" />
          </div>
        </Card>
      ))}
    </div>
  )
}

function FilterChip({
  label,
  onRemove,
}: {
  label: ReactNode
  onRemove: () => void
}) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card py-1 pl-3 pr-1 text-xs font-medium text-foreground">
      {label}
      <button
        type="button"
        onClick={onRemove}
        className="grid size-5 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
        aria-label={`Remove filter ${typeof label === 'string' ? label : ''}`.trim()}
      >
        <X className="size-3" aria-hidden="true" />
      </button>
    </span>
  )
}

export default function VehiclesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [filtersOpen, setFiltersOpen] = useState(false)

  const searchInput = searchParams.get('q') ?? searchParams.get('location') ?? ''
  const searchTerm = searchInput.trim()
  const categoryParam = searchParams.get('category') ?? ''
  const customCategorySlug = categoryParam.startsWith(CUSTOM_CATEGORY_PREFIX)
    ? categoryParam.slice(CUSTOM_CATEGORY_PREFIX.length)
    : null
  const activeCategory: 'all' | VehicleCategory = customCategorySlug
    ? 'all'
    : publicCategoryToVehicleCategory[categoryParam] ?? 'all'
  const transmissionParam = searchParams.get('transmission')
  const transmission: 'all' | VehicleTransmission =
    transmissionParam === 'automatic' || transmissionParam === 'manual'
      ? transmissionParam
      : 'all'
  const city = searchParams.get('city') ?? 'all'
  const sortParam = searchParams.get('sort')
  const sort: SortOption = SORT_VALUES.includes(sortParam as SortOption)
    ? (sortParam as SortOption)
    : 'newest'

  const vehiclesQuery = useQuery({
    queryKey: ['public-vehicles'],
    queryFn: fetchPublicVehicles,
  })

  const vehicles = useMemo(() => vehiclesQuery.data ?? [], [vehiclesQuery.data])

  const cityOptions = useMemo(() => {
    const cities = new Set<string>()
    for (const vehicle of vehicles) {
      if (vehicle.shop?.city) cities.add(vehicle.shop.city)
    }
    return [...cities].sort((a, b) => a.localeCompare(b))
  }, [vehicles])

  const customCategories = useMemo<CustomCategoryFilter[]>(() => {
    const bySlug = new Map<string, CustomCategoryFilter>()
    for (const vehicle of vehicles) {
      if (vehicle.category !== 'other') continue
      const name = vehicle.customCategoryName?.trim()
      if (!name) continue
      const slug = categoryNameToSlug(name)
      if (!bySlug.has(slug)) bySlug.set(slug, { slug, name })
    }
    return [...bySlug.values()].sort((a, b) => a.name.localeCompare(b.name))
  }, [vehicles])

  const activeCustomCategory = customCategorySlug
    ? customCategories.find((entry) => entry.slug === customCategorySlug) ?? null
    : null

  const filtered = useMemo(() => {
    const term = searchTerm.toLowerCase()
    const matches = vehicles.filter((vehicle) => {
      if (activeCustomCategory) {
        if (vehicle.category !== 'other') return false
        if (
          categoryNameToSlug(vehicle.customCategoryName?.trim() ?? '') !==
          activeCustomCategory.slug
        ) {
          return false
        }
      } else if (activeCategory !== 'all' && vehicle.category !== activeCategory) {
        return false
      }
      if (transmission !== 'all' && vehicle.transmission !== transmission) return false
      if (city !== 'all' && vehicle.shop?.city !== city) return false
      if (!term) return true
      return [
        vehicle.name,
        vehicle.brand,
        vehicle.model,
        vehicle.customCategoryName,
        vehicle.shop?.name,
        vehicle.shop?.city,
      ]
        .filter((value): value is string => Boolean(value))
        .some((value) => value.toLowerCase().includes(term))
    })

    return matches.sort((a, b) => {
      if (sort === 'price-asc') return a.dailyPrice - b.dailyPrice
      if (sort === 'price-desc') return b.dailyPrice - a.dailyPrice
      return b.createdAt.localeCompare(a.createdAt)
    })
  }, [vehicles, activeCategory, activeCustomCategory, transmission, city, searchTerm, sort])

  function setParam(key: string, value: string | null) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true },
    )
  }

  function handleSearchChange(value: string) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        next.delete('location')
        if (value.trim()) next.set('q', value)
        else next.delete('q')
        return next
      },
      { replace: true },
    )
  }

  function clearFilters() {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        for (const key of ['q', 'location', 'category', 'transmission', 'city', 'sort']) {
          next.delete(key)
        }
        return next
      },
      { replace: true },
    )
  }

  function catalogHref(categorySlug: string | null) {
    const next = new URLSearchParams(searchParams)
    if (categorySlug) next.set('category', categorySlug)
    else next.delete('category')
    const query = next.toString()
    return query ? `/vehicles?${query}` : '/vehicles'
  }

  const activeFilters: Array<{ key: string; label: string; onRemove: () => void }> = []
  if (searchTerm) {
    activeFilters.push({
      key: 'q',
      label: `Search: ${searchTerm}`,
      onRemove: () => handleSearchChange(''),
    })
  }
  if (activeCustomCategory) {
    activeFilters.push({
      key: 'category',
      label: `Category: ${activeCustomCategory.name}`,
      onRemove: () => setParam('category', null),
    })
  } else if (activeCategory !== 'all') {
    activeFilters.push({
      key: 'category',
      label: `Category: ${vehicleCategoryLabels[activeCategory]}`,
      onRemove: () => setParam('category', null),
    })
  }
  if (transmission !== 'all') {
    activeFilters.push({
      key: 'transmission',
      label: `Transmission: ${vehicleTransmissionLabels[transmission]}`,
      onRemove: () => setParam('transmission', null),
    })
  }
  if (city !== 'all') {
    activeFilters.push({
      key: 'city',
      label: `City: ${city}`,
      onRemove: () => setParam('city', null),
    })
  }

  const hasFilters = activeFilters.length > 0

  function renderFilterControls(idPrefix: string) {
    const cityFilterOptions = [
      { value: 'all', label: 'All cities' },
      ...cityOptions.map((option) => ({ value: option, label: option })),
      ...(city !== 'all' && !cityOptions.includes(city)
        ? [{ value: city, label: city }]
        : []),
    ]

    return (
      <>
        <div>
          <label
            htmlFor={`${idPrefix}-transmission`}
            className="mb-1.5 block text-xs font-semibold text-muted-foreground lg:sr-only"
          >
            Transmission
          </label>
          <SelectMenu
            id={`${idPrefix}-transmission`}
            ariaLabel="Transmission"
            value={transmission}
            onChange={(value) =>
              setParam('transmission', value === 'all' ? null : value)
            }
            options={[
              { value: 'all', label: 'All transmissions' },
              { value: 'automatic', label: vehicleTransmissionLabels.automatic },
              { value: 'manual', label: vehicleTransmissionLabels.manual },
            ]}
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-city`}
            className="mb-1.5 block text-xs font-semibold text-muted-foreground lg:sr-only"
          >
            City
          </label>
          <SelectMenu
            id={`${idPrefix}-city`}
            ariaLabel="City"
            value={city}
            onChange={(value) => setParam('city', value === 'all' ? null : value)}
            options={cityFilterOptions}
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-sort`}
            className="mb-1.5 block text-xs font-semibold text-muted-foreground lg:sr-only"
          >
            Sort
          </label>
          <SelectMenu
            id={`${idPrefix}-sort`}
            ariaLabel="Sort"
            value={sort}
            onChange={(value) => setParam('sort', value === 'newest' ? null : value)}
            options={sortOptions}
          />
        </div>
      </>
    )
  }

  return (
    <div>
      <section className="border-b border-border bg-card">
        <div className="shell py-10 sm:py-12">
          <PageHeading
            eyebrow="Ride marketplace"
            title="Explore rides"
            description="Bikes and scooters published by approved local rental shops. Compare specs and daily prices, then send a request to the shop for your dates."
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
                  value={searchInput}
                  onChange={(event) => handleSearchChange(event.target.value)}
                  placeholder="Search by ride name, brand or shop"
                  aria-label="Search rides by name, brand or shop"
                  className="pl-10"
                />
              </div>
              <Button
                type="button"
                variant="outline"
                className="shrink-0 lg:hidden"
                onClick={() => setFiltersOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={filtersOpen}
              >
                <SlidersHorizontal aria-hidden="true" />
                Filters
                {activeFilters.length > 0 && (
                  <span className="grid size-5 place-items-center rounded-full bg-primary text-[0.65rem] font-semibold text-primary-foreground">
                    {activeFilters.length}
                  </span>
                )}
              </Button>
            </div>

            <p className="mt-2.5 px-1 text-xs text-muted-foreground">
              Dates and availability are confirmed directly with each rental shop.
            </p>
          </div>
        </div>
      </section>

      <section className="shell py-10 sm:py-12">
        <div className="lg:grid lg:grid-cols-[16.5rem_minmax(0,1fr)] lg:items-start lg:gap-8">
          <aside className="hidden lg:block">
            <Card className="sticky top-24 p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">Filters</h2>
                {hasFilters && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="text-xs font-semibold text-primary transition-colors hover:text-navy-soft"
                  >
                    Reset
                  </button>
                )}
              </div>

              <div className="mt-4 space-y-4">{renderFilterControls('sidebar')}</div>

              <div className="mt-5 border-t border-border pt-5">
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Categories
                </p>
                <nav className="mt-3 space-y-1" aria-label="Browse by category">
                  <Link
                    to={catalogHref(null)}
                    className={cn(
                      sidebarLinkClass,
                      activeCategory === 'all'
                        ? sidebarLinkActiveClass
                        : sidebarLinkInactiveClass,
                    )}
                    aria-current={activeCategory === 'all' ? 'true' : undefined}
                  >
                    <Motorbike className="size-4 shrink-0" aria-hidden="true" />
                    All rides
                  </Link>
                  {vehicleCategories.map((item) => {
                    const category = publicCategoryToVehicleCategory[item.slug]
                    const active = activeCategory === category
                    return (
                      <Link
                        key={item.slug}
                        to={catalogHref(item.slug)}
                        className={cn(
                          sidebarLinkClass,
                          active ? sidebarLinkActiveClass : sidebarLinkInactiveClass,
                        )}
                        aria-current={active ? 'true' : undefined}
                      >
                        <item.icon className="size-4 shrink-0" aria-hidden="true" />
                        {item.label}
                      </Link>
                    )
                  })}
                  {customCategories.map((entry) => {
                    const active = activeCustomCategory?.slug === entry.slug
                    return (
                      <Link
                        key={`${CUSTOM_CATEGORY_PREFIX}${entry.slug}`}
                        to={catalogHref(`${CUSTOM_CATEGORY_PREFIX}${entry.slug}`)}
                        className={cn(
                          sidebarLinkClass,
                          active ? sidebarLinkActiveClass : sidebarLinkInactiveClass,
                        )}
                        aria-current={active ? 'true' : undefined}
                      >
                        <Shapes className="size-4 shrink-0" aria-hidden="true" />
                        {entry.name}
                      </Link>
                    )
                  })}
                </nav>
              </div>
            </Card>
          </aside>

          <div className="min-w-0">
            <div
              className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 lg:hidden"
              aria-label="Browse by category"
            >
              <Link
                to={catalogHref(null)}
                className={cn(
                  categoryPillClass,
                  activeCategory === 'all'
                    ? categoryPillActiveClass
                    : categoryPillInactiveClass,
                )}
                aria-current={activeCategory === 'all' ? 'true' : undefined}
              >
                All rides
              </Link>
              {vehicleCategories.map((item) => {
                const category = publicCategoryToVehicleCategory[item.slug]
                const active = activeCategory === category
                return (
                  <Link
                    key={item.slug}
                    to={catalogHref(item.slug)}
                    className={cn(
                      categoryPillClass,
                      active ? categoryPillActiveClass : categoryPillInactiveClass,
                    )}
                    aria-current={active ? 'true' : undefined}
                  >
                    <item.icon className="size-3.5 shrink-0" aria-hidden="true" />
                    {item.label}
                  </Link>
                )
              })}
              {customCategories.map((entry) => {
                const active = activeCustomCategory?.slug === entry.slug
                return (
                  <Link
                    key={`${CUSTOM_CATEGORY_PREFIX}${entry.slug}`}
                    to={catalogHref(`${CUSTOM_CATEGORY_PREFIX}${entry.slug}`)}
                    className={cn(
                      categoryPillClass,
                      active ? categoryPillActiveClass : categoryPillInactiveClass,
                    )}
                    aria-current={active ? 'true' : undefined}
                  >
                    <Shapes className="size-3.5 shrink-0" aria-hidden="true" />
                    {entry.name}
                  </Link>
                )
              })}
            </div>

            <div className="mt-5 flex flex-wrap items-end justify-between gap-3 lg:mt-0">
              <div>
                <h2 className="text-xl font-bold tracking-tight">
                  {activeCustomCategory
                    ? activeCustomCategory.name
                    : activeCategory === 'all'
                      ? 'Published rides'
                      : vehicleCategoryLabels[activeCategory]}
                </h2>
                {!vehiclesQuery.isLoading && !vehiclesQuery.isError && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {filtered.length} {filtered.length === 1 ? 'ride' : 'rides'}
                    {hasFilters ? ' matching your filters' : ' available to explore'}
                  </p>
                )}
              </div>

              {hasFilters && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearFilters}
                  className="hidden sm:inline-flex"
                >
                  Clear all filters
                </Button>
              )}
            </div>

            {hasFilters && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                  Active
                </span>
                {activeFilters.map((filter) => (
                  <FilterChip
                    key={filter.key}
                    label={filter.label}
                    onRemove={filter.onRemove}
                  />
                ))}
              </div>
            )}

            <div className="mt-6">
              {vehiclesQuery.isLoading && <CatalogSkeleton />}

              {vehiclesQuery.isError && (
                <div>
                  <FormAlert tone="error" title="Could not load rides">
                    {getAuthErrorMessage(vehiclesQuery.error)}
                  </FormAlert>
                  <Button
                    variant="outline"
                    className="mt-4"
                    onClick={() => void vehiclesQuery.refetch()}
                  >
                    Try again
                  </Button>
                </div>
              )}

              {!vehiclesQuery.isLoading &&
                !vehiclesQuery.isError &&
                vehicles.length === 0 && (
                  <EmptyStateCard
                    icon={Motorbike}
                    title="No rides published yet"
                    description="Approved rental shops have not published any vehicles yet. Check back soon, or browse the shops that are already part of RideLocal."
                  >
                    <Link to="/shops" className={buttonVariants()}>
                      <Store aria-hidden="true" />
                      Browse rental shops
                    </Link>
                    <Link
                      to="/register/partner"
                      className={buttonVariants({ variant: 'outline' })}
                    >
                      List your shop
                    </Link>
                  </EmptyStateCard>
                )}

              {vehicles.length > 0 && filtered.length === 0 && (
                <EmptyStateCard
                  icon={Search}
                  title="No rides match these filters"
                  description="Try another search term, category, transmission or city."
                >
                  <Button variant="outline" onClick={clearFilters}>
                    Clear all filters
                  </Button>
                </EmptyStateCard>
              )}

              {filtered.length > 0 && (
                <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {filtered.map((vehicle) => (
                    <VehicleCard key={vehicle.id} vehicle={vehicle} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <Dialog
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filter rides"
        description="Choose how the catalog is filtered. Results update in the URL as you change them."
        footer={
          <>
            <Button
              variant="outline"
              onClick={clearFilters}
              disabled={!hasFilters}
              className="sm:mr-auto"
            >
              Clear all
            </Button>
            <Button onClick={() => setFiltersOpen(false)}>
              Show {filtered.length} {filtered.length === 1 ? 'ride' : 'rides'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">{renderFilterControls('mobile')}</div>
      </Dialog>
    </div>
  )
}
