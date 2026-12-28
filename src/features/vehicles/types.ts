import type { VerificationStatus } from '@/features/auth/types'

export type VehicleCategory =
  | 'scooter'
  | 'motorcycle'
  | 'premium_motorcycle'
  | 'other'
export type VehicleTransmission = 'automatic' | 'manual'
export type VehicleStatus = 'draft' | 'published' | 'unpublished' | 'under_review' | 'rejected'

export interface VehicleShopSummary {
  id: string
  name: string
  slug: string
  city: string | null
  region: string | null
  verificationStatus: VerificationStatus
  phone: string | null
  email: string | null
  logoUrl: string | null
  advancePercentage: number
}

export interface Vehicle {
  id: string
  shopId: string
  name: string
  brand: string
  model: string
  category: VehicleCategory
  customCategoryName: string | null
  description: string | null
  vehicleType: string | null
  transmission: VehicleTransmission
  engineCapacityCc: number | null
  modelYear: number | null
  color: string | null
  registrationNumber: string | null
  dailyPrice: number
  securityDeposit: number | null
  images: string[]
  primaryImageUrl: string | null
  status: VehicleStatus
  rejectionReason: string | null
  reviewedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface VehicleRow {
  id: string
  shop_id: string
  name: string
  brand: string
  model: string
  category: VehicleCategory
  custom_category_name: string | null
  description: string | null
  vehicle_type: string | null
  transmission: VehicleTransmission
  engine_capacity_cc: number | null
  model_year: number | null
  color: string | null
  registration_number: string | null
  daily_price: number
  security_deposit: number | null
  images: string[] | null
  primary_image_url: string | null
  status: VehicleStatus
  rejection_reason: string | null
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string
  updated_at: string
}

export interface VehicleShopRow {
  id: string
  name: string
  slug: string
  city: string | null
  region: string | null
  verification_status: VerificationStatus
  advance_percentage?: number | string | null
  phone?: string | null
  email?: string | null
  logo_url?: string | null
}

export interface VehicleWithShopRow extends VehicleRow {
  shops: VehicleShopRow | VehicleShopRow[] | null
}

export interface VehicleWithShop extends Vehicle {
  shop: VehicleShopSummary | null
}

export interface VehicleInput {
  name: string
  brand: string
  model: string
  category: VehicleCategory
  customCategoryName: string | null
  description: string | null
  vehicleType: string | null
  transmission: VehicleTransmission
  engineCapacityCc: number | null
  modelYear: number | null
  color: string | null
  registrationNumber: string | null
  dailyPrice: number
  securityDeposit: number | null
  images: string[]
}

export interface VehicleCounts {
  total: number
  draft: number
  underReview: number
  published: number
  unpublished: number
  rejected: number
}
