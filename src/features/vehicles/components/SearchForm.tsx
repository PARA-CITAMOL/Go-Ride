import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, MapPin, Search } from 'lucide-react'
import type { ChangeEvent, KeyboardEvent } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { fetchPublicShops } from '@/features/auth/services/shopService'
import { DatePickerField } from '@/features/vehicles/components/DatePickerField'
import { cn } from '@/lib/utils'
import { todayInputValue } from '@/utils/date'

const searchSchema = z
  .object({
    location: z.string().trim().min(2, 'Enter a pickup location.'),
    pickup: z.string().min(1, 'Choose a pickup date.'),
    return: z.string().min(1, 'Choose a return date.'),
  })
  .refine((values) => values.return >= values.pickup, {
    message: 'Return must be on or after the pickup date.',
    path: ['return'],
  })

type SearchValues = z.infer<typeof searchSchema>

interface SearchFormProps {
  defaultValues?: Partial<SearchValues>
  className?: string
}

const labelClass =
  'flex items-center gap-1.5 text-xs font-medium text-muted-foreground'

const inputClass =
  'mt-1.5 w-full min-w-0 border-0 bg-transparent p-0 text-sm font-medium text-foreground outline-none placeholder:text-muted-foreground/70'

export function SearchForm({ defaultValues, className }: SearchFormProps) {
  const navigate = useNavigate()
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<SearchValues>({
    resolver: zodResolver(searchSchema),
    defaultValues: {
      location: '',
      pickup: '',
      return: '',
      ...defaultValues,
    },
  })

  const pickupDate = watch('pickup')
  const returnDate = watch('return')
  const locationTerm = watch('location')
  const today = todayInputValue()

  const shopsQuery = useQuery({
    queryKey: ['public-shops'],
    queryFn: fetchPublicShops,
  })

  const places = useMemo(() => {
    const byCity = new Map<string, { city: string; region: string | null; shopCount: number }>()
    for (const shop of shopsQuery.data ?? []) {
      const city = shop.city?.trim()
      if (!city) continue
      const existing = byCity.get(city)
      if (existing) {
        existing.shopCount += 1
        if (!existing.region && shop.region) existing.region = shop.region
      } else {
        byCity.set(city, { city, region: shop.region, shopCount: 1 })
      }
    }
    return [...byCity.values()].sort((a, b) => a.city.localeCompare(b.city))
  }, [shopsQuery.data])

  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const fieldRef = useRef<HTMLDivElement>(null)

  const term = locationTerm.trim().toLowerCase()
  const matches = useMemo(() => {
    if (!term) return places
    return places.filter(
      (place) =>
        place.city.toLowerCase().includes(term) ||
        (place.region?.toLowerCase().includes(term) ?? false),
    )
  }, [places, term])

  const visible = matches.slice(0, 6)

  useEffect(() => {
    if (!open) return
    function handlePointerDown(event: PointerEvent) {
      if (!fieldRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [open])

  const locationRegistration = register('location')

  function choosePlace(city: string) {
    setValue('location', city, { shouldValidate: true, shouldDirty: true })
    setOpen(false)
    setActiveIndex(0)
  }

  function handleLocationChange(event: ChangeEvent<HTMLInputElement>) {
    locationRegistration.onChange(event)
    setActiveIndex(0)
    setOpen(true)
  }

  function handleLocationKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        setOpen(true)
        return
      }
      if (visible.length === 0) return
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActiveIndex((index) => (index + step + visible.length) % visible.length)
      return
    }
    if (event.key === 'Enter' && open && visible[activeIndex]) {
      event.preventDefault()
      choosePlace(visible[activeIndex].city)
      return
    }
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      setOpen(false)
    }
  }

  function onSubmit(values: SearchValues) {
    setOpen(false)
    const params = new URLSearchParams({
      location: values.location,
      pickup: values.pickup,
      return: values.return,
    })
    navigate(`/vehicles?${params.toString()}`)
  }

  const summary =
    errors.location?.message || errors.pickup?.message || errors.return?.message

  return (
    <div
      className={cn(
        'rounded-2xl border border-border bg-card p-2.5 shadow-float sm:p-3',
        className,
      )}
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="flex flex-col gap-1 px-3.5 pb-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
            <span className="grid size-6 place-items-center rounded-lg bg-primary/10 text-primary">
              <Search className="size-3.5" aria-hidden="true" />
            </span>
            Find your ride
          </h2>
          <p className="text-xs text-muted-foreground">
            Local shops confirm availability
          </p>
        </div>

        <div className="grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_minmax(0,1fr)_auto] lg:items-stretch">
          <div
            ref={fieldRef}
            className="relative flex min-w-0 flex-col justify-center rounded-xl px-3.5 py-3 transition-colors focus-within:bg-muted sm:col-span-2 lg:col-span-1"
          >
            <label htmlFor="search-location" className={labelClass}>
              <MapPin className="size-3.5 text-primary" aria-hidden="true" />
              Pickup location
            </label>
            <input
              id="search-location"
              role="combobox"
              aria-expanded={open}
              aria-controls="pickup-location-panel"
              aria-autocomplete="list"
              aria-haspopup="listbox"
              aria-activedescendant={
                open && visible[activeIndex]
                  ? `pickup-location-${visible[activeIndex].city
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, '-')}`
                  : undefined
              }
              placeholder="City or destination"
              autoComplete="off"
              aria-invalid={Boolean(errors.location)}
              {...locationRegistration}
              onChange={handleLocationChange}
              onFocus={() => setOpen(true)}
              onClick={() => setOpen(true)}
              onKeyDown={handleLocationKeyDown}
              className={inputClass}
            />

            {open && (
              <div className="absolute left-0 right-0 top-full z-40 mt-2.5 animate-slide-down overflow-hidden rounded-2xl border border-border bg-card shadow-float sm:min-w-[22rem]">
                <div className="flex items-center justify-between gap-3 border-b border-border/70 px-3.5 py-2.5">
                  <p className="text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                    Available pickup locations
                  </p>
                  {places.length > 0 && (
                    <span className="rounded-full bg-secondary px-2 py-0.5 text-[0.65rem] font-semibold text-primary">
                      {places.length}
                    </span>
                  )}
                </div>

                <div
                  id="pickup-location-panel"
                  role="listbox"
                  aria-label="Supported pickup locations"
                  className="max-h-72 overflow-y-auto p-1.5"
                >
                  {shopsQuery.isLoading && (
                    <div className="space-y-1.5 p-2" aria-hidden="true">
                      {[0, 1, 2].map((item) => (
                        <div key={item} className="flex items-center gap-3 px-1.5 py-1.5">
                          <Skeleton className="size-8 rounded-lg" />
                          <div className="flex-1 space-y-1.5">
                            <Skeleton className="h-3 w-28" />
                            <Skeleton className="h-2.5 w-20" />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {shopsQuery.isError && (
                    <div className="flex items-start gap-3 p-3.5">
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-red-50 text-red-600">
                        <MapPin className="size-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          Could not load pickup locations
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                          You can still type a city and search for rides.
                        </p>
                      </div>
                    </div>
                  )}

                  {!shopsQuery.isLoading && !shopsQuery.isError && places.length === 0 && (
                    <div className="flex items-start gap-3 p-3.5">
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                        <MapPin className="size-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          No pickup locations yet
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                          Rental shops will appear here once they are approved and listed.
                        </p>
                      </div>
                    </div>
                  )}

                  {!shopsQuery.isLoading && places.length > 0 && visible.length === 0 && (
                    <div className="p-3.5">
                      <p className="text-sm font-semibold text-foreground">
                        No shops in “{locationTerm.trim()}” yet
                      </p>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                        Try one of the supported locations below.
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {places.slice(0, 4).map((place) => (
                          <button
                            key={place.city}
                            type="button"
                            onClick={() => choosePlace(place.city)}
                            className="rounded-full border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-secondary hover:text-primary"
                          >
                            {place.city}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {visible.map((place, index) => {
                    const meta = [
                      place.region && place.region !== place.city ? place.region : null,
                      `${place.shopCount} ${place.shopCount === 1 ? 'shop' : 'shops'}`,
                    ]
                      .filter(Boolean)
                      .join(' · ')
                    return (
                      <button
                        key={place.city}
                        type="button"
                        role="option"
                        id={`pickup-location-${place.city
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '-')}`}
                        aria-selected={index === activeIndex}
                        onPointerDown={(event) => event.preventDefault()}
                        onMouseEnter={() => setActiveIndex(index)}
                        onClick={() => choosePlace(place.city)}
                        className={cn(
                          'flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors',
                          index === activeIndex ? 'bg-secondary' : 'hover:bg-muted',
                        )}
                      >
                        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                          <MapPin className="size-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-foreground">
                            {place.city}
                          </span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {meta}
                          </span>
                        </span>
                        <ArrowRight
                          className="size-3.5 shrink-0 text-muted-foreground/70"
                          aria-hidden="true"
                        />
                      </button>
                    )
                  })}
                </div>

                <div className="flex items-center gap-1.5 border-t border-border/70 px-3.5 py-2 text-[0.65rem] text-muted-foreground">
                  <span className="rounded border border-border bg-background px-1.5 py-0.5 font-medium">
                    ↑↓
                  </span>
                  to browse
                  <span className="ml-1 rounded border border-border bg-background px-1.5 py-0.5 font-medium">
                    Enter
                  </span>
                  to select
                </div>
              </div>
            )}
          </div>

          <DatePickerField
            id="search-pickup"
            label="Pickup date"
            value={pickupDate}
            min={today}
            onChange={(value) =>
              setValue('pickup', value, { shouldValidate: true, shouldDirty: true })
            }
            error={Boolean(errors.pickup)}
            className="lg:border-l lg:border-border"
          />

          <DatePickerField
            id="search-return"
            label="Return date"
            value={returnDate}
            min={pickupDate || today}
            onChange={(value) =>
              setValue('return', value, { shouldValidate: true, shouldDirty: true })
            }
            error={Boolean(errors.return)}
            className="lg:border-l lg:border-border"
          />

          <Button
            type="submit"
            className="mt-2 h-12 w-full rounded-xl px-5 text-sm font-semibold sm:col-span-2 lg:col-span-1 lg:mt-1 lg:h-auto lg:min-h-14 lg:w-auto lg:self-stretch"
          >
            <Search className="size-4" aria-hidden="true" />
            Search available rides
          </Button>
        </div>

        {summary ? (
          <p className="px-3.5 pb-1 pt-2 text-xs font-medium text-red-600" role="alert">
            {summary}
          </p>
        ) : (
          <p className="px-3.5 pb-1 pt-2 text-xs text-muted-foreground">
            Availability and pricing are confirmed by each local rental shop.
          </p>
        )}
      </form>
    </div>
  )
}
