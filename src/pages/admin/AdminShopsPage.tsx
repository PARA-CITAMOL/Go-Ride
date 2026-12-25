import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Check, Search, ShieldBan, Store, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { EmptyStateCard } from '@/components/common/EmptyStateCard'
import { PageHeading } from '@/components/common/PageHeading'
import { InfoNote } from '@/components/common/InfoNote'
import { Reveal } from '@/components/common/Reveal'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/components/ui/toast'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { ShopStatusBadge } from '@/features/auth/components/ShopStatusBadge'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import { initialsFor } from '@/features/auth/lib/mappers'
import { fetchShopsForAdmin, reviewShop } from '@/features/auth/services/shopService'
import type { AdminShop, VerificationStatus } from '@/features/auth/types'
import { cn } from '@/lib/utils'

type StatusFilter = 'all' | VerificationStatus

const filterOptions: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'suspended', label: 'Suspended' },
]

const actionCopy: Record<
  VerificationStatus,
  { title: string; description: string; confirmLabel: string }
> = {
  approved: {
    title: 'Approve this shop?',
    description:
      'Approving unlocks the shop workspace and lists the shop publicly. Owners cannot change verification status themselves.',
    confirmLabel: 'Approve shop',
  },
  rejected: {
    title: 'Reject this application?',
    description:
      'The owner sees your reason on their application page and can update details and resubmit.',
    confirmLabel: 'Reject application',
  },
  suspended: {
    title: 'Suspend this shop?',
    description:
      'Suspending hides the public shop page and locks shop tools until a RideLocal admin restores access.',
    confirmLabel: 'Suspend shop',
  },
  pending: {
    title: 'Move this shop back to review?',
    description:
      'The shop returns to the pending queue and its public page stays hidden until it is approved again.',
    confirmLabel: 'Mark as pending',
  },
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function ShopsSkeleton() {
  return (
    <Card className="mt-3 divide-y divide-border">
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex items-center gap-4 p-5">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-3 w-64 max-w-full" />
            <Skeleton className="h-3 w-32" />
          </div>
          <Skeleton className="hidden h-8 w-24 rounded-full sm:block" />
        </div>
      ))}
    </Card>
  )
}

export default function AdminShopsPage() {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<StatusFilter>(() => {
    const value = searchParams.get('status')
    return value === 'pending' ||
      value === 'approved' ||
      value === 'rejected' ||
      value === 'suspended'
      ? value
      : 'all'
  })
  const [actionError, setActionError] = useState<string | null>(null)
  const [pendingAction, setPendingAction] = useState<{
    shop: AdminShop
    status: VerificationStatus
  } | null>(null)
  const [reason, setReason] = useState('')

  function changeFilter(value: StatusFilter) {
    setFilter(value)
    const params = new URLSearchParams(searchParams)
    if (value !== 'all') params.set('status', value)
    else params.delete('status')
    setSearchParams(params, { replace: true })
  }

  function clearFilters() {
    setSearch('')
    changeFilter('all')
  }

  const shopsQuery = useQuery({
    queryKey: ['admin-shops'],
    queryFn: fetchShopsForAdmin,
  })

  const reviewMutation = useMutation({
    mutationFn: ({
      shopId,
      status,
      rejectionReason,
    }: {
      shopId: string
      status: VerificationStatus
      rejectionReason?: string
    }) => reviewShop(shopId, status, rejectionReason),
    onMutate: () => {
      setActionError(null)
    },
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({ queryKey: ['admin-shops'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-shop', variables.shopId] })
      await queryClient.invalidateQueries({ queryKey: ['admin-overview'] })
      toast(
        variables.status === 'approved'
          ? 'Shop approved'
          : variables.status === 'rejected'
            ? 'Application rejected'
            : 'Shop suspended',
        { tone: 'success' },
      )
    },
    onError: (error) => {
      const message = getAuthErrorMessage(error)
      setActionError(message)
      toast('Could not update shop status', { tone: 'error', description: message })
    },
  })

  const shops = useMemo(() => shopsQuery.data ?? [], [shopsQuery.data])

  const counts = useMemo(() => {
    const next: Record<StatusFilter, number> = {
      all: shops.length,
      pending: 0,
      approved: 0,
      rejected: 0,
      suspended: 0,
    }
    for (const shop of shops) {
      next[shop.verificationStatus] += 1
    }
    return next
  }, [shops])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return shops.filter((shop) => {
      if (filter !== 'all' && shop.verificationStatus !== filter) return false
      if (!term) return true
      return [shop.name, shop.ownerName, shop.ownerEmail]
        .filter((value): value is string => Boolean(value))
        .some((value) => value.toLowerCase().includes(term))
    })
  }, [shops, filter, search])

  const hasFilters = search.trim().length > 0 || filter !== 'all'

  function requestAction(shop: AdminShop, status: VerificationStatus) {
    setReason('')
    setPendingAction({ shop, status })
  }

  async function confirmAction() {
    if (!pendingAction) return
    if (pendingAction.status === 'rejected' && !reason.trim()) return

    try {
      await reviewMutation.mutateAsync({
        shopId: pendingAction.shop.id,
        status: pendingAction.status,
        rejectionReason: pendingAction.status === 'rejected' ? reason.trim() : undefined,
      })
      setPendingAction(null)
      setReason('')
    } catch {
      setPendingAction(null)
    }
  }

  const isBusyOn = (shop: AdminShop, status: VerificationStatus) =>
    reviewMutation.isPending &&
    reviewMutation.variables?.shopId === shop.id &&
    reviewMutation.variables?.status === status

  return (
    <div>
      <Reveal>
        <PageHeading
          size="compact"
          eyebrow="Shops"
          title="Shop verification queue"
          description="Review rental partners, approve trusted shops and keep the public directory accurate."
        />
      </Reveal>

      {actionError && (
        <FormAlert tone="error" className="mt-6">
          {actionError}
        </FormAlert>
      )}

      <div className="mt-6">
        <div className="relative max-w-md">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by shop name or owner email"
            aria-label="Search shops by name or owner email"
            className="pl-10"
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filter by status">
          {filterOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={filter === option.value}
              onClick={() => changeFilter(option.value)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                filter === option.value
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-muted-foreground hover:border-primary/25 hover:text-foreground',
              )}
            >
              {option.label}
              <span
                className={cn(
                  'rounded-full px-1.5 text-[0.62rem]',
                  filter === option.value
                    ? 'bg-primary-foreground/15 text-primary-foreground'
                    : 'bg-muted text-muted-foreground',
                )}
              >
                {counts[option.value]}
              </span>
            </button>
          ))}
        </div>
      </div>

      {shopsQuery.isLoading && (
        <div className="mt-6">
          <ShopsSkeleton />
        </div>
      )}

      {shopsQuery.isError && (
        <div className="mt-6">
          <FormAlert tone="error" title="Could not load shops">
            {getAuthErrorMessage(shopsQuery.error)}
          </FormAlert>
          <Button variant="outline" className="mt-4" onClick={() => void shopsQuery.refetch()}>
            Try again
          </Button>
        </div>
      )}

      {!shopsQuery.isLoading && !shopsQuery.isError && shops.length === 0 && (
        <div className="mt-6">
          <EmptyStateCard
            icon={Store}
            title="No shops to review yet"
            description="New rental partner applications will appear here with their business details and verification status."
          />
        </div>
      )}

      {shops.length > 0 && filtered.length === 0 && (
        <div className="mt-6">
          <EmptyStateCard
            icon={Search}
            title="No shops match these filters"
            description="Try a different shop name, owner email or status filter."
          >
            <Button variant="outline" onClick={clearFilters}>
              Clear filters
            </Button>
          </EmptyStateCard>
        </div>
      )}

      {filtered.length > 0 && (
        <>
          <p className="mt-6 text-xs text-muted-foreground">
            Showing {filtered.length} of {shops.length}{' '}
            {shops.length === 1 ? 'shop' : 'shops'}
            {hasFilters ? ' matching your filters' : ''}
          </p>

          <Card className="mt-3 divide-y divide-border">
            {filtered.map((shop, index) => (
              <Reveal delay={Math.min(index * 45, 360)} key={shop.id}>
                <div className="flex flex-col gap-4 p-5 transition-colors hover:bg-sand/30 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex min-w-0 items-start gap-3.5">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sand text-xs font-semibold text-primary">
                      {initialsFor(shop.name, shop.ownerEmail ?? '')}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/admin/shops/${shop.id}`}
                          className="text-sm font-semibold hover:text-accent hover:underline"
                        >
                          {shop.name}
                        </Link>
                        <ShopStatusBadge status={shop.verificationStatus} />
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {[shop.city, shop.region, shop.address].filter(Boolean).join(' · ') ||
                          'No address yet'}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {shop.ownerName || 'Unknown owner'}
                        {shop.ownerEmail ? ` · ${shop.ownerEmail}` : ''}
                      </p>
                      <p className="mt-1 text-[0.68rem] text-muted-foreground">
                        Applied {formatDate(shop.createdAt)}
                        {shop.phone ? ` · ${shop.phone}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {shop.verificationStatus !== 'approved' && (
                      <Button
                        size="sm"
                        onClick={() => requestAction(shop, 'approved')}
                        disabled={reviewMutation.isPending}
                        loading={isBusyOn(shop, 'approved')}
                      >
                        <Check className="size-4" aria-hidden="true" />
                        {shop.verificationStatus === 'suspended' ? 'Reactivate' : 'Approve'}
                      </Button>
                    )}
                    {shop.verificationStatus === 'approved' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => requestAction(shop, 'suspended')}
                        disabled={reviewMutation.isPending}
                      >
                        <ShieldBan className="size-4" aria-hidden="true" />
                        Suspend
                      </Button>
                    ) : shop.verificationStatus !== 'rejected' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => requestAction(shop, 'rejected')}
                        disabled={reviewMutation.isPending}
                      >
                        <X className="size-4" aria-hidden="true" />
                        Reject
                      </Button>
                    ) : null}
                    <Link
                      to={`/admin/shops/${shop.id}`}
                      className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Details
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </Reveal>
            ))}
          </Card>
        </>
      )}

      <Reveal delay={120}>
        <InfoNote className="mt-6">
          Approving a shop unlocks the shop workspace for its owner. Owners cannot change their
          own verification status.
        </InfoNote>
      </Reveal>

      <ConfirmDialog
        open={pendingAction !== null}
        title={pendingAction ? actionCopy[pendingAction.status].title : ''}
        description={pendingAction ? actionCopy[pendingAction.status].description : undefined}
        confirmLabel={pendingAction ? actionCopy[pendingAction.status].confirmLabel : 'Confirm'}
        tone={
          pendingAction?.status === 'rejected' || pendingAction?.status === 'suspended'
            ? 'danger'
            : 'default'
        }
        loading={reviewMutation.isPending}
        confirmDisabled={pendingAction?.status === 'rejected' && !reason.trim()}
        onConfirm={() => void confirmAction()}
        onCancel={() => {
          if (!reviewMutation.isPending) {
            setPendingAction(null)
            setReason('')
          }
        }}
      >
        {pendingAction?.status === 'rejected' && (
          <div>
            <label
              htmlFor="rejection-reason"
              className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
            >
              Reason for rejection
            </label>
            <textarea
              id="rejection-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={1000}
              rows={4}
              placeholder="Explain what the owner needs to fix before resubmitting."
              className="mt-2 w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-sm text-foreground transition-colors placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25"
            />
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <p className="text-[0.68rem] text-muted-foreground">
                Required — shared with the shop owner.
              </p>
              <span className="text-[0.68rem] text-muted-foreground">{reason.length}/1000</span>
            </div>
          </div>
        )}
      </ConfirmDialog>
    </div>
  )
}
