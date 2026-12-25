import { toShop } from '@/features/auth/lib/mappers'
import type { Shop, ShopRow } from '@/features/auth/types'
import { requireSupabase } from '@/lib/supabase/client'
import { toPayment, toPayout, toPlatformSettings, toRefund } from '../lib/mappers'
import type {
  Payment,
  PaymentRow,
  Payout,
  PayoutRow,
  PlatformSettings,
  PlatformSettingsRow,
  Refund,
  RefundRow,
} from '../types'

export async function fetchPlatformSettings(): Promise<PlatformSettings | null> {
  const { data, error } = await requireSupabase()
    .from('platform_settings')
    .select('*')
    .eq('id', true)
    .maybeSingle()

  if (error) throw error
  return data ? toPlatformSettings(data as PlatformSettingsRow) : null
}

export async function setPlatformDefaultCommission(
  percentage: number,
): Promise<PlatformSettings> {
  const { data, error } = await requireSupabase().rpc('set_platform_default_commission', {
    p_percentage: percentage,
  })

  if (error) throw error
  return toPlatformSettings(data as PlatformSettingsRow)
}

export async function setShopCommission(
  shopId: string,
  percentage: number | null,
): Promise<Shop> {
  const { data, error } = await requireSupabase().rpc('set_shop_commission', {
    p_shop_id: shopId,
    p_percentage: percentage,
  })

  if (error) throw error
  return toShop(data as ShopRow)
}

export async function setShopAdvancePercentage(
  shopId: string,
  percentage: number,
): Promise<Shop> {
  const { data, error } = await requireSupabase().rpc('set_shop_advance_percentage', {
    p_shop_id: shopId,
    p_percentage: percentage,
  })

  if (error) throw error
  return toShop(data as ShopRow)
}

export async function fetchShopPayments(shopId: string): Promise<Payment[]> {
  const { data, error } = await requireSupabase()
    .from('payments')
    .select('*')
    .eq('shop_id', shopId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return ((data ?? []) as PaymentRow[]).map(toPayment)
}

export async function fetchBookingPayments(bookingId: string): Promise<Payment[]> {
  const { data, error } = await requireSupabase()
    .from('payments')
    .select('*')
    .eq('booking_id', bookingId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return ((data ?? []) as PaymentRow[]).map(toPayment)
}

export async function fetchShopRefunds(shopId: string): Promise<Refund[]> {
  const { data, error } = await requireSupabase()
    .from('refunds')
    .select('*')
    .eq('shop_id', shopId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return ((data ?? []) as RefundRow[]).map(toRefund)
}

export async function fetchShopPayouts(shopId: string): Promise<Payout[]> {
  const { data, error } = await requireSupabase()
    .from('payouts')
    .select('*')
    .eq('shop_id', shopId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return ((data ?? []) as PayoutRow[]).map(toPayout)
}

export interface PayoutItem {
  payoutId: string
  bookingId: string
  bookingReference: string | null
  amount: number
}

interface PayoutItemRow {
  payout_id: string
  booking_id: string
  amount: number | string
  bookings: { booking_reference: string } | { booking_reference: string }[] | null
}

export async function fetchPayoutItems(payoutIds: string[]): Promise<PayoutItem[]> {
  if (payoutIds.length === 0) return []

  const { data, error } = await requireSupabase()
    .from('payout_items')
    .select('payout_id,booking_id,amount,bookings(booking_reference)')
    .in('payout_id', payoutIds)

  if (error) throw error

  return ((data ?? []) as unknown as PayoutItemRow[]).map((row) => {
    const booking = Array.isArray(row.bookings) ? row.bookings[0] : row.bookings
    return {
      payoutId: row.payout_id,
      bookingId: row.booking_id,
      bookingReference: booking?.booking_reference ?? null,
      amount: Number(row.amount),
    }
  })
}

export async function fetchAllPayments(): Promise<Payment[]> {
  const { data, error } = await requireSupabase()
    .from('payments')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) throw error
  return ((data ?? []) as PaymentRow[]).map(toPayment)
}

export async function fetchAllRefunds(): Promise<Refund[]> {
  const { data, error } = await requireSupabase()
    .from('refunds')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) throw error
  return ((data ?? []) as RefundRow[]).map(toRefund)
}

export async function fetchAllPayouts(): Promise<Payout[]> {
  const { data, error } = await requireSupabase()
    .from('payouts')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) throw error
  return ((data ?? []) as PayoutRow[]).map(toPayout)
}
