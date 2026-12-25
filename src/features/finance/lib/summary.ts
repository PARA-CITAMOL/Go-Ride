import type { Booking } from '@/features/bookings/types'
import type {
  Payment,
  Payout,
  PlatformFinancialSummary,
  Refund,
  ShopFinancialSummary,
} from '../types'

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0)
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

export function summarizeShopFinances(
  bookings: Booking[],
  payments: Payment[],
  payouts: Payout[],
  refunds: Refund[],
): ShopFinancialSummary {
  const active = bookings.filter(
    (booking) => booking.status === 'pending' || booking.status === 'confirmed',
  )
  const confirmed = bookings.filter(
    (booking) => booking.status === 'confirmed' || booking.status === 'completed',
  )
  const completed = bookings.filter((booking) => booking.status === 'completed')

  const receivedPayments = payments.filter(
    (payment) =>
      payment.status === 'paid' ||
      payment.status === 'partially_refunded' ||
      payment.status === 'refunded',
  )
  const completedRefunds = refunds.filter((refund) => refund.status === 'completed')
  const paidPayouts = payouts.filter((payout) => payout.status === 'paid')
  const openPayouts = payouts.filter(
    (payout) => payout.status === 'pending' || payout.status === 'processing',
  )

  return {
    bookingCount: bookings.length,
    activeBookingValue: round2(sum(active.map((booking) => booking.totalAmount))),
    confirmedBookingValue: round2(sum(confirmed.map((booking) => booking.totalAmount))),
    advanceRequired: round2(sum(confirmed.map((booking) => booking.advanceAmount))),
    commissionAccrued: round2(sum(completed.map((booking) => booking.commissionAmount))),
    estimatedNetEarnings: round2(sum(completed.map((booking) => booking.shopEarnings))),
    paymentsReceived: round2(sum(receivedPayments.map((payment) => payment.amount))),
    payoutsPaid: round2(sum(paidPayouts.map((payout) => payout.amount))),
    refundedAmount: round2(sum(completedRefunds.map((refund) => refund.amount))),
    pendingPayouts: round2(sum(openPayouts.map((payout) => payout.amount))),
  }
}

export function summarizePlatformFinances(
  bookings: Booking[],
  payments: Payment[],
  payouts: Payout[],
  refunds: Refund[],
): PlatformFinancialSummary {
  const live = bookings.filter(
    (booking) => booking.status !== 'rejected' && booking.status !== 'cancelled',
  )
  const confirmed = bookings.filter(
    (booking) => booking.status === 'confirmed' || booking.status === 'completed',
  )
  const completed = bookings.filter((booking) => booking.status === 'completed')

  const receivedPayments = payments.filter(
    (payment) =>
      payment.status === 'paid' ||
      payment.status === 'partially_refunded' ||
      payment.status === 'refunded',
  )
  const completedRefunds = refunds.filter((refund) => refund.status === 'completed')
  const paidPayouts = payouts.filter((payout) => payout.status === 'paid')
  const openPayouts = payouts.filter(
    (payout) => payout.status === 'pending' || payout.status === 'processing',
  )

  return {
    bookingCount: bookings.length,
    totalBookingValue: round2(sum(live.map((booking) => booking.totalAmount))),
    confirmedBookingValue: round2(sum(confirmed.map((booking) => booking.totalAmount))),
    advanceDue: round2(sum(confirmed.map((booking) => booking.advanceAmount))),
    commissionAccrued: round2(sum(completed.map((booking) => booking.commissionAmount))),
    shopEarningsAccrued: round2(sum(completed.map((booking) => booking.shopEarnings))),
    paymentsRecorded: round2(sum(receivedPayments.map((payment) => payment.amount))),
    refundsCompleted: round2(sum(completedRefunds.map((refund) => refund.amount))),
    payoutsPending: round2(sum(openPayouts.map((payout) => payout.amount))),
    payoutsPaid: round2(sum(paidPayouts.map((payout) => payout.amount))),
  }
}
