import type {
  Vehicle,
  VehicleRow,
  VehicleShopRow,
  VehicleShopSummary,
  VehicleWithShop,
  VehicleWithShopRow,
} from '../types'

export function toVehicle(row: VehicleRow): Vehicle {
  return {
    id: row.id,
    shopId: row.shop_id,
    name: row.name,
    brand: row.brand,
    model: row.model,
    category: row.category,
    customCategoryName: row.custom_category_name,
    description: row.description,
    vehicleType: row.vehicle_type,
    transmission: row.transmission,
    engineCapacityCc: row.engine_capacity_cc,
    modelYear: row.model_year,
    color: row.color,
    registrationNumber: row.registration_number,
    dailyPrice: Number(row.daily_price),
    securityDeposit: row.security_deposit === null ? null : Number(row.security_deposit),
    images: row.images ?? [],
    primaryImageUrl: row.primary_image_url,
    status: row.status,
    rejectionReason: row.rejection_reason,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function toShopSummary(row: VehicleShopRow): VehicleShopSummary {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    city: row.city,
    region: row.region,
    verificationStatus: row.verification_status,
    phone: row.phone ?? null,
    email: row.email ?? null,
    logoUrl: row.logo_url ?? null,
    advancePercentage:
      row.advance_percentage === null || row.advance_percentage === undefined
        ? 0
        : Number(row.advance_percentage),
  }
}

export function toVehicleWithShop(row: VehicleWithShopRow): VehicleWithShop {
  const shopRow = Array.isArray(row.shops) ? row.shops[0] : row.shops
  return {
    ...toVehicle(row),
    shop: shopRow ? toShopSummary(shopRow) : null,
  }
}
