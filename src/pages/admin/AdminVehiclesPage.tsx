import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Eye,
  EyeOff,
  ExternalLink,
  Search,
  Store,
  X,
  Check,
  Motorbike,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { EmptyStateCard } from '@/components/common/EmptyStateCard'
import { PageHeading } from '@/components/common/PageHeading'
import { InfoNote } from '@/components/common/InfoNote'
import { Reveal } from '@/components/common/Reveal'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Dialog } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/components/ui/toast'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { ShopStatusBadge } from '@/features/auth/components/ShopStatusBadge'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import { VehiclePhoto } from '@/features/vehicles/components/VehiclePhoto'
import { VehicleStatusBadge } from '@/features/vehicles/components/VehicleStatusBadge'
import {
  formatPrice,
  formatVehicleCategory,
  formatVehicleDate,
  shopVerificationLabel,
  vehicleCategoryOptions,
  vehicleStatusConfig,
  vehicleTransmissionLabels,
} from '@/features/vehicles/lib/vehicleLabels'
import {
  fetchVehiclesForAdmin,
  reviewVehicleListing,
} from '@/features/vehicles/services/vehicleService'
import type {
  VehicleCategory,
  VehicleStatus,
  VehicleWithShop,
} from '@/features/vehicles/types'
import { cn } from '@/lib/utils'

type StatusFilter = 'all' | VehicleStatus
type ModerationAction = 'publish' | 'reject' | 'unpublish'

const statusFilterOptions: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'All' },
  ...(Object.keys(vehicleStatusConfig) as VehicleStatus[]).map((value) => ({
    value,
    label: vehicleStatusConfig[value].label,
  })),
]

const moderationCopy: Record<
  ModerationAction,
  { title: string; description: string; confirmLabel: string }
> = {
  publish: {
    title: 'Publish this listing?',
    description:
      'The listing becomes visible in the public catalog right away. Only listings from approved shops can be published.',
    confirmLabel: 'Publish listing',
  },
  reject: {
    title: 'Reject this listing?',
    description:
      'The shop owner sees your reason on their inventory page and can update the listing and resubmit it.',
    confirmLabel: 'Reject listing',
  },
  unpublish: {
    title: 'Unpublish this listing?',
    description:
      'The listing is hidden from the public catalog immediately. The shop keeps the listing and can submit it again later.',
    confirmLabel: 'Unpublish listing',
  },
}

function VehicleThumb({ vehicle, className }: { vehicle: VehicleWithShop; className?: string }) {
  const image = vehicle.primaryImageUrl ?? vehicle.images[0] ?? null

  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center overflow-hidden rounded-xl border border-border bg-sand',
        className,
      )}
    >
      {image ? (
        <img src={image} alt="" loading="lazy" className="size-full object-contain" />
      ) : (
        <Motorbike className="size-5 text-primary/50" strokeWidth={1.5} aria-hidden="true" />
      )}
    </span>
  )
}

function DetailItem({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-0.5 text-sm text-foreground">{value ?? '—'}</dd>
    </div>
  )
}

function ListSkeleton() {
  return (
    <Card className="mt-3 divide-y divide-border">
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex items-center gap-4 p-5">
          <Skeleton className="h-14 w-20 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3.5 w-44" />
            <Skeleton className="h-3 w-60 max-w-full" />
            <Skeleton className="h-3 w-32" />
          </div>
          <Skeleton className="hidden h-8 w-28 rounded-full sm:block" />
        </div>
      ))}
    </Card>
  )
}

export default function AdminVehiclesPage() {
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(() => {
    const value = searchParams.get('status')
    return value === 'draft' ||
      value === 'published' ||
      value === 'unpublished' ||
      value === 'under_review' ||
      value === 'rejected'
      ? value
      : 'all'
  })
  const [categoryFilter, setCategoryFilter] = useState<'all' | VehicleCategory>('all')
  const [shopFilter, setShopFilter] = useState(() => searchParams.get('shop') ?? 'all')
  const [actionError, setActionError] = useState<string | null>(null)
  const [selected, setSelected] = useState<VehicleWithShop | null>(null)
  const [activeImage, setActiveImage] = useState<string | null>(null)
  const [pendingModeration, setPendingModeration] = useState<{
    vehicle: VehicleWithShop
    action: ModerationAction
  } | null>(null)
  const [reason, setReason] = useState('')

  function syncParams(next: Partial<{ q: string; status: StatusFilter; shop: string }>) {
    const params = new URLSearchParams(searchParams)
    const q = next.q ?? search
    const status = next.status ?? statusFilter
    const shop = next.shop ?? shopFilter
    if (q.trim()) params.set('q', q.trim())
    else params.delete('q')
    if (status !== 'all') params.set('status', status)
    else params.delete('status')
    if (shop !== 'all') params.set('shop', shop)
    else params.delete('shop')
    setSearchParams(params, { replace: true })
  }

  const vehiclesQuery = useQuery({
    queryKey: ['admin-vehicles'],
    queryFn: fetchVehiclesForAdmin,
  })

  const reviewMutation = useMutation({
    mutationFn: ({
      vehicleId,
      status,
      rejectionReason,
    }: {
      vehicleId: string
      shopId: string
      status: 'published' | 'rejected' | 'unpublished'
      rejectionReason?: string
    }) => reviewVehicleListing(vehicleId, status, rejectionReason),
    onMutate: () => {
      setActionError(null)
    },
    onSuccess: async (_data, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-vehicles'] }),
        queryClient.invalidateQueries({ queryKey: ['public-vehicles'] }),
        queryClient.invalidateQueries({
          queryKey: ['public-shop-vehicles', variables.shopId],
        }),
        queryClient.invalidateQueries({ queryKey: ['shop-vehicles', variables.shopId] }),
        queryClient.invalidateQueries({ queryKey: ['shop-vehicle-counts', variables.shopId] }),
        queryClient.invalidateQueries({ queryKey: ['admin-overview'] }),
        queryClient.invalidateQueries({
          queryKey: ['admin-shop-activity', variables.shopId],
        }),
      ])
      toast(
        variables.status === 'published'
          ? 'Listing published'
          : variables.status === 'rejected'
            ? 'Listing rejected'
            : 'Listing unpublished',
        { tone: 'success' },
      )
    },
    onError: (error) => {
      const message = getAuthErrorMessage(error)
      setActionError(message)
      toast('Could not moderate listing', { tone: 'error', description: message })
    },
  })

  const vehicles = useMemo(() => vehiclesQuery.data ?? [], [vehiclesQuery.data])

  const counts = useMemo(() => {
    const next: Record<StatusFilter, number> = {
      all: vehicles.length,
      draft: 0,
      published: 0,
      unpublished: 0,
      under_review: 0,
      rejected: 0,
    }
    for (const vehicle of vehicles) {
      next[vehicle.status] += 1
    }
    return next
  }, [vehicles])

  const shopOptions = useMemo(() => {
    const map = new Map<string, string>()
    for (const vehicle of vehicles) {
      if (vehicle.shop) map.set(vehicle.shop.id, vehicle.shop.name)
    }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [vehicles])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return vehicles.filter((vehicle) => {
      if (statusFilter !== 'all' && vehicle.status !== statusFilter) return false
      if (categoryFilter !== 'all' && vehicle.category !== categoryFilter) return false
      if (shopFilter !== 'all' && vehicle.shop?.id !== shopFilter) return false
      if (!term) return true
      return [vehicle.name, vehicle.brand, vehicle.model, vehicle.shop?.name]
        .filter((value): value is string => Boolean(value))
        .some((value) => value.toLowerCase().includes(term))
    })
  }, [vehicles, statusFilter, categoryFilter, shopFilter, search])

  const hasFilters =
    search.trim().length > 0 ||
    statusFilter !== 'all' ||
    categoryFilter !== 'all' ||
    shopFilter !== 'all'

  function clearFilters() {
    setSearch('')
    setStatusFilter('all')
    setCategoryFilter('all')
    setShopFilter('all')
    const params = new URLSearchParams(searchParams)
    params.delete('q')
    params.delete('status')
    params.delete('shop')
    setSearchParams(params, { replace: true })
  }

  function openDetails(vehicle: VehicleWithShop) {
    setSelected(vehicle)
    setActiveImage(vehicle.primaryImageUrl ?? vehicle.images[0] ?? null)
  }

  function requestModeration(vehicle: VehicleWithShop, action: ModerationAction) {
    setSelected(null)
    setReason('')
    setPendingModeration({ vehicle, action })
  }

  async function confirmModeration() {
    if (!pendingModeration) return
    const { vehicle, action } = pendingModeration
    if (action === 'reject' && !reason.trim()) return

    try {
      await reviewMutation.mutateAsync({
        vehicleId: vehicle.id,
        shopId: vehicle.shopId,
        status:
          action === 'publish'
            ? 'published'
            : action === 'reject'
              ? 'rejected'
              : 'unpublished',
        rejectionReason: action === 'reject' ? reason.trim() : undefined,
      })
      setPendingModeration(null)
      setReason('')
    } catch {
      setPendingModeration(null)
    }
  }

  const isBusyOn = (vehicleId: string) =>
    reviewMutation.isPending && reviewMutation.variables?.vehicleId === vehicleId

  const canPublish = (vehicle: VehicleWithShop) =>
    (vehicle.status === 'under_review' || vehicle.status === 'unpublished') &&
    vehicle.shop?.verificationStatus === 'approved'

  const dialogVehicle = selected
  const dialogImages = dialogVehicle
    ? [...dialogVehicle.images].sort((a, b) => {
        const primary = dialogVehicle.primaryImageUrl ?? dialogVehicle.images[0]
        return a === primary ? -1 : b === primary ? 1 : 0
      })
    : []

  function renderActions(vehicle: VehicleWithShop) {
    const busy = isBusyOn(vehicle.id)

    return (
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={() => openDetails(vehicle)}>
          <Eye aria-hidden="true" />
          Details
        </Button>
        {canPublish(vehicle) && (
          <Button
            size="sm"
            disabled={reviewMutation.isPending}
            loading={busy && reviewMutation.variables?.status === 'published'}
            onClick={() => requestModeration(vehicle, 'publish')}
          >
            <Check aria-hidden="true" />
            Publish
          </Button>
        )}
        {vehicle.status === 'under_review' && (
          <Button
            size="sm"
            variant="outline"
            disabled={reviewMutation.isPending}
            loading={busy && reviewMutation.variables?.status === 'rejected'}
            onClick={() => requestModeration(vehicle, 'reject')}
          >
            <X aria-hidden="true" />
            Reject
          </Button>
        )}
        {vehicle.status === 'published' && (
          <Button
            size="sm"
            variant="outline"
            disabled={reviewMutation.isPending}
            loading={busy && reviewMutation.variables?.status === 'unpublished'}
            onClick={() => requestModeration(vehicle, 'unpublish')}
          >
            <EyeOff aria-hidden="true" />
            Unpublish
          </Button>
        )}
      </div>
    )
  }

  return (
    <div>
      <Reveal>
        <PageHeading
          size="compact"
          eyebrow="Vehicles"
          title="Listing moderation"
          description="Review submitted listings, publish trusted rides and keep the public catalog accurate."
        />
      </Reveal>

      {actionError && (
        <FormAlert tone="error" className="mt-6">
          {actionError}
        </FormAlert>
      )}

      <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              syncParams({ q: event.target.value })
            }}
            placeholder="Search by listing, brand, model or shop"
            aria-label="Search listings by name, brand, model or shop"
            className="pl-10"
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:w-[26rem]">
          <div>
            <label htmlFor="admin-vehicle-category" className="sr-only">
              Filter by category
            </label>
            <Select
              id="admin-vehicle-category"
              value={categoryFilter}
              onChange={(event) =>
                setCategoryFilter(event.target.value as 'all' | VehicleCategory)
              }
            >
              <option value="all">All categories</option>
              {vehicleCategoryOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="admin-vehicle-shop" className="sr-only">
              Filter by shop
            </label>
            <Select
              id="admin-vehicle-shop"
              value={shopFilter}
              onChange={(event) => {
                setShopFilter(event.target.value)
                syncParams({ shop: event.target.value })
              }}
            >
              <option value="all">All shops</option>
              {shopOptions.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </div>

      <div
        className="mt-4 flex flex-wrap items-center gap-2"
        role="group"
        aria-label="Filter by listing status"
      >
        {statusFilterOptions.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={statusFilter === option.value}
            onClick={() => {
              setStatusFilter(option.value)
              syncParams({ status: option.value })
            }}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
              statusFilter === option.value
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border bg-card text-muted-foreground hover:border-primary/25 hover:text-foreground',
            )}
          >
            {option.label}
            <span
              className={cn(
                'rounded-full px-1.5 text-[0.62rem]',
                statusFilter === option.value
                  ? 'bg-primary-foreground/15 text-primary-foreground'
                  : 'bg-muted text-muted-foreground',
              )}
            >
              {counts[option.value]}
            </span>
          </button>
        ))}
      </div>

      {vehiclesQuery.isLoading && <ListSkeleton />}

      {vehiclesQuery.isError && (
        <div className="mt-6">
          <FormAlert tone="error" title="Could not load listings">
            {getAuthErrorMessage(vehiclesQuery.error)}
          </FormAlert>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => void vehiclesQuery.refetch()}
          >
            Try again
          </Button>
        </div>
      )}

      {!vehiclesQuery.isLoading && !vehiclesQuery.isError && vehicles.length === 0 && (
        <EmptyStateCard
          icon={Motorbike}
          title="No vehicle listings yet"
          description="Listings created by approved shops will appear here, including drafts that have not been submitted for review."
          className="mt-6"
        />
      )}

      {vehicles.length > 0 && filtered.length === 0 && (
        <EmptyStateCard
          icon={Search}
          title="No listings match these filters"
          description="Try another search term, category, shop or listing status."
          className="mt-6"
        >
          <Button variant="outline" onClick={clearFilters}>
            Clear filters
          </Button>
        </EmptyStateCard>
      )}

      {filtered.length > 0 && (
        <>
          <p className="mt-6 text-xs text-muted-foreground">
            Showing {filtered.length} of {vehicles.length}{' '}
            {vehicles.length === 1 ? 'listing' : 'listings'}
            {hasFilters ? ' matching your filters' : ''}
          </p>

          <Card className="mt-3 divide-y divide-border">
            {filtered.map((vehicle, index) => (
              <Reveal delay={Math.min(index * 45, 360)} key={vehicle.id}>
                <div className="flex flex-col gap-4 p-5 transition-colors hover:bg-sand/30 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex min-w-0 items-start gap-4">
                    <VehicleThumb vehicle={vehicle} className="h-20 w-28" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openDetails(vehicle)}
                          className="truncate text-base font-semibold hover:text-accent hover:underline"
                        >
                          {vehicle.name}
                        </button>
                        <VehicleStatusBadge status={vehicle.status} />
                      </div>
                      <p className="mt-1 text-[0.8rem] text-muted-foreground">
                        {[vehicle.brand, vehicle.model, vehicle.modelYear]
                          .filter(Boolean)
                          .join(' · ')}{' '}
                        · {formatVehicleCategory(vehicle.category, vehicle.customCategoryName)} ·{' '}
                        {vehicleTransmissionLabels[vehicle.transmission]}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[0.8rem] text-muted-foreground">
                        <Store className="size-3.5 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {vehicle.shop?.name ?? 'Unknown shop'}
                        </span>
                        {vehicle.shop && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{shopVerificationLabel(vehicle.shop.verificationStatus)}</span>
                          </>
                        )}
                      </p>
                      <p className="mt-1.5 text-xs font-medium text-muted-foreground">
                        ৳{formatPrice(vehicle.dailyPrice)} / day · Created{' '}
                        {formatVehicleDate(vehicle.createdAt)}
                        {vehicle.shop?.verificationStatus !== 'approved' &&
                          vehicle.status === 'under_review' && (
                            <span className="text-amber-700">
                              {' '}
                              · Shop not approved, cannot publish
                            </span>
                          )}
                      </p>
                    </div>
                  </div>

                  {renderActions(vehicle)}
                </div>
              </Reveal>
            ))}
          </Card>
        </>
      )}

      <Reveal delay={120}>
        <InfoNote className="mt-6">
          Listings can only be published for approved shops. Owners cannot change their own
          listing status — RideLocal admins do.
        </InfoNote>
      </Reveal>

      <Dialog
        open={dialogVehicle !== null}
        title={dialogVehicle?.name ?? 'Listing details'}
        description={
          dialogVehicle
            ? `${dialogVehicle.shop?.name ?? 'Unknown shop'} · ${formatVehicleCategory(
                dialogVehicle.category,
                dialogVehicle.customCategoryName,
              )}`
            : undefined
        }
        onClose={() => setSelected(null)}
        size="lg"
        footer={
          dialogVehicle && (
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => setSelected(null)}>
                Close
              </Button>
              {canPublish(dialogVehicle) && (
                <Button
                  size="sm"
                  onClick={() => requestModeration(dialogVehicle, 'publish')}
                >
                  <Check aria-hidden="true" />
                  Publish listing
                </Button>
              )}
              {dialogVehicle.status === 'under_review' && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => requestModeration(dialogVehicle, 'reject')}
                >
                  <X aria-hidden="true" />
                  Reject
                </Button>
              )}
              {dialogVehicle.status === 'published' && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => requestModeration(dialogVehicle, 'unpublish')}
                >
                  <EyeOff aria-hidden="true" />
                  Unpublish
                </Button>
              )}
            </div>
          )
        }
      >
        {dialogVehicle && (
          <div className="space-y-6">
            <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
              <div className="overflow-hidden rounded-2xl border border-border bg-sand">
                {activeImage ? (
                  <div className="aspect-[4/3] w-full">
                    <VehiclePhoto
                      src={activeImage}
                      alt={`${dialogVehicle.name} photo`}
                    />
                  </div>
                ) : (
                  <div className="grid aspect-[4/3] w-full place-items-center text-primary/40">
                    <Motorbike className="size-10" strokeWidth={1.4} aria-hidden="true" />
                  </div>
                )}
              </div>

              {dialogImages.length > 1 ? (
                <ul className="grid grid-cols-3 gap-2 lg:grid-cols-2">
                  {dialogImages.map((url, index) => (
                    <li key={url}>
                      <button
                        type="button"
                        onClick={() => setActiveImage(url)}
                        aria-pressed={activeImage === url}
                        className={cn(
                          'block aspect-[4/3] w-full overflow-hidden rounded-xl border bg-sand transition',
                          activeImage === url
                            ? 'border-primary ring-2 ring-ring/30'
                            : 'border-border hover:border-primary/30',
                        )}
                      >
                        <img
                          src={url}
                          alt={`Photo ${index + 1} of ${dialogVehicle.name}`}
                          loading="lazy"
                          className="size-full object-contain"
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="rounded-2xl border border-border bg-sand/40 p-4 text-xs leading-relaxed text-muted-foreground">
                  {dialogImages.length === 0
                    ? 'This listing has no photos.'
                    : 'Only one photo has been uploaded for this listing.'}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <VehicleStatusBadge status={dialogVehicle.status} />
              {dialogVehicle.shop && (
                <ShopStatusBadge status={dialogVehicle.shop.verificationStatus} />
              )}
            </div>

            {dialogVehicle.rejectionReason && (
              <FormAlert
                tone={dialogVehicle.status === 'rejected' ? 'error' : 'info'}
                title="Latest review note"
              >
                {dialogVehicle.rejectionReason}
              </FormAlert>
            )}

            {dialogVehicle.status === 'under_review' &&
              dialogVehicle.shop?.verificationStatus !== 'approved' && (
                <FormAlert tone="error" title="Shop not approved">
                  This shop is not currently approved, so its listings cannot be published.
                  Approve or restore the shop before publishing this ride.
                </FormAlert>
              )}

            <div>
              <h3 className="text-sm font-semibold">Pricing</h3>
              <div className="mt-3 grid gap-4 rounded-2xl border border-border bg-sand/30 p-4 sm:grid-cols-2">
                <DetailItem
                  label="Daily price"
                  value={`৳${formatPrice(dialogVehicle.dailyPrice)} / day`}
                />
                <DetailItem
                  label="Security deposit"
                  value={
                    dialogVehicle.securityDeposit != null
                      ? `৳${formatPrice(dialogVehicle.securityDeposit)}`
                      : 'Not set'
                  }
                />
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold">Specifications</h3>
              <dl className="mt-3 grid gap-4 sm:grid-cols-2">
                <DetailItem
                  label="Brand and model"
                  value={`${dialogVehicle.brand} ${dialogVehicle.model}`}
                />
                <DetailItem
                  label="Category"
                  value={formatVehicleCategory(
                    dialogVehicle.category,
                    dialogVehicle.customCategoryName,
                  )}
                />
                <DetailItem
                  label="Transmission"
                  value={vehicleTransmissionLabels[dialogVehicle.transmission]}
                />
                <DetailItem
                  label="Engine capacity"
                  value={
                    dialogVehicle.engineCapacityCc != null
                      ? `${dialogVehicle.engineCapacityCc} cc`
                      : 'Not provided'
                  }
                />
                <DetailItem
                  label="Model year"
                  value={dialogVehicle.modelYear ?? 'Not provided'}
                />
                <DetailItem label="Colour" value={dialogVehicle.color ?? 'Not provided'} />
                <DetailItem
                  label="Vehicle type"
                  value={dialogVehicle.vehicleType ?? 'Not provided'}
                />
                <DetailItem
                  label="Registration number"
                  value={dialogVehicle.registrationNumber ?? 'Not provided'}
                />
              </dl>
            </div>

            <div>
              <h3 className="text-sm font-semibold">Description</h3>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                {dialogVehicle.description || 'No description provided.'}
              </p>
            </div>

            <div>
              <h3 className="text-sm font-semibold">Shop</h3>
              <div className="mt-3 rounded-2xl border border-border bg-sand/30 p-4">
                <p className="text-sm font-semibold">
                  {dialogVehicle.shop?.name ?? 'Unknown shop'}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {[dialogVehicle.shop?.city, dialogVehicle.shop?.region]
                    .filter(Boolean)
                    .join(', ') || 'No location set'}{' '}
                  · {shopVerificationLabel(dialogVehicle.shop?.verificationStatus ?? 'pending')}
                </p>
                {dialogVehicle.shop && (
                  <Link
                    to={`/admin/shops/${dialogVehicle.shop.id}`}
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline"
                  >
                    Open shop record
                    <ExternalLink className="size-3.5" aria-hidden="true" />
                  </Link>
                )}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold">Listing history</h3>
              <dl className="mt-3 grid gap-4 sm:grid-cols-3">
                <DetailItem
                  label="Created"
                  value={formatVehicleDate(dialogVehicle.createdAt)}
                />
                <DetailItem
                  label="Last updated"
                  value={formatVehicleDate(dialogVehicle.updatedAt)}
                />
                <DetailItem
                  label="Last reviewed"
                  value={formatVehicleDate(dialogVehicle.reviewedAt)}
                />
              </dl>
            </div>
          </div>
        )}
      </Dialog>

      <ConfirmDialog
        open={pendingModeration !== null}
        title={pendingModeration ? moderationCopy[pendingModeration.action].title : ''}
        description={
          pendingModeration
            ? pendingModeration.vehicle.name +
              ' — ' +
              moderationCopy[pendingModeration.action].description
            : undefined
        }
        confirmLabel={
          pendingModeration ? moderationCopy[pendingModeration.action].confirmLabel : 'Confirm'
        }
        tone={
          pendingModeration?.action === 'reject' || pendingModeration?.action === 'unpublish'
            ? 'danger'
            : 'default'
        }
        loading={reviewMutation.isPending}
        confirmDisabled={pendingModeration?.action === 'reject' && !reason.trim()}
        onConfirm={() => void confirmModeration()}
        onCancel={() => {
          if (!reviewMutation.isPending) {
            setPendingModeration(null)
            setReason('')
          }
        }}
      >
        {pendingModeration?.action === 'reject' && (
          <div>
            <label
              htmlFor="vehicle-rejection-reason"
              className="text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground"
            >
              Reason for rejection
            </label>
            <textarea
              id="vehicle-rejection-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={1000}
              rows={4}
              placeholder="Explain what the shop needs to fix before resubmitting."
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
