import type { User } from '@supabase/supabase-js'
import { requireSupabase } from '@/lib/supabase/client'
import { toProfile, toPublicShop, toShop } from '../lib/mappers'
import { pendingShopApplicationSchema } from '../schemas/authSchemas'
import type {
  AdminShop,
  Profile,
  ProfileRow,
  PublicShop,
  PublicShopRow,
  Shop,
  ShopAccess,
  ShopApplicationInput,
  ShopMemberRole,
  ShopProfileInput,
  ShopRow,
  VerificationStatus,
} from '../types'

export const PUBLIC_SHOP_COLUMNS =
  'id,name,slug,description,phone,email,address,city,region,logo_url,cover_image_url,verification_status,advance_percentage,created_at,updated_at'

interface MembershipRow {
  shop_id: string
  member_role: ShopMemberRole
  shops: ShopRow | ShopRow[] | null
}

interface AdminProfileRow {
  id: string
  full_name: string
  email: string
}

export async function fetchMyShopAccess(userId: string): Promise<ShopAccess[]> {
  const client = requireSupabase()
  const [membershipResult, ownedResult] = await Promise.all([
    client
      .from('shop_members')
      .select('shop_id, member_role, shops(*)')
      .eq('user_id', userId),
    client.from('shops').select('*').eq('owner_id', userId),
  ])

  if (membershipResult.error) throw membershipResult.error
  if (ownedResult.error) throw ownedResult.error

  const accessByShop = new Map<string, ShopAccess>()

  for (const row of (ownedResult.data ?? []) as ShopRow[]) {
    accessByShop.set(row.id, { shop: toShop(row), memberRole: 'owner' })
  }

  for (const row of (membershipResult.data ?? []) as unknown as MembershipRow[]) {
    const shopRow = Array.isArray(row.shops) ? row.shops[0] : row.shops
    if (!shopRow || accessByShop.has(shopRow.id)) continue
    accessByShop.set(shopRow.id, {
      shop: toShop(shopRow),
      memberRole: row.member_role,
    })
  }

  return [...accessByShop.values()].sort((a, b) =>
    a.shop.createdAt.localeCompare(b.shop.createdAt),
  )
}

export async function createShopApplication(input: ShopApplicationInput): Promise<Shop> {
  const { data, error } = await requireSupabase().rpc('create_shop_application', {
    p_name: input.name,
    p_phone: input.phone,
    p_address: input.address,
    p_city: input.city,
    p_email: input.email || null,
    p_region: input.region || null,
    p_description: input.description || null,
  })

  if (error) throw error
  return toShop(data as ShopRow)
}

export async function processPendingShopApplication(
  user: User,
  profile: Profile,
  currentShops: ShopAccess[],
): Promise<Shop | null> {
  if (profile.role !== 'customer' || currentShops.length > 0) return null

  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>
  const rawApplication = metadata.pending_shop_application
  if (!rawApplication || typeof rawApplication !== 'object') return null

  const parsed = pendingShopApplicationSchema.safeParse(rawApplication)
  if (!parsed.success) return null

  return createShopApplication({
    name: parsed.data.name,
    phone: parsed.data.phone,
    email: parsed.data.email || undefined,
    address: parsed.data.address,
    city: parsed.data.city,
    region: parsed.data.region || undefined,
    description: parsed.data.description || undefined,
  })
}

export async function updateShop(shopId: string, input: ShopProfileInput): Promise<Shop> {
  const { data, error } = await requireSupabase()
    .from('shops')
    .update({
      name: input.name,
      phone: input.phone,
      email: input.email || null,
      address: input.address,
      city: input.city,
      region: input.region || null,
      description: input.description || null,
      logo_url: input.logoUrl,
      cover_image_url: input.coverImageUrl,
    })
    .eq('id', shopId)
    .select('*')
    .single()

  if (error) throw error
  return toShop(data as ShopRow)
}

export async function resubmitShopApplication(shopId: string): Promise<Shop> {
  const { data, error } = await requireSupabase().rpc('resubmit_shop_application', {
    p_shop_id: shopId,
  })

  if (error) throw error
  return toShop(data as ShopRow)
}

export async function fetchPublicShops(): Promise<PublicShop[]> {
  const { data, error } = await requireSupabase()
    .from('shops')
    .select(PUBLIC_SHOP_COLUMNS)
    .eq('verification_status', 'approved')
    .order('name', { ascending: true })

  if (error) throw error
  return ((data ?? []) as unknown as PublicShopRow[]).map(toPublicShop)
}

export async function fetchPublicShopBySlug(slug: string): Promise<PublicShop | null> {
  const { data, error } = await requireSupabase()
    .from('shops')
    .select(PUBLIC_SHOP_COLUMNS)
    .eq('slug', slug)
    .eq('verification_status', 'approved')
    .maybeSingle()

  if (error) throw error
  return data ? toPublicShop(data as unknown as PublicShopRow) : null
}

export async function fetchAdminShopById(shopId: string): Promise<AdminShop | null> {
  const client = requireSupabase()
  const { data, error } = await client.from('shops').select('*').eq('id', shopId).maybeSingle()

  if (error) throw error
  if (!data) return null

  const row = data as ShopRow
  const { data: owner, error: ownerError } = await client
    .from('profiles')
    .select('id, full_name, email')
    .eq('id', row.owner_id)
    .maybeSingle()

  if (ownerError) throw ownerError

  const ownerRow = owner as AdminProfileRow | null

  return {
    ...toShop(row),
    ownerName: ownerRow?.full_name || null,
    ownerEmail: ownerRow?.email || null,
  }
}

export async function fetchShopsForAdmin(): Promise<AdminShop[]> {
  const client = requireSupabase()
  const { data: shopRows, error: shopError } = await client
    .from('shops')
    .select('*')
    .order('created_at', { ascending: false })

  if (shopError) throw shopError

  const rows = (shopRows ?? []) as ShopRow[]
  const ownerIds = [...new Set(rows.map((row) => row.owner_id))]
  const owners = new Map<string, AdminProfileRow>()

  if (ownerIds.length > 0) {
    const { data: profileRows, error: profileError } = await client
      .from('profiles')
      .select('id, full_name, email')
      .in('id', ownerIds)

    if (profileError) throw profileError

    for (const profile of (profileRows ?? []) as AdminProfileRow[]) {
      owners.set(profile.id, profile)
    }
  }

  return rows.map((row) => {
    const owner = owners.get(row.owner_id)
    return {
      ...toShop(row),
      ownerName: owner?.full_name || null,
      ownerEmail: owner?.email || null,
    }
  })
}

export async function reviewShop(
  shopId: string,
  status: VerificationStatus,
  rejectionReason?: string,
): Promise<Shop> {
  const { data, error } = await requireSupabase().rpc('review_shop_application', {
    p_shop_id: shopId,
    p_status: status,
    p_rejection_reason: rejectionReason?.trim() || null,
  })

  if (error) throw error
  return toShop(data as ShopRow)
}

export async function fetchProfilesForAdmin(): Promise<Profile[]> {
  const { data, error } = await requireSupabase()
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) throw error
  return ((data ?? []) as ProfileRow[]).map(toProfile)
}
