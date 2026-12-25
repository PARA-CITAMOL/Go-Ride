import { requireSupabase } from '@/lib/supabase/client'
import { toBooking } from '../lib/mappers'
import type {
  Booking,
  BookingConflictSource,
  BookingRequestInput,
  BookingRow,
  BookingStatus,
} from '../types'

interface BookingConflictRow {
  id: string
  booking_reference: string
  customer_name: string
  pickup_date: string
  pickup_time: string
  return_date: string
  return_time: string | null
  booking_status: BookingStatus
}

function toConflictSource(row: BookingConflictRow): BookingConflictSource {
  return {
    id: row.id,
    bookingReference: row.booking_reference,
    customerName: row.customer_name,
    pickupDate: row.pickup_date,
    pickupTime: row.pickup_time,
    returnDate: row.return_date,
    returnTime: row.return_time,
    status: row.booking_status,
  }
}

function toBookingRow(data: unknown): Booking {
  return toBooking(data as BookingRow)
}

export async function fetchCustomerBookings(customerId: string): Promise<Booking[]> {
  const { data, error } = await requireSupabase()
    .from('bookings')
    .select('*')
    .eq('customer_id', customerId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return ((data ?? []) as BookingRow[]).map(toBooking)
}

export async function fetchShopBookings(shopId: string): Promise<Booking[]> {
  const { data, error } = await requireSupabase()
    .from('bookings')
    .select('*')
    .eq('shop_id', shopId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return ((data ?? []) as BookingRow[]).map(toBooking)
}

export async function fetchBookingsForAdmin(): Promise<Booking[]> {
  const { data, error } = await requireSupabase()
    .from('bookings')
    .select('*')
    .order('created_at', { ascending: false })

  if (error) throw error
  return ((data ?? []) as BookingRow[]).map(toBooking)
}

export async function fetchBookingById(bookingId: string): Promise<Booking | null> {
  const { data, error } = await requireSupabase()
    .from('bookings')
    .select('*')
    .eq('id', bookingId)
    .maybeSingle()

  if (error) throw error
  return data ? toBooking(data as BookingRow) : null
}

export async function fetchVehicleBookingSchedule(
  vehicleId: string,
): Promise<BookingConflictSource[]> {
  const { data, error } = await requireSupabase()
    .from('bookings')
    .select(
      'id,booking_reference,customer_name,pickup_date,pickup_time,return_date,return_time,booking_status',
    )
    .eq('vehicle_id', vehicleId)
    .in('booking_status', ['pending', 'confirmed', 'completed'])
    .order('pickup_date', { ascending: true })

  if (error) throw error
  return ((data ?? []) as BookingConflictRow[]).map(toConflictSource)
}

export async function createBookingRequest(input: BookingRequestInput): Promise<Booking> {
  const { data, error } = await requireSupabase().rpc('create_booking_request', {
    p_vehicle_id: input.vehicleId,
    p_pickup_date: input.pickupDate,
    p_return_date: input.returnDate,
    p_pickup_time: input.pickupTime,
    p_customer_name: input.customerName,
    p_customer_phone: input.customerPhone,
    p_customer_email: input.customerEmail,
    p_customer_notes: input.customerNotes,
    p_return_time: input.returnTime,
  })

  if (error) throw error
  return toBookingRow(data)
}

export async function cancelBooking(bookingId: string, reason: string | null): Promise<Booking> {
  const { data, error } = await requireSupabase().rpc('cancel_booking', {
    p_booking_id: bookingId,
    p_reason: reason,
  })

  if (error) throw error
  return toBookingRow(data)
}

export async function confirmBooking(bookingId: string, note: string | null): Promise<Booking> {
  const { data, error } = await requireSupabase().rpc('confirm_booking', {
    p_booking_id: bookingId,
    p_note: note,
  })

  if (error) throw error
  return toBookingRow(data)
}

export async function rejectBooking(bookingId: string, reason: string | null): Promise<Booking> {
  const { data, error } = await requireSupabase().rpc('reject_booking', {
    p_booking_id: bookingId,
    p_reason: reason,
  })

  if (error) throw error
  return toBookingRow(data)
}

export async function completeBooking(bookingId: string): Promise<Booking> {
  const { data, error } = await requireSupabase().rpc('complete_booking', {
    p_booking_id: bookingId,
  })

  if (error) throw error
  return toBookingRow(data)
}
