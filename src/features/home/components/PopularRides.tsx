import { useQuery } from '@tanstack/react-query'
import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Skeleton } from '@/components/ui/skeleton'
import { VehicleCard } from '@/features/vehicles/components/VehicleCard'
import { fetchPublicVehicles } from '@/features/vehicles/services/vehicleService'

export function PopularRides() {
  const vehiclesQuery = useQuery({
    queryKey: ['public-vehicles'],
    queryFn: fetchPublicVehicles,
  })

  const vehicles = (vehiclesQuery.data ?? []).slice(0, 3)

  if (!vehiclesQuery.isLoading && vehicles.length === 0) {
    return null
  }

  return (
    <section aria-labelledby="popular-rides" className="bg-background">
      <div className="shell py-16 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <p className="flex w-fit items-center gap-2 rounded-full border border-primary/15 bg-primary/[0.07] px-3 py-1 text-[0.66rem] font-semibold uppercase tracking-[0.16em] text-primary">
              <span className="size-1.5 rounded-full bg-primary" aria-hidden="true" />
              Fresh listings
            </p>
            <h2
              id="popular-rides"
              className="mt-3 text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
            >
              Popular rides
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Freshly listed bikes and scooters from approved local shops.
            </p>
          </div>
          <Link
            to="/vehicles"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
          >
            Browse all rides
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {vehiclesQuery.isLoading
            ? Array.from({ length: 3 }, (_, index) => (
                <div
                  key={index}
                  className="overflow-hidden rounded-2xl border border-border bg-card"
                >
                  <Skeleton className="aspect-[4/3] w-full rounded-none" />
                  <div className="space-y-2.5 p-5">
                    <Skeleton className="h-4 w-3/5" />
                    <Skeleton className="h-3 w-4/5" />
                    <Skeleton className="h-3 w-2/5" />
                    <Skeleton className="mt-3 h-6 w-1/3" />
                  </div>
                </div>
              ))
            : vehicles.map((vehicle) => <VehicleCard key={vehicle.id} vehicle={vehicle} />)}
        </div>
      </div>
    </section>
  )
}
