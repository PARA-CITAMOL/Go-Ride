import type { BookingFinancialBreakdown } from '../types'

export function toPaisa(amount: number): number {
  return Math.round(amount * 100)
}

export function fromPaisa(paisa: number): number {
  return Math.round(paisa) / 100
}

export function roundMoney(amount: number): number {
  return fromPaisa(toPaisa(amount))
}

export function percentageOf(amount: number, percentage: number): number {
  return fromPaisa(Math.round((toPaisa(amount) * percentage) / 100))
}

export function normalizePercentage(value: number): number {
  return Math.min(Math.max(value, 0), 100)
}

export interface FinancialInput {
  rentalSubtotal: number
  additionalCharges?: number
  discountAmount?: number
  advancePercentage?: number
  commissionPercentage?: number
}

export function computeBookingFinancials({
  rentalSubtotal,
  additionalCharges = 0,
  discountAmount = 0,
  advancePercentage = 0,
  commissionPercentage = 0,
}: FinancialInput): BookingFinancialBreakdown {
  const subtotal = roundMoney(rentalSubtotal)
  const charges = roundMoney(additionalCharges)
  const discount = roundMoney(discountAmount)
  const advancePct = roundMoney(normalizePercentage(advancePercentage))
  const commissionPct = roundMoney(normalizePercentage(commissionPercentage))

  const totalAmount = roundMoney(Math.max(subtotal + charges - discount, 0))
  const advanceAmount = percentageOf(totalAmount, advancePct)
  const commissionAmount = percentageOf(totalAmount, commissionPct)

  return {
    rentalSubtotal: subtotal,
    additionalCharges: charges,
    discountAmount: discount,
    totalAmount,
    advancePercentage: advancePct,
    advanceAmount,
    remainingBalance: roundMoney(totalAmount - advanceAmount),
    commissionPercentage: commissionPct,
    commissionAmount,
    shopEarnings: roundMoney(totalAmount - commissionAmount),
  }
}

export function formatPercentage(value: number): string {
  return `${Math.round(value * 100) / 100}%`
}

const percentageInputPattern = /^\d{1,3}(\.\d{1,2})?$/

export function parsePercentageInput(value: string): number | null {
  const trimmed = value.trim()
  if (!percentageInputPattern.test(trimmed)) return null
  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) return null
  return Math.round(parsed * 100) / 100
}
