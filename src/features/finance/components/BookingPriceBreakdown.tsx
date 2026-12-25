import { formatMoney } from '@/features/bookings/lib/bookingMath'
import { cn } from '@/lib/utils'
import { formatPercentage } from '../lib/money'
import { PAYMENTS_NOT_ACTIVATED_NOTE } from '../lib/paymentLabels'
import type { BookingFinancialBreakdown } from '../types'

type BreakdownAudience = 'customer' | 'shop' | 'admin'

interface BookingPriceBreakdownProps {
  breakdown: BookingFinancialBreakdown
  audience?: BreakdownAudience
  className?: string
  showNotice?: boolean
}

function Row({
  label,
  value,
  hint,
  emphasis,
}: {
  label: string
  value: string
  hint?: string
  emphasis?: boolean
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1">
      <dt className={cn('text-xs', emphasis ? 'font-semibold text-foreground' : 'text-muted-foreground')}>
        {label}
        {hint && <span className="ml-1.5 text-[0.68rem] text-muted-foreground/80">{hint}</span>}
      </dt>
      <dd
        className={cn(
          'shrink-0 text-xs tabular-nums',
          emphasis ? 'text-sm font-bold text-foreground' : 'font-medium text-foreground',
        )}
      >
        {value}
      </dd>
    </div>
  )
}

export function BookingPriceBreakdown({
  breakdown,
  audience = 'customer',
  className,
  showNotice = true,
}: BookingPriceBreakdownProps) {
  const {
    rentalSubtotal,
    additionalCharges,
    discountAmount,
    totalAmount,
    advancePercentage,
    advanceAmount,
    remainingBalance,
    commissionPercentage,
    commissionAmount,
    shopEarnings,
  } = breakdown

  const advanceNote =
    advancePercentage === 0
      ? 'This shop does not require an advance. Settle the full amount directly with the shop.'
      : advancePercentage === 100
        ? 'This shop asks for the full booking amount as an advance before pickup.'
        : `This shop asks for ${formatPercentage(advancePercentage)} of the total as an advance. The balance is settled directly with the shop.`

  return (
    <div className={cn('rounded-xl border border-border bg-card p-4', className)}>
      <dl className="divide-y divide-border/60">
        <div>
          <Row label="Rental subtotal" value={formatMoney(rentalSubtotal)} />
          {additionalCharges > 0 && (
            <Row label="Additional charges" value={formatMoney(additionalCharges)} />
          )}
          {discountAmount > 0 && (
            <Row label="Discount" value={`- ${formatMoney(discountAmount)}`} />
          )}
          <Row label="Booking total" value={formatMoney(totalAmount)} emphasis />
        </div>

        <div className="pt-1">
          <Row
            label="Shop advance"
            hint={`(${formatPercentage(advancePercentage)})`}
            value={formatMoney(advanceAmount)}
            emphasis
          />
          <Row label="Remaining balance" value={formatMoney(remainingBalance)} />
        </div>

        {audience !== 'customer' && (
          <div className="pt-1">
            <Row
              label="Platform commission"
              hint={`(${formatPercentage(commissionPercentage)} of total)`}
              value={formatMoney(commissionAmount)}
            />
            <Row label="Shop net earnings" value={formatMoney(shopEarnings)} />
          </div>
        )}
      </dl>

      <p className="mt-3 border-t border-border/60 pt-3 text-[0.7rem] leading-relaxed text-muted-foreground">
        {advanceNote}
      </p>
      {showNotice && (
        <p className="mt-1 text-[0.7rem] leading-relaxed text-muted-foreground">
          {PAYMENTS_NOT_ACTIVATED_NOTE}
        </p>
      )}
    </div>
  )
}
