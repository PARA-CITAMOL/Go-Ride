import { requireSupabase } from '@/lib/supabase/client'
import { toProfile, toShop } from '@/features/auth/lib/mappers'
import type {
  AppRole,
  Profile,
  ProfileRow,
  ShopMemberRole,
  ShopRow,
  VerificationStatus,
} from '@/features/auth/types'
import { toBooking } from '@/features/bookings/lib/mappers'
import { bookingStatusConfig } from '@/features/bookings/lib/bookingLabels'
import type { BookingRow, BookingStatus } from '@/features/bookings/types'
import { vehicleStatusConfig } from '@/features/vehicles/lib/vehicleLabels'
import type { VehicleStatus } from '@/features/vehicles/types'
import type {
  AdminActivityItem,
  AdminBookingCounts,
  AdminMonthlyPoint,
  AdminOverview,
  AdminShopActivity,
  AdminTeamMember,
  AdminUserDetail,
  AdminUserShop,
  AdminVehicleCounts,
} from '../types'

interface OverviewProfileRow {
  id: string
  full_name: string
  role: AppRole
  created_at: string
}

interface OverviewShopRow {
  id: string
  name: string
  verification_status: VerificationStatus
  created_at: string
  reviewed_at: string | null
}

interface OverviewVehicleRow {
  id: string
  name: string
  status: VehicleStatus
  created_at: string
  reviewed_at: string | null
}

interface OverviewBookingRow {
  id: string
  booking_reference: string
  customer_name: string
  shop_name: string
  booking_status: BookingStatus
  created_at: string
  updated_at: string
}

interface MembershipRow {
  shop_id: string
  member_role: ShopMemberRole
  created_at: string
  shops: ShopRow | ShopRow[] | null
  profiles: { id: string; full_name: string; email: string } | Array<{
    id: string
    full_name: string
    email: string
  }> | null
}

const roleLabels: Record<AppRole, string> = {
  customer: 'Customer',
  shop_owner: 'Shop owner',
  admin: 'Platform admin',
}

const shopActionLabels: Record<VerificationStatus, string> = {
  pending: 'Shop moved back to review',
  approved: 'Shop approved',
  rejected: 'Shop application rejected',
  suspended: 'Shop suspended',
}

const vehicleActionLabels: Record<VehicleStatus, string> = {
  draft: 'Listing saved as draft',
  published: 'Listing published',
  unpublished: 'Listing unpublished',
  under_review: 'Listing submitted for review',
  rejected: 'Listing rejected',
}

export function toAdminBookingCounts(rows: Array<{ booking_status: BookingStatus }>): AdminBookingCounts {
  const counts: AdminBookingCounts = {
    total: rows.length,
    pending: 0,
    confirmed: 0,
    rejected: 0,
    cancelled: 0,
    completed: 0,
  }

  for (const row of rows) {
    counts[row.booking_status] += 1
  }

  return counts
}

export function toAdminVehicleCounts(rows: Array<{ status: VehicleStatus }>): AdminVehicleCounts {
  const counts: AdminVehicleCounts = {
    total: rows.length,
    draft: 0,
    published: 0,
    unpublished: 0,
    under_review: 0,
    rejected: 0,
  }

  for (const row of rows) {
    counts[row.status] += 1
  }

  return counts
}

function monthKey(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

function recentMonths(count: number): AdminMonthlyPoint[] {
  const now = new Date()
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (count - 1 - index), 1)
    return {
      key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`,
      label: new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(date),
      count: 0,
    }
  })
}

function fillMonthly(points: AdminMonthlyPoint[], values: string[]): AdminMonthlyPoint[] {
  const index = new Map(points.map((point) => [point.key, point]))
  for (const value of values) {
    const point = index.get(monthKey(value))
    if (point) point.count += 1
  }
  return points
}

function sortActivity(items: AdminActivityItem[]) {
  return items.sort((a, b) => {
    const first = new Date(a.at).getTime()
    const second = new Date(b.at).getTime()
    if (Number.isNaN(first) || Number.isNaN(second)) return b.at.localeCompare(a.at)
    return second - first
  })
}

export async function fetchAdminOverview(): Promise<AdminOverview> {
  const client = requireSupabase()

  const [profilesResult, shopsResult, vehiclesResult, bookingsResult] = await Promise.all([
    client
      .from('profiles')
      .select('id,full_name,role,created_at')
      .order('created_at', { ascending: false }),
    client
      .from('shops')
      .select('id,name,verification_status,created_at,reviewed_at')
      .order('created_at', { ascending: false }),
    client
      .from('vehicles')
      .select('id,name,status,created_at,reviewed_at')
      .order('created_at', { ascending: false }),
    client
      .from('bookings')
      .select('id,booking_reference,customer_name,shop_name,booking_status,created_at,updated_at')
      .order('created_at', { ascending: false }),
  ])

  if (profilesResult.error) throw profilesResult.error
  if (shopsResult.error) throw shopsResult.error
  if (vehiclesResult.error) throw vehiclesResult.error
  if (bookingsResult.error) throw bookingsResult.error

  const profiles = (profilesResult.data ?? []) as OverviewProfileRow[]
  const shops = (shopsResult.data ?? []) as OverviewShopRow[]
  const vehicles = (vehiclesResult.data ?? []) as OverviewVehicleRow[]
  const bookings = (bookingsResult.data ?? []) as OverviewBookingRow[]

  const users = {
    total: profiles.length,
    customer: 0,
    shop_owner: 0,
    admin: 0,
    joinedLast30Days: 0,
  }

  const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000
  for (const profile of profiles) {
    users[profile.role] += 1
    const joined = new Date(profile.created_at).getTime()
    if (!Number.isNaN(joined) && joined >= thirtyDaysAgo) users.joinedLast30Days += 1
  }

  const shopCounts = {
    total: shops.length,
    pending: 0,
    approved: 0,
    rejected: 0,
    suspended: 0,
  }
  for (const shop of shops) shopCounts[shop.verification_status] += 1

  const vehicleCounts = toAdminVehicleCounts(vehicles)
  const bookingCounts = toAdminBookingCounts(bookings)

  const monthlyBookings = fillMonthly(
    recentMonths(6),
    bookings.map((booking) => booking.created_at),
  )
  const monthlyRegistrations = fillMonthly(
    recentMonths(6),
    profiles.map((profile) => profile.created_at),
  )

  const activity: AdminActivityItem[] = []

  for (const profile of profiles.slice(0, 20)) {
    activity.push({
      id: `account-${profile.id}`,
      kind: 'account',
      title: 'New account created',
      description: `${profile.full_name || 'Unnamed account'} · ${roleLabels[profile.role]}`,
      at: profile.created_at,
      to: `/admin/users/${profile.id}`,
    })
  }

  for (const shop of shops.slice(0, 20)) {
    activity.push({
      id: `shop-created-${shop.id}`,
      kind: 'shop',
      title: 'Shop application submitted',
      description: shop.name,
      at: shop.created_at,
      to: `/admin/shops/${shop.id}`,
    })

    if (shop.reviewed_at) {
      activity.push({
        id: `shop-reviewed-${shop.id}`,
        kind: 'shop',
        title: shopActionLabels[shop.verification_status],
        description: shop.name,
        at: shop.reviewed_at,
        to: `/admin/shops/${shop.id}`,
      })
    }
  }

  for (const vehicle of vehicles.slice(0, 20)) {
    activity.push({
      id: `vehicle-created-${vehicle.id}`,
      kind: 'vehicle',
      title: 'Listing created',
      description: vehicle.name,
      at: vehicle.created_at,
      to: `/admin/vehicles?q=${encodeURIComponent(vehicle.name)}`,
    })

    if (vehicle.reviewed_at) {
      activity.push({
        id: `vehicle-reviewed-${vehicle.id}`,
        kind: 'vehicle',
        title: vehicleActionLabels[vehicle.status],
        description: vehicle.name,
        at: vehicle.reviewed_at,
        to: `/admin/vehicles?q=${encodeURIComponent(vehicle.name)}`,
      })
    }
  }

  for (const booking of bookings.slice(0, 20)) {
    activity.push({
      id: `booking-created-${booking.id}`,
      kind: 'booking',
      title: 'Booking request created',
      description: `${booking.booking_reference} · ${booking.customer_name} → ${booking.shop_name}`,
      at: booking.created_at,
      to: `/admin/bookings?q=${encodeURIComponent(booking.booking_reference)}`,
    })

    if (booking.updated_at && booking.updated_at !== booking.created_at) {
      activity.push({
        id: `booking-updated-${booking.id}`,
        kind: 'booking',
        title: `Booking ${bookingStatusConfig[booking.booking_status].label.toLowerCase()}`,
        description: `${booking.booking_reference} · ${booking.customer_name}`,
        at: booking.updated_at,
        to: `/admin/bookings?q=${encodeURIComponent(booking.booking_reference)}`,
      })
    }
  }

  return {
    users,
    shops: shopCounts,
    vehicles: vehicleCounts,
    bookings: bookingCounts,
    monthlyBookings,
    monthlyRegistrations,
    recentActivity: sortActivity(activity).slice(0, 10),
  }
}

export async function fetchAdminUserDetail(userId: string): Promise<AdminUserDetail | null> {
  const client = requireSupabase()

  const [profileResult, ownedResult, membershipResult, bookingResult] = await Promise.all([
    client.from('profiles').select('*').eq('id', userId).maybeSingle(),
    client.from('shops').select('*').eq('owner_id', userId).order('created_at', {
      ascending: false,
    }),
    client
      .from('shop_members')
      .select('shop_id,member_role,created_at,shops(*)')
      .eq('user_id', userId),
    client.from('bookings').select('*').eq('customer_id', userId).order('created_at', {
      ascending: false,
    }),
  ])

  if (profileResult.error) throw profileResult.error
  if (ownedResult.error) throw ownedResult.error
  if (membershipResult.error) throw membershipResult.error
  if (bookingResult.error) throw bookingResult.error

  if (!profileResult.data) return null

  const ownedShops = ((ownedResult.data ?? []) as ShopRow[]).map(toShop)
  const ownedIds = new Set(ownedShops.map((shop) => shop.id))

  const memberShops: AdminUserShop[] = []
  for (const row of (membershipResult.data ?? []) as unknown as Array<{
    shop_id: string
    member_role: ShopMemberRole
    shops: ShopRow | ShopRow[] | null
  }>) {
    if (row.member_role === 'owner' || ownedIds.has(row.shop_id)) continue
    const shopRow = Array.isArray(row.shops) ? row.shops[0] : row.shops
    if (shopRow) memberShops.push({ shop: toShop(shopRow), memberRole: row.member_role })
  }

  const bookings = ((bookingResult.data ?? []) as BookingRow[]).map(toBooking)

  return {
    profile: toProfile(profileResult.data as ProfileRow),
    ownedShops,
    memberShops,
    bookings,
    bookingCounts: toAdminBookingCounts(
      bookings.map((booking) => ({ booking_status: booking.status })),
    ),
  }
}

export async function fetchAdminShopActivity(shopId: string): Promise<AdminShopActivity> {
  const client = requireSupabase()

  const [teamResult, vehiclesResult, bookingsResult] = await Promise.all([
    client
      .from('shop_members')
      .select('shop_id,member_role,created_at,profiles(id,full_name,email)')
      .eq('shop_id', shopId),
    client.from('vehicles').select('status').eq('shop_id', shopId),
    client.from('bookings').select('*').eq('shop_id', shopId).order('created_at', {
      ascending: false,
    }),
  ])

  if (teamResult.error) throw teamResult.error
  if (vehiclesResult.error) throw vehiclesResult.error
  if (bookingsResult.error) throw bookingsResult.error

  const team: AdminTeamMember[] = ((teamResult.data ?? []) as unknown as MembershipRow[]).map(
    (row) => {
      const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles
      return {
        userId: profile?.id ?? '',
        name: profile?.full_name || 'Unnamed account',
        email: profile?.email || '',
        role: row.member_role,
        joinedAt: row.created_at,
      }
    },
  )

  const bookings = ((bookingsResult.data ?? []) as BookingRow[]).map(toBooking)

  return {
    team,
    vehicles: toAdminVehicleCounts(
      (vehiclesResult.data ?? []) as Array<{ status: VehicleStatus }>,
    ),
    bookings: {
      total: bookings.length,
      byStatus: toAdminBookingCounts(
        bookings.map((booking) => ({ booking_status: booking.status })),
      ),
      recent: bookings.slice(0, 6),
    },
  }
}

export function adminRoleLabel(role: AppRole): string {
  return roleLabels[role]
}

export function adminBookingStatusLabel(status: BookingStatus): string {
  return bookingStatusConfig[status].label
}

export function adminVehicleStatusLabel(status: VehicleStatus): string {
  return vehicleStatusConfig[status].label
}

export function adminUserJoinedLabel(profile: Profile): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(profile.createdAt))
}
