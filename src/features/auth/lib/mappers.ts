import type {
  Profile,
  ProfileRow,
  PublicShop,
  PublicShopRow,
  Shop,
  ShopRow,
} from '../types'

export function toProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    avatarUrl: row.avatar_url,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function toShop(row: ShopRow): Shop {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    ownerId: row.owner_id,
    phone: row.phone,
    email: row.email,
    address: row.address,
    city: row.city,
    region: row.region,
    latitude: row.latitude,
    longitude: row.longitude,
    logoUrl: row.logo_url,
    coverImageUrl: row.cover_image_url,
    verificationStatus: row.verification_status,
    advancePercentage: Number(row.advance_percentage ?? 0),
    commissionPercentage:
      row.commission_percentage === null || row.commission_percentage === undefined
        ? null
        : Number(row.commission_percentage),
    rejectionReason: row.rejection_reason,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function toPublicShop(row: PublicShopRow): PublicShop {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    phone: row.phone,
    email: row.email,
    address: row.address,
    city: row.city,
    region: row.region,
    logoUrl: row.logo_url,
    coverImageUrl: row.cover_image_url,
    verificationStatus: row.verification_status,
    advancePercentage: Number(row.advance_percentage ?? 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function initialsFor(name: string, email: string) {
  const source = name.trim() || email.trim()
  if (!source) return 'RL'

  return source
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
}
