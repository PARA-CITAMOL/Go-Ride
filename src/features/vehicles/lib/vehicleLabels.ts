import type { VerificationStatus } from '@/features/auth/types'
import type { LucideIcon } from 'lucide-react'
import {
  CheckCircle2,
  CircleDashed,
  Clock3,
  EyeOff,
  XCircle,
} from 'lucide-react'
import type {
  VehicleCategory,
  VehicleStatus,
  VehicleTransmission,
} from '../types'

export const vehicleCategoryLabels: Record<VehicleCategory, string> = {
  scooter: 'Scooter',
  motorcycle: 'Motorcycle',
  premium_motorcycle: 'Premium motorcycle',
  other: 'Other',
}

export const vehicleCategoryOptions: Array<{ value: VehicleCategory; label: string }> = [
  { value: 'scooter', label: vehicleCategoryLabels.scooter },
  { value: 'motorcycle', label: vehicleCategoryLabels.motorcycle },
  { value: 'premium_motorcycle', label: vehicleCategoryLabels.premium_motorcycle },
  { value: 'other', label: vehicleCategoryLabels.other },
]

export function formatVehicleCategory(
  category: VehicleCategory,
  customCategoryName?: string | null,
): string {
  if (category === 'other') {
    return customCategoryName?.trim() || vehicleCategoryLabels.other
  }
  return vehicleCategoryLabels[category]
}

export function categoryNameToSlug(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
  return slug || encodeURIComponent(name.trim().toLowerCase())
}

export const vehicleTransmissionLabels: Record<VehicleTransmission, string> = {
  automatic: 'Automatic',
  manual: 'Manual',
}

export const vehicleTransmissionOptions: Array<{
  value: VehicleTransmission
  label: string
}> = [
  { value: 'automatic', label: vehicleTransmissionLabels.automatic },
  { value: 'manual', label: vehicleTransmissionLabels.manual },
]

export const publicCategoryToVehicleCategory: Partial<Record<string, VehicleCategory>> = {
  scooters: 'scooter',
  motorcycles: 'motorcycle',
  'premium-bikes': 'premium_motorcycle',
}

interface StatusConfig {
  label: string
  badge: 'default' | 'sand' | 'outline'
  dot: string
  icon: LucideIcon
  className?: string
}

export const vehicleStatusConfig: Record<VehicleStatus, StatusConfig> = {
  draft: {
    label: 'Draft',
    badge: 'outline',
    dot: 'bg-slate-400',
    icon: CircleDashed,
  },
  published: {
    label: 'Published',
    badge: 'default',
    dot: 'bg-emerald-300',
    icon: CheckCircle2,
  },
  unpublished: {
    label: 'Unpublished',
    badge: 'outline',
    dot: 'bg-slate-500',
    icon: EyeOff,
  },
  under_review: {
    label: 'Under review',
    badge: 'sand',
    dot: 'bg-amber-500',
    icon: Clock3,
  },
  rejected: {
    label: 'Rejected',
    badge: 'outline',
    dot: 'bg-red-500',
    icon: XCircle,
    className: 'border-red-200 bg-red-50 text-red-700',
  },
}

export const vehicleStatusOptions: Array<{ value: VehicleStatus; label: string }> = (
  Object.keys(vehicleStatusConfig) as VehicleStatus[]
).map((value) => ({ value, label: vehicleStatusConfig[value].label }))

export function formatPrice(value: number): string {
  return new Intl.NumberFormat('en-BD', {
    maximumFractionDigits: 0,
  }).format(value)
}

export function formatVehicleDate(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export function shopVerificationLabel(status: VerificationStatus): string {
  return status === 'approved' ? 'Verified partner' : 'Shop not verified'
}
