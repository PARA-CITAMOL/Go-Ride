import { useQuery } from '@tanstack/react-query'
import {
  Banknote,
  CircleDollarSign,
  Percent,
  ReceiptText,
  ShieldCheck,
  Wallet,
} from 'lucide-react'
import { useState } from 'react'
import { EmptyStateCard } from '@/components/common/EmptyStateCard'
import { PageHeading } from '@/components/common/PageHeading'
import { InfoNote } from '@/components/common/InfoNote'
import { StatTile } from '@/components/common/StatTile'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/components/ui/toast'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { fetchShopBookings } from '@/features/bookings/services/bookingService'
import { formatBookingDate, formatMoney } from '@/features/bookings/lib/bookingMath'
import { BookingPriceBreakdown } from '@/features/finance/components/BookingPriceBreakdown'
import { PaymentStatusBadge } from '@/features/finance/components/PaymentStatusBadge'
import { computeBookingFinancials, formatPercentage, parsePercentageInput } from '@/features/finance/lib/money'
import {
  PAYMENTS_NOT_ACTIVATED_NOTE,
  payoutStatusLabels,
  paymentProviderLabels,
  refundStatusLabels,
} from '@/features/finance/lib/paymentLabels'
import { summarizeShopFinances } from '@/features/finance/lib/summary'
import {
  fetchPayoutItems,
  fetchShopPayments,
  fetchShopPayouts,
  fetchShopRefunds,
  setShopAdvancePercentage,
} from '@/features/finance/services/financeService'

export default function ShopFinancePage() {
  const { shops, refresh } = useAuth()
  const { toast } = useToast()

  const approvedAccess = shops.find(
    (access) => access.shop.verificationStatus === 'approved',
  )
  const shop = (approvedAccess ?? shops[0])?.shop ?? null
  const shopId = shop?.id ?? ''

  const bookingsQuery = useQuery({
    queryKey: ['shop-bookings', shopId],
    queryFn: () => fetchShopBookings(shopId),
    enabled: Boolean(shopId),
  })
  const paymentsQuery = useQuery({
    queryKey: ['shop-payments', shopId],
    queryFn: () => fetchShopPayments(shopId),
    enabled: Boolean(shopId),
  })
  const refundsQuery = useQuery({
    queryKey: ['shop-refunds', shopId],
    queryFn: () => fetchShopRefunds(shopId),
    enabled: Boolean(shopId),
  })
  const payoutsQuery = useQuery({
    queryKey: ['shop-payouts', shopId],
    queryFn: () => fetchShopPayouts(shopId),
    enabled: Boolean(shopId),
  })
  const payoutIds = (payoutsQuery.data ?? []).map((payout) => payout.id)
  const payoutItemsQuery = useQuery({
    queryKey: ['shop-payout-items', shopId, payoutIds.join(',')],
    queryFn: () => fetchPayoutItems(payoutIds),
    enabled: payoutIds.length > 0,
  })

  const [draftEdit, setDraftEdit] = useState<{ base: number; value: string } | null>(null)
  const [sampleTotal, setSampleTotal] = useState('2000')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)

  if (!shop) {
    return (
      <EmptyStateCard
        icon={Wallet}
        title="No shop linked to this account"
        description="Payments and earnings appear once your rental shop is approved."
      />
    )
  }

  const draft =
    draftEdit && draftEdit.base === shop.advancePercentage
      ? draftEdit.value
      : String(shop.advancePercentage)

  function updateDraft(value: string) {
    setDraftEdit({ base: shop.advancePercentage, value })
  }

  const parsedDraft = parsePercentageInput(draft)
  const draftIsValid = parsedDraft !== null
  const dirty = parsedDraft !== null && parsedDraft !== shop.advancePercentage
  const sampleParsed = Number(sampleTotal)
  const sampleValid = Number.isFinite(sampleParsed) && sampleParsed > 0
  const preview = computeBookingFinancials({
    rentalSubtotal: sampleValid ? sampleParsed : 0,
    advancePercentage: draftIsValid ? parsedDraft : 0,
  })

  const bookings = bookingsQuery.data ?? []
  const payments = paymentsQuery.data ?? []
  const refunds = refundsQuery.data ?? []
  const payouts = payoutsQuery.data ?? []
  const summary = summarizeShopFinances(bookings, payments, payouts, refunds)
  const loading =
    bookingsQuery.isLoading ||
    paymentsQuery.isLoading ||
    refundsQuery.isLoading ||
    payoutsQuery.isLoading
  const loadError =
    bookingsQuery.error ?? paymentsQuery.error ?? refundsQuery.error ?? payoutsQuery.error

  async function handleSave() {
    if (parsedDraft === null || !shop) return
    setSaving(true)
    setSaveError(null)
    try {
      await setShopAdvancePercentage(shop.id, parsedDraft)
      await refresh()
      toast('Advance policy saved', {
        tone: 'success',
        description: `New requests will use a ${formatPercentage(parsedDraft)} advance. Existing bookings keep their snapshot.`,
      })
    } catch (error) {
      setSaveError(getAuthErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <PageHeading
        size="compact"
        eyebrow="Payments & earnings"
        title="Advance policy and shop earnings"
        description="You decide whether customers pay an advance. Earnings below come only from real bookings — RideLocal does not collect payments online."
      />

      <div className="mt-6">
        <FormAlert tone="info" title="Payments are arranged with the shop">
          {PAYMENTS_NOT_ACTIVATED_NOTE}
        </FormAlert>
      </div>

      {loadError && (
        <div className="mt-4">
          <FormAlert tone="error" title="Could not load your financial data">
            {getAuthErrorMessage(loadError)}
          </FormAlert>
        </div>
      )}

      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <StatTile
          label="Active booking value"
          hint="Pending and confirmed requests"
          icon={ReceiptText}
          tone="primary"
          value={formatMoney(summary.activeBookingValue)}
        />
        <StatTile
          label="Advance due"
          hint="From confirmed bookings, settled with customers"
          icon={Banknote}
          tone="amber"
          value={formatMoney(summary.advanceRequired)}
        />
        <StatTile
          label="Net earnings"
          hint={`Completed rides · after ${formatMoney(summary.commissionAccrued)} commission`}
          icon={CircleDollarSign}
          tone="emerald"
          value={formatMoney(summary.estimatedNetEarnings)}
        />
        <StatTile
          label="Payments recorded"
          hint="Verified payment rows on this shop"
          icon={ShieldCheck}
          tone="sky"
          value={formatMoney(summary.paymentsReceived)}
        />
        <StatTile
          label="Paid out"
          hint="Payouts marked paid"
          icon={Wallet}
          tone="violet"
          value={formatMoney(summary.payoutsPaid)}
        />
        <StatTile
          label="Refunds completed"
          hint="Approved refund records"
          icon={ReceiptText}
          tone="rose"
          value={formatMoney(summary.refundedAmount)}
        />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.15fr_1fr]">
        <Card className="p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sand text-primary">
              <Percent className="size-5" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold">Advance payment policy</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Choose 0–100% with up to two decimals, such as 12.5. This applies to new booking
                requests only — existing bookings keep the terms they were created with.
              </p>
            </div>
          </div>

          {saveError && (
            <FormAlert tone="error" className="mt-4">
              {saveError}
            </FormAlert>
          )}

          <div className="mt-5">
            <Label htmlFor="advance-percentage">Advance percentage</Label>
            <div className="mt-2 flex items-center gap-3">
              <div className="relative w-32">
                <Input
                  id="advance-percentage"
                  inputMode="decimal"
                  value={draft}
                  onChange={(event) => updateDraft(event.target.value)}
                  aria-invalid={!draftIsValid}
                  className="pr-8"
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                  %
                </span>
              </div>
              <span className="text-xs text-muted-foreground">
                {draftIsValid
                  ? `Currently charging ${formatPercentage(shop.advancePercentage)}`
                  : 'Enter a number between 0 and 100'}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={0.5}
              value={draftIsValid ? parsedDraft : 0}
              onChange={(event) => updateDraft(event.target.value)}
              aria-label="Advance percentage slider"
              className="mt-4 w-full accent-primary"
            />
            <div className="mt-1 flex justify-between text-[0.68rem] text-muted-foreground">
              <span>0% — no advance</span>
              <span>100% — full amount</span>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button onClick={() => void handleSave()} loading={saving} disabled={!dirty || !draftIsValid}>
              Save policy
            </Button>
            <Button
              variant="ghost"
              onClick={() => setDraftEdit(null)}
              disabled={!dirty || saving}
            >
              Reset
            </Button>
            {dirty && draftIsValid && (
              <span className="text-xs font-medium text-amber-700">
                Unsaved change: {formatPercentage(shop.advancePercentage)} →{' '}
                {formatPercentage(parsedDraft)}
              </span>
            )}
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="text-base font-semibold">Pricing preview</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            See what a customer would be asked to pay. Change the sample booking total to try
            different amounts.
          </p>
          <div className="mt-4">
            <Label htmlFor="sample-total">Sample booking total (৳)</Label>
            <Input
              id="sample-total"
              inputMode="decimal"
              value={sampleTotal}
              onChange={(event) => setSampleTotal(event.target.value)}
              aria-invalid={!sampleValid}
              className="mt-2 w-40"
            />
          </div>
          <BookingPriceBreakdown
            breakdown={preview}
            audience="shop"
            className="mt-4 bg-sand/30"
            showNotice={false}
          />
          <p className="mt-3 text-[0.7rem] leading-relaxed text-muted-foreground">
            Preview uses the unsaved percentage above. The customer never sees platform
            commission — only the shop advance and remaining balance.
          </p>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Payment records</h2>
            <span className="text-xs text-muted-foreground">{payments.length} total</span>
          </div>
          {loading ? (
            <Skeleton className="mt-4 h-24 w-full rounded-xl" />
          ) : payments.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-border bg-sand/30 px-4 py-6 text-center">
              <p className="text-sm font-medium text-foreground">No payments recorded</p>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                Payment records appear here once a payment is recorded. RideLocal does not
                collect payments online yet.
              </p>
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {payments.map((payment) => (
                <li
                  key={payment.id}
                  className="rounded-xl border border-border px-3.5 py-3 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold">{formatMoney(payment.amount)}</span>
                    <PaymentStatusBadge status={payment.status} />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {paymentProviderLabels[payment.provider]} · {payment.method} ·{' '}
                    {formatBookingDate(payment.createdAt.slice(0, 10))}
                  </p>
                  <p className="mt-0.5 text-[0.68rem] text-muted-foreground">
                    Ref {payment.transactionReference}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Payouts</h2>
            <span className="text-xs text-muted-foreground">{payouts.length} total</span>
          </div>
          {loading ? (
            <Skeleton className="mt-4 h-24 w-full rounded-xl" />
          ) : payouts.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-border bg-sand/30 px-4 py-6 text-center">
              <p className="text-sm font-medium text-foreground">No payouts yet</p>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                Payouts are tracked here once RideLocal processes them. No automatic or simulated
                transfers are shown.
              </p>
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {payouts.map((payout) => {
                const items = (payoutItemsQuery.data ?? []).filter(
                  (item) => item.payoutId === payout.id,
                )
                return (
                  <li key={payout.id} className="rounded-xl border border-border px-3.5 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{formatMoney(payout.amount)}</span>
                      <span className="rounded-full border border-border px-2.5 py-0.5 text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                        {payoutStatusLabels[payout.status]}
                      </span>
                    </div>
                    {payout.reference && (
                      <p className="mt-1 text-[0.68rem] text-muted-foreground">
                        Reference {payout.reference}
                      </p>
                    )}
                    {items.length > 0 && (
                      <ul className="mt-2 space-y-1 border-t border-border/60 pt-2 text-[0.7rem] text-muted-foreground">
                        {items.map((item) => (
                          <li key={`${item.payoutId}-${item.bookingId}`} className="flex justify-between gap-2">
                            <span>{item.bookingReference ?? 'Booking'}</span>
                            <span>{formatMoney(item.amount)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mt-4 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold">Refunds</h2>
          <span className="text-xs text-muted-foreground">{refunds.length} total</span>
        </div>
        {loading ? (
          <Skeleton className="mt-4 h-20 w-full rounded-xl" />
        ) : refunds.length === 0 ? (
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
            No refunds recorded yet.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {refunds.map((refund) => (
              <li key={refund.id} className="rounded-xl border border-border px-3.5 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{formatMoney(refund.amount)}</span>
                  <span className="rounded-full border border-border px-2.5 py-0.5 text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    {refundStatusLabels[refund.status]}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{refund.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <InfoNote className="mt-6">
        Figures above come from your bookings, payments, refunds and payouts. Booking totals and
        advance amounts are fixed when each request is created, so changing your policy never
        rewrites past bookings.
      </InfoNote>
    </div>
  )
}
