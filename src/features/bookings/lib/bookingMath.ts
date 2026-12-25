import type { Booking, BookingConflictSource } from '../types'
import { CURRENCY_SYMBOL, TIMEZONE } from './bookingLabels'

export function daysBetween(pickupDate: string, returnDate: string): number | null {
  const pickup = parseIsoDate(pickupDate)
  const returnDay = parseIsoDate(returnDate)
  if (!pickup || !returnDay) return null
  const diff = Math.round((returnDay.getTime() - pickup.getTime()) / 86_400_000)
  return diff > 0 ? diff : null
}

export function estimateRentalPrice(
  dailyPrice: number,
  pickupDate: string,
  returnDate: string,
): { days: number; total: number } | null {
  const days = daysBetween(pickupDate, returnDate)
  if (!days) return null
  return { days, total: Math.round(dailyPrice * days * 100) / 100 }
}

export function todayInDhaka(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

export function parseIsoDate(value: string | null): Date | null {
  if (!value) return null
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(Date.UTC(year, month - 1, day, 12))
  if (Number.isNaN(date.getTime())) return null
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null
  }
  return date
}

export function formatBookingDate(value: string | null): string {
  const date = parseIsoDate(value)
  if (!date) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

export function formatBookingTime(value: string | null): string {
  if (!value) return '—'
  const match = /^(\d{2}):(\d{2})/.exec(value)
  if (!match) return value
  const hours = Number(match[1])
  const minutes = Number(match[2])
  const suffix = hours >= 12 ? 'PM' : 'AM'
  const displayHours = hours % 12 === 0 ? 12 : hours % 12
  return `${displayHours}:${String(minutes).padStart(2, '0')} ${suffix}`
}

export function formatBookingDateTime(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: TIMEZONE,
  }).format(date)
}

export function formatMoney(value: number): string {
  return `${CURRENCY_SYMBOL}${new Intl.NumberFormat('en-BD', {
    maximumFractionDigits: 2,
  }).format(value)}`
}

interface WindowLike {
  pickupDate: string
  pickupTime: string
  returnDate: string
  returnTime: string | null
}

function windowStart(window: WindowLike): number | null {
  const date = parseIsoDate(window.pickupDate)
  if (!date) return null
  return date.getTime() + timeToMinutes(window.pickupTime) * 60_000
}

function windowEnd(window: WindowLike): number | null {
  const date = parseIsoDate(window.returnDate)
  if (!date) return null
  const minutes = window.returnTime ? timeToMinutes(window.returnTime) : 23 * 60 + 59
  return date.getTime() + minutes * 60_000
}

function timeToMinutes(value: string): number {
  const match = /^(\d{2}):(\d{2})/.exec(value)
  if (!match) return 0
  return Number(match[1]) * 60 + Number(match[2])
}

export function bookingWindowsOverlap(a: WindowLike, b: WindowLike): boolean {
  const aStart = windowStart(a)
  const aEnd = windowEnd(a)
  const bStart = windowStart(b)
  const bEnd = windowEnd(b)
  if (aStart === null || aEnd === null || bStart === null || bEnd === null) return false
  return aStart < bEnd && bStart < aEnd
}

export function findOverlappingConflicts(
  target: WindowLike & { id: string },
  candidates: BookingConflictSource[],
): BookingConflictSource[] {
  return candidates.filter(
    (candidate) => candidate.id !== target.id && bookingWindowsOverlap(target, candidate),
  )
}

export function canCustomerCancel(
  booking: Pick<Booking, 'status' | 'pickupDate'>,
): boolean {
  return (
    (booking.status === 'pending' || booking.status === 'confirmed') &&
    booking.pickupDate >= todayInDhaka()
  )
}

export function canShopComplete(
  booking: Pick<Booking, 'status' | 'pickupDate'>,
): boolean {
  return booking.status === 'confirmed' && booking.pickupDate <= todayInDhaka()
}
