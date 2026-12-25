import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Banknote,
  CircleDollarSign,
  Landmark,
  Percent,
  ReceiptText,
  Wallet,
} from 'lucide-react'
import { useState } from 'react'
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
import { fetchShopsForAdmin } from '@/features/auth/services/shopService'
import type { AdminShop } from '@/features/auth/types'
import { formatBookingDateTime, formatMoney } from '@/features/bookings/lib/bookingMath'
import { fetchBookingsForAdmin } from '@/features/bookings/services/bookingService'
import { PaymentStatusBadge } from '@/features/finance/components/PaymentStatusBadge'
import { formatPercentage, parsePercentageInput } from '@/features/finance/lib/money'
import {
  PAYMENTS_NOT_ACTIVATED_NOTE,
  payoutStatusLabels,
  paymentProviderLabels,
  refundStatusLabels,
} from '@/features/finance/lib/paymentLabels'
import { summarizePlatformFinances } from '@/features/finance/lib/summary'
import {
  fetchAllPayments,
  fetchAllPayouts,
  fetchAllRefunds,
  fetchPlatformSettings,
  setPlatformDefaultCommission,
  setShopCommission,
} from '@/features/finance/services/financeService'

function CommissionOverrideRow({
  shop,
  defaultPercentage,
  onSaved,
}: {
  shop: AdminShop
  defaultPercentage: number
  onSaved: () => void
}) {
  const { toast } = useToast()
  const [edit, setEdit] = useState<{ base: number | null; value: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const draft =
    edit && edit.base === shop.commissionPercentage
      ? edit.value
      : shop.commissionPercentage === null
        ? ''
        : String(shop.commissionPercentage)

  function setDraft(value: string) {
    setEdit({ base: shop.commissionPercentage, value })
  }

  const parsed = draft.trim() === '' ? null : parsePercentageInput(draft)
  const invalid = draft.trim() !== '' && parsed === null
  const effective = shop.commissionPercentage ?? defaultPercentage

  async function save() {
    if (invalid) return
    setSaving(true)
    setError(null)
    try {
      await setShopCommission(shop.id, parsed)
      onSaved()
      toast('Shop commission updated', {
        tone: 'success',
        description:
          parsed === null
            ? `${shop.name} now uses the platform default (${formatPercentage(defaultPercentage)}).`
            : `${shop.name} now uses ${formatPercentage(parsed)} commission.`,
      })
    } catch (saveError) {
      setError(getAuthErrorMessage(saveError))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="rounded-xl border border-border p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold">{shop.name}</p>
          <p className="mt-0.5 text-[0.68rem] text-muted-foreground">
            Effective {formatPercentage(effective)}
            {shop.commissionPercentage === null ? ' · platform default' : ' · shop override'}
            {` · advance ${formatPercentage(shop.advancePercentage)}`}
          </p>
        </div>
        <span className="rounded-full border border-border px-2.5 py-0.5 text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          {shop.verificationStatus}
        </span>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs font-medium text-red-600">
          {error}
        </p>
      )}
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <div className="relative w-28">
          <Input
            inputMode="decimal"
            value={draft}
            placeholder={String(defaultPercentage)}
            onChange={(event) => setDraft(event.target.value)}
            aria-invalid={invalid}
            aria-label={`Commission override for ${shop.name}`}
            className="pr-8"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
            %
          </span>
        </div>
        <Button
          size="sm"
          onClick={() => void save()}
          loading={saving}
          disabled={invalid || parsed === shop.commissionPercentage}
        >
          Save
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={saving || shop.commissionPercentage === null}
          onClick={() => {
            setDraft('')
            void setShopCommission(shop.id, null)
              .then(() => {
                onSaved()
                toast('Override cleared', {
                  tone: 'success',
                  description: `${shop.name} now uses the platform default commission.`,
                })
              })
              .catch((clearError: unknown) => setError(getAuthErrorMessage(clearError)))
          }}
        >
          Use default
        </Button>
      </div>
    </div>
  )
}

export default function AdminFinancePage() {
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const settingsQuery = useQuery({
    queryKey: ['platform-settings'],
    queryFn: fetchPlatformSettings,
  })
  const shopsQuery = useQuery({ queryKey: ['admin-shops'], queryFn: fetchShopsForAdmin })
  const bookingsQuery = useQuery({
    queryKey: ['admin-bookings'],
    queryFn: fetchBookingsForAdmin,
  })
  const paymentsQuery = useQuery({
    queryKey: ['admin-payments'],
    queryFn: fetchAllPayments,
  })
  const refundsQuery = useQuery({
    queryKey: ['admin-refunds'],
    queryFn: fetchAllRefunds,
  })
  const payoutsQuery = useQuery({
    queryKey: ['admin-payouts'],
    queryFn: fetchAllPayouts,
  })

  const settings = settingsQuery.data ?? null
  const [defaultEdit, setDefaultEdit] = useState<{
    base: number | null
    value: string
  } | null>(null)
  const [savingDefault, setSavingDefault] = useState(false)
  const [defaultError, setDefaultError] = useState<string | null>(null)

  const baseDefault = settings?.defaultCommissionPercentage ?? null
  const defaultDraft =
    defaultEdit && defaultEdit.base === baseDefault
      ? defaultEdit.value
      : baseDefault === null
        ? ''
        : String(baseDefault)

  function setDefaultDraft(value: string) {
    setDefaultEdit({ base: baseDefault, value })
  }

  const parsedDefault = parsePercentageInput(defaultDraft)
  const defaultDirty =
    parsedDefault !== null && parsedDefault !== settings?.defaultCommissionPercentage
  const defaultInvalid = defaultDraft.trim() !== '' && parsedDefault === null

  const bookings = bookingsQuery.data ?? []
  const payments = paymentsQuery.data ?? []
  const refunds = refundsQuery.data ?? []
  const payouts = payoutsQuery.data ?? []
  const shops = shopsQuery.data ?? []
  const summary = summarizePlatformFinances(bookings, payments, payouts, refunds)

  const loadError =
    settingsQuery.error ??
    shopsQuery.error ??
    bookingsQuery.error ??
    paymentsQuery.error ??
    refundsQuery.error ??
    payoutsQuery.error

  async function saveDefault() {
    if (parsedDefault === null) return
    setSavingDefault(true)
    setDefaultError(null)
    try {
      await setPlatformDefaultCommission(parsedDefault)
      await queryClient.invalidateQueries({ queryKey: ['platform-settings'] })
      toast('Platform commission saved', {
        tone: 'success',
        description: `New bookings without a shop override will use ${formatPercentage(parsedDefault)}.`,
      })
    } catch (error) {
      setDefaultError(getAuthErrorMessage(error))
    } finally {
      setSavingDefault(false)
    }
  }

  function refreshShops() {
    void queryClient.invalidateQueries({ queryKey: ['admin-shops'] })
  }

  return (
    <div>
      <PageHeading
        size="compact"
        eyebrow="Finance"
        title="Platform financial oversight"
        description="Commission policy and every real financial record on RideLocal. No live collection or bank transfers happen here."
      />

      <div className="mt-6">
        <FormAlert tone="info" title="No live payment collection">
          {PAYMENTS_NOT_ACTIVATED_NOTE}
        </FormAlert>
      </div>

      {loadError && (
        <div className="mt-4">
          <FormAlert tone="error" title="Could not load financial data">
            {getAuthErrorMessage(loadError)}
          </FormAlert>
        </div>
      )}

      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <StatTile
          label="Booking value"
          hint="Live and completed bookings"
          icon={ReceiptText}
          tone="primary"
          value={formatMoney(summary.totalBookingValue)}
        />
        <StatTile
          label="Confirmed value"
          hint="Confirmed + completed"
          icon={Banknote}
          tone="emerald"
          value={formatMoney(summary.confirmedBookingValue)}
        />
        <StatTile
          label="Advance due"
          hint="From confirmed bookings"
          icon={Wallet}
          tone="amber"
          value={formatMoney(summary.advanceDue)}
        />
        <StatTile
          label="Commission accrued"
          hint="On completed rides"
          icon={CircleDollarSign}
          tone="violet"
          value={formatMoney(summary.commissionAccrued)}
        />
        <StatTile
          label="Shop earnings"
          hint="Net of commission, completed"
          icon={Landmark}
          tone="teal"
          value={formatMoney(summary.shopEarningsAccrued)}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <Card className="p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sand text-primary">
              <Percent className="size-5" strokeWidth={1.8} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-semibold">Platform commission</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Applied to the booking total when a request is created, then snapshotted. Changing
                this never rewrites existing bookings.
              </p>
            </div>
          </div>

          {defaultError && (
            <FormAlert tone="error" className="mt-4">
              {defaultError}
            </FormAlert>
          )}

          <div className="mt-5">
            <Label htmlFor="default-commission">Default commission percentage</Label>
            <div className="mt-2 flex items-center gap-3">
              <div className="relative w-32">
                <Input
                  id="default-commission"
                  inputMode="decimal"
                  value={defaultDraft}
                  onChange={(event) => setDefaultDraft(event.target.value)}
                  aria-invalid={defaultInvalid}
                  className="pr-8"
                  disabled={settingsQuery.isLoading}
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                  %
                </span>
              </div>
              <Button
                onClick={() => void saveDefault()}
                loading={savingDefault}
                disabled={!defaultDirty || defaultInvalid}
              >
                Save
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">
              Basis: {settings?.commissionBasis === 'booking_total' ? 'booking total' : '—'}.
              Shops without an override use this default.
            </p>
          </div>

          <div className="mt-5 rounded-xl border border-border bg-sand/30 px-4 py-3 text-xs leading-relaxed text-muted-foreground">
            Example: on a ৳2,000 booking with 10% commission, the shop earns ৳1,800 and RideLocal
            accrues ৳200. Commission is never deducted from a customer advance.
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Shop overrides</h2>
            <span className="text-xs text-muted-foreground">{shops.length} shops</span>
          </div>
          {shopsQuery.isLoading ? (
            <Skeleton className="mt-4 h-32 w-full rounded-xl" />
          ) : shops.length === 0 ? (
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              No shops exist yet.
            </p>
          ) : (
            <div className="mt-4 max-h-[26rem] space-y-3 overflow-y-auto pr-1">
              {shops.map((shop) => (
                <CommissionOverrideRow
                  key={shop.id}
                  shop={shop}
                  defaultPercentage={settings?.defaultCommissionPercentage ?? 0}
                  onSaved={refreshShops}
                />
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Payments</h2>
            <span className="text-xs text-muted-foreground">
              {formatMoney(summary.paymentsRecorded)}
            </span>
          </div>
          {paymentsQuery.isLoading ? (
            <Skeleton className="mt-4 h-24 w-full rounded-xl" />
          ) : payments.length === 0 ? (
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              No payment records. They appear only from verified provider transactions — never
              placeholders.
            </p>
          ) : (
            <ul className="mt-4 max-h-72 space-y-2.5 overflow-y-auto pr-1">
              {payments.map((payment) => (
                <li key={payment.id} className="rounded-xl border border-border px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{formatMoney(payment.amount)}</span>
                    <PaymentStatusBadge status={payment.status} />
                  </div>
                  <p className="mt-1 text-[0.68rem] text-muted-foreground">
                    {paymentProviderLabels[payment.provider]} · {payment.method} ·{' '}
                    {formatBookingDateTime(payment.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Refunds</h2>
            <span className="text-xs text-muted-foreground">
              {formatMoney(summary.refundsCompleted)} completed
            </span>
          </div>
          {refundsQuery.isLoading ? (
            <Skeleton className="mt-4 h-24 w-full rounded-xl" />
          ) : refunds.length === 0 ? (
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              No refund records. Refunds are never created automatically.
            </p>
          ) : (
            <ul className="mt-4 max-h-72 space-y-2.5 overflow-y-auto pr-1">
              {refunds.map((refund) => (
                <li key={refund.id} className="rounded-xl border border-border px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{formatMoney(refund.amount)}</span>
                    <span className="rounded-full border border-border px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                      {refundStatusLabels[refund.status]}
                    </span>
                  </div>
                  <p className="mt-1 text-[0.68rem] text-muted-foreground">{refund.reason}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Payouts</h2>
            <span className="text-xs text-muted-foreground">
              {formatMoney(summary.payoutsPending)} pending · {formatMoney(summary.payoutsPaid)}{' '}
              paid
            </span>
          </div>
          {payoutsQuery.isLoading ? (
            <Skeleton className="mt-4 h-24 w-full rounded-xl" />
          ) : payouts.length === 0 ? (
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              No payouts recorded yet.
            </p>
          ) : (
            <ul className="mt-4 max-h-72 space-y-2.5 overflow-y-auto pr-1">
              {payouts.map((payout) => (
                <li key={payout.id} className="rounded-xl border border-border px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold">{formatMoney(payout.amount)}</span>
                    <span className="rounded-full border border-border px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                      {payoutStatusLabels[payout.status]}
                    </span>
                  </div>
                  {payout.reference && (
                    <p className="mt-1 text-[0.68rem] text-muted-foreground">
                      Ref {payout.reference}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <InfoNote className="mt-6">
        Every figure is calculated from stored booking snapshots and payment, refund and payout
        records. Payment status is separate from booking status — a recorded payment never
        confirms a booking. Payments, refunds and payouts are read-only in the admin panel.
      </InfoNote>
    </div>
  )
}
