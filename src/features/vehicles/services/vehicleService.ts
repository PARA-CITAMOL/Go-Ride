import { requireSupabase } from '@/lib/supabase/client'
import { toVehicle, toVehicleWithShop } from '../lib/mappers'
import type {
  Vehicle,
  VehicleCounts,
  VehicleInput,
  VehicleRow,
  VehicleStatus,
  VehicleWithShop,
  VehicleWithShopRow,
} from '../types'

const PUBLIC_VEHICLE_COLUMNS = [
  'id',
  'shop_id',
  'name',
  'brand',
  'model',
  'category',
  'custom_category_name',
  'description',
  'vehicle_type',
  'transmission',
  'engine_capacity_cc',
  'model_year',
  'color',
  'daily_price',
  'security_deposit',
  'images',
  'primary_image_url',
  'status',
  'created_at',
  'updated_at',
].join(',')

const PUBLIC_SHOP_EMBED =
  'shops(id,name,slug,city,region,verification_status,phone,email,logo_url,advance_percentage)'

const ADMIN_SHOP_EMBED = 'shops(id,name,slug,city,region,verification_status)'

function toRowInput(input: VehicleInput) {
  return {
    name: input.name,
    brand: input.brand,
    model: input.model,
    category: input.category,
    custom_category_name: input.customCategoryName,
    description: input.description,
    vehicle_type: input.vehicleType,
    transmission: input.transmission,
    engine_capacity_cc: input.engineCapacityCc,
    model_year: input.modelYear,
    color: input.color,
    registration_number: input.registrationNumber,
    daily_price: input.dailyPrice,
    security_deposit: input.securityDeposit,
    images: input.images,
    primary_image_url: input.images[0] ?? null,
  }
}

export async function fetchVehiclesForShop(shopId: string): Promise<Vehicle[]> {
  const { data, error } = await requireSupabase()
    .from('vehicles')
    .select('*')
    .eq('shop_id', shopId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return ((data ?? []) as VehicleRow[]).map(toVehicle)
}

export async function fetchVehicleById(vehicleId: string): Promise<Vehicle | null> {
  const { data, error } = await requireSupabase()
    .from('vehicles')
    .select('*')
    .eq('id', vehicleId)
    .maybeSingle()

  if (error) throw error
  return data ? toVehicle(data as VehicleRow) : null
}

export async function fetchVehicleCountsForShop(shopId: string): Promise<VehicleCounts> {
  const { data, error } = await requireSupabase()
    .from('vehicles')
    .select('status')
    .eq('shop_id', shopId)

  if (error) throw error

  const counts: VehicleCounts = {
    total: 0,
    draft: 0,
    underReview: 0,
    published: 0,
    unpublished: 0,
    rejected: 0,
  }

  for (const row of (data ?? []) as Array<{ status: VehicleStatus }>) {
    counts.total += 1
    if (row.status === 'under_review') counts.underReview += 1
    else if (row.status === 'unpublished') counts.unpublished += 1
    else counts[row.status] += 1
  }

  return counts
}

export async function createVehicle(
  shopId: string,
  input: VehicleInput,
  status: Extract<VehicleStatus, 'draft' | 'under_review'>,
): Promise<Vehicle> {
  const { data, error } = await requireSupabase()
    .from('vehicles')
    .insert({
      shop_id: shopId,
      status,
      ...toRowInput(input),
    })
    .select('*')
    .single()

  if (error) throw error
  return toVehicle(data as VehicleRow)
}

export async function updateVehicle(
  vehicleId: string,
  input: VehicleInput,
): Promise<Vehicle> {
  const { data, error } = await requireSupabase()
    .from('vehicles')
    .update(toRowInput(input))
    .eq('id', vehicleId)
    .select('*')
    .single()

  if (error) throw error
  return toVehicle(data as VehicleRow)
}

export async function deleteVehicle(vehicleId: string): Promise<void> {
  const { error } = await requireSupabase().from('vehicles').delete().eq('id', vehicleId)
  if (error) throw error
}

export async function submitVehicleListing(vehicleId: string): Promise<Vehicle> {
  const { data, error } = await requireSupabase().rpc('submit_vehicle_listing', {
    p_vehicle_id: vehicleId,
  })

  if (error) throw error
  return toVehicle(data as VehicleRow)
}

export async function unpublishVehicleListing(vehicleId: string): Promise<Vehicle> {
  const { data, error } = await requireSupabase().rpc('unpublish_vehicle_listing', {
    p_vehicle_id: vehicleId,
  })

  if (error) throw error
  return toVehicle(data as VehicleRow)
}

export async function reviewVehicleListing(
  vehicleId: string,
  status: Extract<VehicleStatus, 'published' | 'rejected' | 'unpublished'>,
  rejectionReason?: string,
): Promise<Vehicle> {
  const { data, error } = await requireSupabase().rpc('review_vehicle_listing', {
    p_vehicle_id: vehicleId,
    p_status: status,
    p_rejection_reason: rejectionReason?.trim() || null,
  })

  if (error) throw error
  return toVehicle(data as VehicleRow)
}

export async function fetchPublicVehicles(): Promise<VehicleWithShop[]> {
  const { data, error } = await requireSupabase()
    .from('vehicles')
    .select(`${PUBLIC_VEHICLE_COLUMNS},${PUBLIC_SHOP_EMBED}`)
    .eq('status', 'published')
    .order('created_at', { ascending: false })

  if (error) throw error
  return ((data ?? []) as unknown as VehicleWithShopRow[]).map(toVehicleWithShop)
}

export async function fetchPublicVehicleById(
  vehicleId: string,
): Promise<VehicleWithShop | null> {
  const { data, error } = await requireSupabase()
    .from('vehicles')
    .select(`${PUBLIC_VEHICLE_COLUMNS},${PUBLIC_SHOP_EMBED}`)
    .eq('id', vehicleId)
    .eq('status', 'published')
    .maybeSingle()

  if (error) throw error
  return data ? toVehicleWithShop(data as unknown as VehicleWithShopRow) : null
}

export async function fetchPublicVehiclesForShop(
  shopId: string,
): Promise<VehicleWithShop[]> {
  const { data, error } = await requireSupabase()
    .from('vehicles')
    .select(`${PUBLIC_VEHICLE_COLUMNS},${PUBLIC_SHOP_EMBED}`)
    .eq('shop_id', shopId)
    .eq('status', 'published')
    .order('created_at', { ascending: false })

  if (error) throw error
  return ((data ?? []) as unknown as VehicleWithShopRow[]).map(toVehicleWithShop)
}

export async function fetchVehiclesForAdmin(): Promise<VehicleWithShop[]> {
  const { data, error } = await requireSupabase()
    .from('vehicles')
    .select(`*,${ADMIN_SHOP_EMBED}`)
    .order('created_at', { ascending: false })

  if (error) throw error
  return ((data ?? []) as unknown as VehicleWithShopRow[]).map(toVehicleWithShop)
}
