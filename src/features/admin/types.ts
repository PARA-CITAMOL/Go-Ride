import type {
  AppRole,
  Profile,
  Shop,
  ShopMemberRole,
  VerificationStatus,
} from '@/features/auth/types'
import type { Booking, BookingStatus } from '@/features/bookings/types'
import type { VehicleStatus } from '@/features/vehicles/types'

export interface AdminRoleCounts {
  customer: number
  shop_owner: number
  admin: number
}

export interface AdminShopCounts {
  total: number
  pending: number
  approved: number
  rejected: number
  suspended: number
}

export interface AdminVehicleCounts {
  total: number
  draft: number
  published: number
  unpublished: number
  under_review: number
  rejected: number
}

export interface AdminBookingCounts {
  total: number
  pending: number
  confirmed: number
  rejected: number
  cancelled: number
  completed: number
}

export interface AdminMonthlyPoint {
  key: string
  label: string
  count: number
}

export type AdminActivityKind = 'account' | 'shop' | 'vehicle' | 'booking'

export interface AdminActivityItem {
  id: string
  kind: AdminActivityKind
  title: string
  description: string
  at: string
  to?: string
}

export interface AdminOverview {
  users: AdminRoleCounts & { total: number; joinedLast30Days: number }
  shops: AdminShopCounts
  vehicles: AdminVehicleCounts
  bookings: AdminBookingCounts
  monthlyBookings: AdminMonthlyPoint[]
  monthlyRegistrations: AdminMonthlyPoint[]
  recentActivity: AdminActivityItem[]
}

export interface AdminUserShop {
  shop: Shop
  memberRole: ShopMemberRole
}

export interface AdminUserDetail {
  profile: Profile
  ownedShops: Shop[]
  memberShops: AdminUserShop[]
  bookings: Booking[]
  bookingCounts: AdminBookingCounts
}

export interface AdminTeamMember {
  userId: string
  name: string
  email: string
  role: ShopMemberRole
  joinedAt: string
}

export interface AdminShopActivity {
  team: AdminTeamMember[]
  vehicles: AdminVehicleCounts
  bookings: {
    total: number
    byStatus: AdminBookingCounts
    recent: Booking[]
  }
}

export type { AppRole, VerificationStatus, VehicleStatus, BookingStatus }
