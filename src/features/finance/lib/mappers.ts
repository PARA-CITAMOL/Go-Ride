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

export function toPayment(row: PaymentRow): Payment {
  return {
    id: row.id,
    bookingId: row.booking_id,
    customerId: row.customer_id,
    shopId: row.shop_id,
    provider: row.provider,
    method: row.method,
    transactionReference: row.transaction_reference,
    providerReference: row.provider_reference,
    amount: Number(row.amount),
    currency: row.currency,
    status: row.status,
    failureReason: row.failure_reason,
    createdAt: row.created_at,
    verifiedAt: row.verified_at,
  }
}

export function toRefund(row: RefundRow): Refund {
  return {
    id: row.id,
    bookingId: row.booking_id,
    paymentId: row.payment_id,
    customerId: row.customer_id,
    shopId: row.shop_id,
    amount: Number(row.amount),
    currency: row.currency,
    reason: row.reason,
    status: row.status,
    reference: row.reference,
    createdAt: row.created_at,
    processedAt: row.processed_at,
  }
}

export function toPayout(row: PayoutRow): Payout {
  return {
    id: row.id,
    shopId: row.shop_id,
    amount: Number(row.amount),
    currency: row.currency,
    status: row.status,
    reference: row.reference,
    note: row.note,
    createdAt: row.created_at,
    processedAt: row.processed_at,
  }
}

export function toPlatformSettings(row: PlatformSettingsRow): PlatformSettings {
  return {
    platformName: row.platform_name,
    defaultCommissionPercentage: Number(row.default_commission_percentage),
    commissionBasis: row.commission_basis,
    updatedAt: row.updated_at,
    updatedBy: row.updated_by,
  }
}
