import type { PaymentStatus } from '@/features/finance/types'
import type { VehicleCategory } from '@/features/vehicles/types'

export type BookingStatus = 'pending' | 'confirmed' | 'rejected' | 'cancelled' | 'completed'

export interface BookingRow {
  id: string
  booking_reference: string
  customer_id: string
  shop_id: string
  vehicle_id: string | null
  pickup_date: string
  return_date: string
  pickup_time: string
  return_time: string | null
  customer_name: string
  customer_phone: string
  customer_email: string
  customer_notes: string | null
  rental_duration: number
  estimated_rental_price: number | string
  estimated_deposit: number | string | null
  rental_subtotal: number | string
  additional_charges: number | string
  discount_amount: number | string
  total_amount: number | string
  advance_percentage: number | string
  advance_amount: number | string
  remaining_balance: number | string
  commission_percentage: number | string
  commission_amount: number | string
  shop_earnings: number | string
  payment_status: PaymentStatus
  currency: string
  booking_status: BookingStatus
  shop_response_note: string | null
  rejection_reason: string | null
  cancellation_reason: string | null
  vehicle_name: string
  vehicle_image_url: string | null
  vehicle_category: VehicleCategory | null
  vehicle_custom_category: string | null
  shop_name: string
  shop_slug: string | null
  shop_phone: string | null
  shop_email: string | null
  shop_city: string | null
  shop_region: string | null
  created_at: string
  updated_at: string
}

export interface Booking {
  id: string
  bookingReference: string
  customerId: string
  shopId: string
  vehicleId: string | null
  pickupDate: string
  returnDate: string
  pickupTime: string
  returnTime: string | null
  customerName: string
  customerPhone: string
  customerEmail: string
  customerNotes: string | null
  rentalDuration: number
  estimatedRentalPrice: number
  estimatedDeposit: number | null
  rentalSubtotal: number
  additionalCharges: number
  discountAmount: number
  totalAmount: number
  advancePercentage: number
  advanceAmount: number
  remainingBalance: number
  commissionPercentage: number
  commissionAmount: number
  shopEarnings: number
  paymentStatus: PaymentStatus
  currency: string
  status: BookingStatus
  shopResponseNote: string | null
  rejectionReason: string | null
  cancellationReason: string | null
  vehicleName: string
  vehicleImageUrl: string | null
  vehicleCategory: VehicleCategory | null
  vehicleCustomCategory: string | null
  shopName: string
  shopSlug: string | null
  shopPhone: string | null
  shopEmail: string | null
  shopCity: string | null
  shopRegion: string | null
  createdAt: string
  updatedAt: string
}

export interface BookingRequestInput {
  vehicleId: string
  pickupDate: string
  returnDate: string
  pickupTime: string
  returnTime: string | null
  customerName: string
  customerPhone: string
  customerEmail: string
  customerNotes: string | null
}

export interface BookingCounts {
  total: number
  pending: number
  confirmed: number
  rejected: number
  cancelled: number
  completed: number
}

export interface BookingConflictSource {
  id: string
  bookingReference: string
  customerName: string
  pickupDate: string
  pickupTime: string
  returnDate: string
  returnTime: string | null
  status: BookingStatus
}
