export type PaymentStatus =
  | 'unpaid'
  | 'pending'
  | 'advance_due'
  | 'partially_paid'
  | 'paid'
  | 'failed'
  | 'refunded'
  | 'partially_refunded'

export type PaymentProvider = 'bkash' | 'nagad' | 'bank_transfer' | 'other'

export type RefundStatus = 'requested' | 'processing' | 'completed' | 'failed' | 'cancelled'

export type PayoutStatus = 'pending' | 'processing' | 'paid' | 'failed' | 'cancelled'

export interface PlatformSettingsRow {
  id: boolean
  platform_name: string
  default_commission_percentage: number | string
  commission_basis: string
  updated_at: string
  updated_by: string | null
}

export interface PlatformSettings {
  platformName: string
  defaultCommissionPercentage: number
  commissionBasis: string
  updatedAt: string
  updatedBy: string | null
}

export interface PaymentRow {
  id: string
  booking_id: string
  customer_id: string
  shop_id: string
  provider: PaymentProvider
  method: string
  transaction_reference: string
  idempotency_key: string
  provider_reference: string | null
  amount: number | string
  currency: string
  status: PaymentStatus
  failure_reason: string | null
  metadata: Record<string, unknown> | null
  created_at: string
  verified_at: string | null
}

export interface Payment {
  id: string
  bookingId: string
  customerId: string
  shopId: string
  provider: PaymentProvider
  method: string
  transactionReference: string
  providerReference: string | null
  amount: number
  currency: string
  status: PaymentStatus
  failureReason: string | null
  createdAt: string
  verifiedAt: string | null
}

export interface RefundRow {
  id: string
  booking_id: string
  payment_id: string
  customer_id: string
  shop_id: string
  amount: number | string
  currency: string
  reason: string
  status: RefundStatus
  reference: string | null
  created_at: string
  processed_at: string | null
}

export interface Refund {
  id: string
  bookingId: string
  paymentId: string
  customerId: string
  shopId: string
  amount: number
  currency: string
  reason: string
  status: RefundStatus
  reference: string | null
  createdAt: string
  processedAt: string | null
}

export interface PayoutRow {
  id: string
  shop_id: string
  amount: number | string
  currency: string
  status: PayoutStatus
  reference: string | null
  note: string | null
  created_at: string
  processed_at: string | null
}

export interface Payout {
  id: string
  shopId: string
  amount: number
  currency: string
  status: PayoutStatus
  reference: string | null
  note: string | null
  createdAt: string
  processedAt: string | null
}

export interface BookingFinancialBreakdown {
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
}

export interface ShopFinancialSummary {
  bookingCount: number
  activeBookingValue: number
  confirmedBookingValue: number
  advanceRequired: number
  commissionAccrued: number
  estimatedNetEarnings: number
  paymentsReceived: number
  payoutsPaid: number
  refundedAmount: number
  pendingPayouts: number
}

export interface PlatformFinancialSummary {
  bookingCount: number
  totalBookingValue: number
  confirmedBookingValue: number
  advanceDue: number
  commissionAccrued: number
  shopEarningsAccrued: number
  paymentsRecorded: number
  refundsCompleted: number
  payoutsPending: number
  payoutsPaid: number
}
