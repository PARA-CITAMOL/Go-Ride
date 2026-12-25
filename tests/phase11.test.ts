import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  bookingWindowsOverlap,
  canCustomerCancel,
  canShopComplete,
  daysBetween,
  estimateRentalPrice,
  findOverlappingConflicts,
  parseIsoDate,
  todayInDhaka,
} from '../src/features/bookings/lib/bookingMath.ts'
import {
  computeBookingFinancials,
  normalizePercentage,
  parsePercentageInput,
  percentageOf,
  roundMoney,
} from '../src/features/finance/lib/money.ts'
import {
  summarizePlatformFinances,
  summarizeShopFinances,
} from '../src/features/finance/lib/summary.ts'
import { toRatingSummary } from '../src/features/reviews/lib/mappers.ts'

function addDays(isoDate, days) {
  const [year, month, day] = isoDate.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day + days, 12))
  return date.toISOString().slice(0, 10)
}

function booking(patch) {
  return {
    status: 'pending',
    totalAmount: 0,
    advanceAmount: 0,
    commissionAmount: 0,
    shopEarnings: 0,
    ...patch,
  }
}

describe('booking dates', () => {
  it('bills calendar days between pickup and return', () => {
    assert.equal(daysBetween('2026-12-01', '2026-12-04'), 3)
    assert.deepEqual(estimateRentalPrice(1500, '2026-12-01', '2026-12-04'), {
      days: 3,
      total: 4500,
    })
  })

  it('rejects same-day, reversed and malformed ranges', () => {
    assert.equal(daysBetween('2026-12-01', '2026-12-01'), null)
    assert.equal(daysBetween('2026-12-04', '2026-12-01'), null)
    assert.equal(daysBetween('01/12/2026', '2026-12-04'), null)
  })

  it('rejects impossible calendar dates instead of rolling them over', () => {
    assert.equal(parseIsoDate('2026-02-30'), null)
    assert.equal(parseIsoDate('2026-13-01'), null)
    assert.equal(parseIsoDate('2026-00-10'), null)
    assert.notEqual(parseIsoDate('2026-02-28'), null)
    assert.notEqual(parseIsoDate('2028-02-29'), null)
  })
})

describe('availability windows', () => {
  const firstRental = {
    id: 'a',
    pickupDate: '2026-12-01',
    pickupTime: '09:00',
    returnDate: '2026-12-03',
    returnTime: '09:00',
  }

  it('treats back-to-back rentals as free', () => {
    const nextRental = {
      id: 'b',
      pickupDate: '2026-12-03',
      pickupTime: '09:00',
      returnDate: '2026-12-05',
      returnTime: '09:00',
    }
    assert.equal(bookingWindowsOverlap(firstRental, nextRental), false)
  })

  it('flags overlapping windows and ignores the booking itself', () => {
    const overlapping = {
      id: 'c',
      pickupDate: '2026-12-02',
      pickupTime: '10:00',
      returnDate: '2026-12-04',
      returnTime: '10:00',
    }
    assert.equal(bookingWindowsOverlap(firstRental, overlapping), true)
    assert.deepEqual(
      findOverlappingConflicts(firstRental, [firstRental, overlapping]).map((item) => item.id),
      ['c'],
    )
  })

  it('treats a missing return time as the end of the return day', () => {
    const sameDayPickup = {
      id: 'd',
      pickupDate: '2026-12-03',
      pickupTime: '18:00',
      returnDate: '2026-12-04',
      returnTime: '09:00',
    }
    const openEnded = { ...firstRental, returnTime: null }
    assert.equal(bookingWindowsOverlap(openEnded, sameDayPickup), true)
  })
})

describe('booking actions mirror the SQL workflow', () => {
  const today = todayInDhaka()

  it('allows cancelling pending or confirmed rentals that have not started', () => {
    assert.equal(canCustomerCancel({ status: 'pending', pickupDate: addDays(today, 2) }), true)
    assert.equal(canCustomerCancel({ status: 'confirmed', pickupDate: addDays(today, 2) }), true)
    assert.equal(canCustomerCancel({ status: 'confirmed', pickupDate: today }), true)
  })

  it('blocks cancelling started, completed or rejected rentals', () => {
    assert.equal(canCustomerCancel({ status: 'confirmed', pickupDate: addDays(today, -1) }), false)
    assert.equal(canCustomerCancel({ status: 'completed', pickupDate: addDays(today, -3) }), false)
    assert.equal(canCustomerCancel({ status: 'rejected', pickupDate: addDays(today, 2) }), false)
  })

  it('allows completing only confirmed rentals whose pickup date arrived', () => {
    assert.equal(canShopComplete({ status: 'confirmed', pickupDate: today }), true)
    assert.equal(canShopComplete({ status: 'confirmed', pickupDate: addDays(today, -2) }), true)
    assert.equal(canShopComplete({ status: 'confirmed', pickupDate: addDays(today, 1) }), false)
    assert.equal(canShopComplete({ status: 'pending', pickupDate: today }), false)
  })
})

describe('financial calculations', () => {
  it('computes subtotal, advance, remaining balance, commission and earnings', () => {
    const result = computeBookingFinancials({
      rentalSubtotal: 1000,
      additionalCharges: 100,
      discountAmount: 50,
      advancePercentage: 20,
      commissionPercentage: 10,
    })

    assert.deepEqual(result, {
      rentalSubtotal: 1000,
      additionalCharges: 100,
      discountAmount: 50,
      totalAmount: 1050,
      advancePercentage: 20,
      advanceAmount: 210,
      remainingBalance: 840,
      commissionPercentage: 10,
      commissionAmount: 105,
      shopEarnings: 945,
    })
  })

  it('handles 0%, 5%, 50% and 100% advances', () => {
    for (const { percentage, advance, remaining } of [
      { percentage: 0, advance: 0, remaining: 1000 },
      { percentage: 5, advance: 50, remaining: 950 },
      { percentage: 50, advance: 500, remaining: 500 },
      { percentage: 100, advance: 1000, remaining: 0 },
    ]) {
      const result = computeBookingFinancials({
        rentalSubtotal: 1000,
        advancePercentage: percentage,
      })
      assert.equal(result.advanceAmount, advance)
      assert.equal(result.remainingBalance, remaining)
    }
  })

  it('keeps commission independent of the advance', () => {
    const noAdvance = computeBookingFinancials({
      rentalSubtotal: 1000,
      advancePercentage: 0,
      commissionPercentage: 15,
    })
    const fullAdvance = computeBookingFinancials({
      rentalSubtotal: 1000,
      advancePercentage: 100,
      commissionPercentage: 15,
    })

    assert.equal(noAdvance.advanceAmount, 0)
    assert.equal(fullAdvance.advanceAmount, 1000)
    assert.equal(noAdvance.commissionAmount, 150)
    assert.equal(fullAdvance.commissionAmount, 150)
    assert.equal(noAdvance.shopEarnings, fullAdvance.shopEarnings)
  })

  it('rounds half-paisa amounts like the SQL round(x, 2)', () => {
    assert.equal(percentageOf(999.99, 25), 250)
    assert.equal(roundMoney(0.005), 0.01)
    assert.equal(roundMoney(1.004), 1)
    const result = computeBookingFinancials({
      rentalSubtotal: 1234.5,
      advancePercentage: 25,
      commissionPercentage: 10,
    })
    assert.equal(result.advanceAmount, 308.63)
    assert.equal(result.remainingBalance, 925.87)
    assert.equal(result.shopEarnings, 1111.05)
  })

  it('clamps percentages and rejects invalid input', () => {
    assert.equal(normalizePercentage(-10), 0)
    assert.equal(normalizePercentage(150), 100)
    assert.equal(parsePercentageInput('0'), 0)
    assert.equal(parsePercentageInput('12.5'), 12.5)
    assert.equal(parsePercentageInput('100'), 100)
    assert.equal(parsePercentageInput('-5'), null)
    assert.equal(parsePercentageInput('100.01'), null)
    assert.equal(parsePercentageInput('12.345'), null)
    assert.equal(parsePercentageInput('abc'), null)
  })
})

describe('financial summaries', () => {
  const payments = [
    { status: 'paid', amount: 300 },
    { status: 'pending', amount: 999 },
    { status: 'partially_refunded', amount: 100 },
  ]
  const payouts = [
    { status: 'paid', amount: 200 },
    { status: 'processing', amount: 50 },
    { status: 'cancelled', amount: 500 },
  ]
  const refunds = [
    { status: 'completed', amount: 40 },
    { status: 'requested', amount: 60 },
  ]

  it('derives shop totals from live rows only', () => {
    const summary = summarizeShopFinances(
      [
        booking({ status: 'pending', totalAmount: 300 }),
        booking({
          status: 'confirmed',
          totalAmount: 1000,
          advanceAmount: 200,
        }),
        booking({
          status: 'completed',
          totalAmount: 500,
          advanceAmount: 100,
          commissionAmount: 50,
          shopEarnings: 450,
        }),
        booking({ status: 'rejected', totalAmount: 999 }),
        booking({ status: 'cancelled', totalAmount: 777 }),
      ],
      payments,
      payouts,
      refunds,
    )

    assert.equal(summary.bookingCount, 5)
    assert.equal(summary.activeBookingValue, 1300)
    assert.equal(summary.confirmedBookingValue, 1500)
    assert.equal(summary.advanceRequired, 300)
    assert.equal(summary.commissionAccrued, 50)
    assert.equal(summary.estimatedNetEarnings, 450)
    assert.equal(summary.paymentsReceived, 400)
    assert.equal(summary.payoutsPaid, 200)
    assert.equal(summary.pendingPayouts, 50)
    assert.equal(summary.refundedAmount, 40)
  })

  it('derives platform totals and tolerates empty lists', () => {
    const summary = summarizePlatformFinances([], [], [], [])
    assert.equal(summary.bookingCount, 0)
    assert.equal(summary.totalBookingValue, 0)
    assert.equal(summary.commissionAccrued, 0)

    const live = summarizePlatformFinances(
      [
        booking({ status: 'pending', totalAmount: 300 }),
        booking({ status: 'confirmed', totalAmount: 1000, advanceAmount: 200 }),
        booking({
          status: 'completed',
          totalAmount: 500,
          advanceAmount: 100,
          commissionAmount: 50,
          shopEarnings: 450,
        }),
        booking({ status: 'cancelled', totalAmount: 777 }),
      ],
      payments,
      payouts,
      refunds,
    )
    assert.equal(live.totalBookingValue, 1800)
    assert.equal(live.confirmedBookingValue, 1500)
    assert.equal(live.advanceDue, 300)
    assert.equal(live.commissionAccrued, 50)
    assert.equal(live.paymentsRecorded, 400)
    assert.equal(live.refundsCompleted, 40)
  })
})

describe('review rating summary', () => {
  it('maps counts and averages from the database row', () => {
    const summary = toRatingSummary({
      review_count: 4,
      average_rating: '4.25',
      rating_5: 1,
      rating_4: 2,
      rating_3: 0,
      rating_2: 1,
      rating_1: 0,
    })

    assert.equal(summary.total, 4)
    assert.equal(summary.average, 4.25)
    assert.deepEqual(summary.counts, { 5: 1, 4: 2, 3: 0, 2: 1, 1: 0 })
  })

  it('returns a neutral summary when nothing is published', () => {
    assert.deepEqual(toRatingSummary(null), {
      average: null,
      total: 0,
      counts: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
    })

    const empty = toRatingSummary({
      review_count: 0,
      average_rating: null,
      rating_5: 0,
      rating_4: 0,
      rating_3: 0,
      rating_2: 0,
      rating_1: 0,
    })
    assert.equal(empty.average, null)
    assert.equal(empty.total, 0)
  })
})
