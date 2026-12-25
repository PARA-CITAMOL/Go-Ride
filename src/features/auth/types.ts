export type AppRole = 'customer' | 'shop_owner' | 'admin'
export type VerificationStatus = 'pending' | 'approved' | 'rejected' | 'suspended'
export type ShopMemberRole = 'owner' | 'manager' | 'staff'

export interface Profile {
  id: string
  fullName: string
  email: string
  phone: string | null
  avatarUrl: string | null
  role: AppRole
  createdAt: string
  updatedAt: string
}

export interface ProfileRow {
  id: string
  full_name: string
  email: string
  phone: string | null
  avatar_url: string | null
  role: AppRole
  created_at: string
  updated_at: string
}

export interface Shop {
  id: string
  name: string
  slug: string
  description: string | null
  ownerId: string
  phone: string | null
  email: string | null
  address: string | null
  city: string | null
  region: string | null
  latitude: number | null
  longitude: number | null
  logoUrl: string | null
  coverImageUrl: string | null
  verificationStatus: VerificationStatus
  advancePercentage: number
  commissionPercentage: number | null
  rejectionReason: string | null
  reviewedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface ShopRow {
  id: string
  name: string
  slug: string
  description: string | null
  owner_id: string
  phone: string | null
  email: string | null
  address: string | null
  city: string | null
  region: string | null
  latitude: number | null
  longitude: number | null
  logo_url: string | null
  cover_image_url: string | null
  verification_status: VerificationStatus
  advance_percentage: number | string
  commission_percentage: number | string | null
  rejection_reason: string | null
  reviewed_at: string | null
  created_at: string
  updated_at: string
}

export interface PublicShopRow {
  id: string
  name: string
  slug: string
  description: string | null
  phone: string | null
  email: string | null
  address: string | null
  city: string | null
  region: string | null
  logo_url: string | null
  cover_image_url: string | null
  verification_status: VerificationStatus
  advance_percentage: number | string
  created_at: string
  updated_at: string
}

export interface PublicShop {
  id: string
  name: string
  slug: string
  description: string | null
  phone: string | null
  email: string | null
  address: string | null
  city: string | null
  region: string | null
  logoUrl: string | null
  coverImageUrl: string | null
  verificationStatus: VerificationStatus
  advancePercentage: number
  createdAt: string
  updatedAt: string
}

export interface ShopAccess {
  shop: Shop
  memberRole: ShopMemberRole | null
}

export interface AdminShop extends Shop {
  ownerName: string | null
  ownerEmail: string | null
}

export interface ShopApplicationInput {
  name: string
  phone: string
  email?: string
  address: string
  city: string
  region?: string
  description?: string
}

export interface ShopProfileInput {
  name: string
  phone: string
  email: string
  address: string
  city: string
  region: string
  description: string
  logoUrl: string | null
  coverImageUrl: string | null
}

export type ShopImageKind = 'logo' | 'cover'
