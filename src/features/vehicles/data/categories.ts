import categoryPremiumLarge from '@/assets/images/category-premium-bikes.jpg'
import categoryPremiumSmall from '@/assets/images/category-premium-bikes-sm.jpg'
import categoryMotorcyclesLarge from '@/assets/images/category-motorcycles.jpg'
import categoryMotorcyclesSmall from '@/assets/images/category-motorcycles-sm.jpg'
import categoryScootersLarge from '@/assets/images/category-scooters.jpg'
import categoryScootersSmall from '@/assets/images/category-scooters-sm.jpg'
import { Gem, Motorbike, Scooter, type LucideIcon } from 'lucide-react'

export type VehicleCategorySlug = 'scooters' | 'motorcycles' | 'premium-bikes'

export interface VehicleCategory {
  slug: VehicleCategorySlug
  label: string
  blurb: string
  icon: LucideIcon
  image: string
  imageSmall: string
  alt: string
}

export const vehicleCategories: VehicleCategory[] = [
  {
    slug: 'scooters',
    label: 'Scooters',
    blurb: 'Light, easy rides for town streets and coastal roads.',
    icon: Scooter,
    image: categoryScootersLarge,
    imageSmall: categoryScootersSmall,
    alt: 'An orange scooter parked on a blue cobblestone street',
  },
  {
    slug: 'motorcycles',
    label: 'Motorcycles',
    blurb: 'Go further with mountain roads and open-country trips.',
    icon: Motorbike,
    image: categoryMotorcyclesLarge,
    imageSmall: categoryMotorcyclesSmall,
    alt: 'A rider on a blue sport bike on a quiet highway',
  },
  {
    slug: 'premium-bikes',
    label: 'Premium Bikes',
    blurb: 'Standout machines for riders who want something special.',
    icon: Gem,
    image: categoryPremiumLarge,
    imageSmall: categoryPremiumSmall,
    alt: 'A blue Yamaha sport bike parked on a quiet street in warm light',
  },
]

export function findVehicleCategory(slug: string | null | undefined) {
  return vehicleCategories.find((category) => category.slug === slug)
}
