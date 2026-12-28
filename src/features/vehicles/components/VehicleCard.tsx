import { ArrowRight, BadgeCheck, MapPin, Motorbike, Store } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import {
  formatPrice,
  formatVehicleCategory,
  vehicleTransmissionLabels,
} from '../lib/vehicleLabels'
import type { VehicleWithShop } from '../types'
import { VehiclePhoto } from './VehiclePhoto'

interface VehicleCardProps {
  vehicle: VehicleWithShop
  className?: string
}

export function VehicleCard({ vehicle, className }: VehicleCardProps) {
  const image = vehicle.primaryImageUrl ?? vehicle.images[0] ?? null
  const shop = vehicle.shop
  const location = shop ? [shop.city, shop.region].filter(Boolean).join(', ') : ''

  return (
    <Link
      to={`/vehicles/${vehicle.id}`}
      className={cn(
        'group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-card transition duration-300 ease-out',
        'hover:-translate-y-1 hover:border-primary/30 hover:shadow-card',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background',
        'motion-reduce:hover:translate-y-0',
        className,
      )}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-sand">
        {image ? (
          <VehiclePhoto
            src={image}
            alt={`${vehicle.name} — ${vehicle.brand} ${vehicle.model}`}
            loading="lazy"
            imageClassName="transition-transform duration-700 group-hover:scale-105 motion-reduce:transform-none"
          />
        ) : (
          <div
            aria-hidden="true"
            className="absolute inset-0 grid place-items-center bg-[radial-gradient(120%_140%_at_85%_0%,rgba(46,107,255,0.16),transparent_60%),linear-gradient(140deg,#eef2fb,#e1e7f6)]"
          >
            <span className="grid size-16 place-items-center rounded-3xl bg-card/70 text-primary/40">
              <Motorbike className="size-7" strokeWidth={1.5} aria-hidden="true" />
            </span>
          </div>
        )}
        <Badge variant="glass" className="absolute left-3 top-3">
          {formatVehicleCategory(vehicle.category, vehicle.customCategoryName)}
        </Badge>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold text-foreground">{vehicle.name}</h3>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {[vehicle.brand, vehicle.model, vehicle.modelYear].filter(Boolean).join(' · ')}
            </p>
          </div>
          <Badge variant="outline" className="shrink-0">
            {vehicleTransmissionLabels[vehicle.transmission]}
          </Badge>
        </div>

        <div className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
          {shop?.verificationStatus === 'approved' ? (
            <BadgeCheck className="size-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
          ) : (
            <Store className="size-3.5 shrink-0" aria-hidden="true" />
          )}
          <span className="truncate">{shop?.name ?? 'Rental shop'}</span>
          {location && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex min-w-0 items-center gap-1">
                <MapPin className="size-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{location}</span>
              </span>
            </>
          )}
        </div>

        <div className="mt-auto flex items-end justify-between gap-3 border-t border-border pt-4">
          <p className="text-lg font-bold tracking-tight text-foreground">
            ৳{formatPrice(vehicle.dailyPrice)}
            <span className="ml-1 text-xs font-medium text-muted-foreground">/ day</span>
          </p>
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary">
            View details
            <ArrowRight
              className="size-4 transition-transform duration-300 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </div>
      </div>
    </Link>
  )
}
