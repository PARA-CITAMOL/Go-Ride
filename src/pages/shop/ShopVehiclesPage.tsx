import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  EyeOff,
  Motorbike,
  Pencil,
  Plus,
  Search,
  Send,
  Store,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { EmptyStateCard } from '@/components/common/EmptyStateCard'
import { PageHeading } from '@/components/common/PageHeading'
import { InfoNote } from '@/components/common/InfoNote'
import { Reveal } from '@/components/common/Reveal'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/components/ui/toast'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { VehicleStatusBadge } from '@/features/vehicles/components/VehicleStatusBadge'
import {
  formatPrice,
  formatVehicleCategory,
  formatVehicleDate,
  vehicleCategoryOptions,
  vehicleStatusConfig,
  vehicleTransmissionLabels,
} from '@/features/vehicles/lib/vehicleLabels'
import {
  deleteVehicle,
  fetchVehiclesForShop,
  submitVehicleListing,
  unpublishVehicleListing,
} from '@/features/vehicles/services/vehicleService'
import type { Vehicle, VehicleCategory, VehicleStatus } from '@/features/vehicles/types'
import { cn } from '@/lib/utils'

type StatusFilter = 'all' | VehicleStatus

const statusFilterOptions: Array<{ value: StatusFilter; label: string }> = [
  { value: 'all', label: 'All' },
  ...(Object.keys(vehicleStatusConfig) as VehicleStatus[]).map((value) => ({
    value,
    label: vehicleStatusConfig[value].label,
  })),
]

function VehicleThumb({ vehicle, className }: { vehicle: Vehicle; className?: string }) {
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

interface RowActionsProps {
  vehicle: Vehicle
  busy: boolean
  deleting: boolean
  onSubmit: (vehicle: Vehicle) => void
  onUnpublish: (vehicle: Vehicle) => void
  onDelete: (vehicle: Vehicle) => void
}

function RowActions({
  vehicle,
  busy,
  deleting,
  onSubmit,
  onUnpublish,
  onDelete,
}: RowActionsProps) {
  const canSubmit =
    vehicle.status === 'draft' ||
    vehicle.status === 'unpublished' ||
    vehicle.status === 'rejected'

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link
        to={`/shop/vehicles/${vehicle.id}/edit`}
        className={buttonVariants({ variant: 'outline', size: 'sm' })}
      >
        <Pencil aria-hidden="true" />
        Edit
      </Link>
      {canSubmit ? (
        <Button size="sm" onClick={() => onSubmit(vehicle)} disabled={busy} loading={busy}>
          <Send aria-hidden="true" />
          Submit for review
        </Button>
      ) : (
        <Button
          size="sm"
          variant="outline"
          onClick={() => onUnpublish(vehicle)}
          disabled={busy}
        >
          <EyeOff aria-hidden="true" />
          {vehicle.status === 'under_review' ? 'Withdraw' : 'Unpublish'}
        </Button>
      )}
      <Button
        size="icon"
        variant="ghost"
        aria-label={`Delete ${vehicle.name}`}
        onClick={() => onDelete(vehicle)}
        disabled={deleting}
      >
        <Trash2 className="text-red-600" aria-hidden="true" />
      </Button>
    </div>
  )
}

function ListSkeleton() {
  return (
    <Card className="mt-4 divide-y divide-border">
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex items-center gap-4 p-5">
          <Skeleton className="h-14 w-20 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-3 w-56 max-w-full" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="hidden h-8 w-28 rounded-full sm:block" />
        </div>
      ))}
    </Card>
  )
}

export default function ShopVehiclesPage() {
  const { shops } = useAuth()
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [categoryFilter, setCategoryFilter] = useState<'all' | VehicleCategory>('all')
  const [actionError, setActionError] = useState<string | null>(null)
  const [pendingDelete, setPendingDelete] = useState<Vehicle | null>(null)
  const [pendingUnpublish, setPendingUnpublish] = useState<Vehicle | null>(null)

  const approvedAccess = shops.find(
    (access) => access.shop.verificationStatus === 'approved',
  )
  const shop = approvedAccess?.shop ?? null

  const vehiclesQuery = useQuery({
    queryKey: ['shop-vehicles', shop?.id],
    queryFn: () => fetchVehiclesForShop(shop?.id ?? ''),
    enabled: Boolean(shop?.id),
  })

  async function refreshInventory() {
    if (!shop) return
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['shop-vehicles', shop.id] }),
      queryClient.invalidateQueries({ queryKey: ['shop-vehicle-counts', shop.id] }),
      queryClient.invalidateQueries({ queryKey: ['public-vehicles'] }),
      queryClient.invalidateQueries({ queryKey: ['public-shop-vehicles', shop.id] }),
      queryClient.invalidateQueries({ queryKey: ['admin-vehicles'] }),
    ])
  }

  const statusMutation = useMutation({
    mutationFn: ({
      vehicleId,
      action,
    }: {
      vehicleId: string
      action: 'submit' | 'unpublish'
    }) =>
      action === 'submit'
        ? submitVehicleListing(vehicleId)
        : unpublishVehicleListing(vehicleId),
    onMutate: () => {
      setActionError(null)
    },
    onSuccess: async (_data, variables) => {
      await refreshInventory()
      toast(
        variables.action === 'submit' ? 'Listing submitted for review' : 'Listing unpublished',
        {
          tone: 'success',
          description:
            variables.action === 'submit'
              ? 'A RideLocal admin will review it before it appears in the public catalog.'
              : 'The listing is now hidden from the public catalog.',
        },
      )
    },
    onError: (error) => {
      const message = getAuthErrorMessage(error)
      setActionError(message)
      toast('Could not update listing status', { tone: 'error', description: message })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (vehicleId: string) => deleteVehicle(vehicleId),
    onMutate: () => {
      setActionError(null)
    },
    onSuccess: async () => {
      await refreshInventory()
      toast('Vehicle deleted', { tone: 'success' })
    },
    onError: (error) => {
      const message = getAuthErrorMessage(error)
      setActionError(message)
      toast('Could not delete vehicle', { tone: 'error', description: message })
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

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return vehicles.filter((vehicle) => {
      if (statusFilter !== 'all' && vehicle.status !== statusFilter) return false
      if (categoryFilter !== 'all' && vehicle.category !== categoryFilter) return false
      if (!term) return true
      return [vehicle.name, vehicle.brand, vehicle.model]
        .some((value) => value.toLowerCase().includes(term))
    })
  }, [vehicles, statusFilter, categoryFilter, search])

  const hasFilters =
    search.trim().length > 0 || statusFilter !== 'all' || categoryFilter !== 'all'

  function clearFilters() {
    setSearch('')
    setStatusFilter('all')
    setCategoryFilter('all')
  }

  async function confirmDelete() {
    if (!pendingDelete) return
    try {
      await deleteMutation.mutateAsync(pendingDelete.id)
      setPendingDelete(null)
    } catch {
      setPendingDelete(null)
    }
  }

  async function confirmUnpublish() {
    if (!pendingUnpublish) return
    try {
      await statusMutation.mutateAsync({
        vehicleId: pendingUnpublish.id,
        action: 'unpublish',
      })
      setPendingUnpublish(null)
    } catch {
      setPendingUnpublish(null)
    }
  }

  if (!shop) {
    return (
      <EmptyStateCard
        icon={Store}
        title="No approved shop linked to this account"
        description="Vehicle tools unlock after a RideLocal admin approves your rental shop."
      >
        <Link to="/shop/dashboard" className={buttonVariants()}>
          Back to shop overview
        </Link>
      </EmptyStateCard>
    )
  }

  const isBusyOn = (vehicleId: string) =>
    statusMutation.isPending && statusMutation.variables?.vehicleId === vehicleId

  const rowActionProps = {
    deleting: deleteMutation.isPending,
    onSubmit: (vehicle: Vehicle) =>
      statusMutation.mutate({ vehicleId: vehicle.id, action: 'submit' as const }),
    onUnpublish: (vehicle: Vehicle) => setPendingUnpublish(vehicle),
    onDelete: (vehicle: Vehicle) => setPendingDelete(vehicle),
  }

  return (
    <div>
      <Reveal>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <PageHeading
            size="compact"
            eyebrow="Vehicles"
            title="Vehicle inventory"
            description="Manage the bikes and scooters travelers can discover from your shop."
          />
          <Link to="/shop/vehicles/new" className={buttonVariants()}>
            <Plus aria-hidden="true" />
            Add vehicle
          </Link>
        </div>
      </Reveal>

      {actionError && (
        <FormAlert tone="error" className="mt-6">
          {actionError}
        </FormAlert>
      )}

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search your inventory"
            aria-label="Search vehicles by name, brand or model"
            className="pl-10"
          />
        </div>
        <div className="sm:w-56">
          <label htmlFor="inventory-category" className="sr-only">
            Filter by category
          </label>
          <Select
            id="inventory-category"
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
            onClick={() => setStatusFilter(option.value)}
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
          <FormAlert tone="error" title="Could not load your vehicles">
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
          title="No vehicles yet"
          description="Add your first bike or scooter with photos, specifications and daily pricing. Listings go live after a RideLocal admin reviews them."
          className="mt-6"
        >
          <Link to="/shop/vehicles/new" className={buttonVariants()}>
            Add your first vehicle
          </Link>
        </EmptyStateCard>
      )}

      {vehicles.length > 0 && filtered.length === 0 && (
        <EmptyStateCard
          icon={Search}
          title="No vehicles match these filters"
          description="Try another search term, category or listing status."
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
            {vehicles.length === 1 ? 'vehicle' : 'vehicles'}
            {hasFilters ? ' matching your filters' : ''}
          </p>

          <Card className="mt-3 hidden overflow-hidden md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-sand/40 text-[0.62rem] uppercase tracking-[0.16em] text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">
                    Vehicle
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Category
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Daily price
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Created
                  </th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((vehicle) => (
                  <tr key={vehicle.id} className="transition-colors hover:bg-sand/25">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <VehicleThumb vehicle={vehicle} className="h-12 w-16" />
                        <div className="min-w-0">
                          <Link
                            to={`/shop/vehicles/${vehicle.id}/edit`}
                            className="font-semibold hover:text-accent hover:underline"
                          >
                            {vehicle.name}
                          </Link>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {[
                              vehicle.brand,
                              vehicle.model,
                              vehicleTransmissionLabels[vehicle.transmission],
                            ].join(' · ')}
                          </p>
                          {vehicle.status === 'rejected' && vehicle.rejectionReason && (
                            <p className="mt-1 line-clamp-1 text-[0.68rem] text-red-700">
                              {vehicle.rejectionReason}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <VehicleStatusBadge status={vehicle.status} />
                    </td>
                    <td className="px-4 py-4 text-xs text-muted-foreground">
                      {formatVehicleCategory(vehicle.category, vehicle.customCategoryName)}
                    </td>
                    <td className="px-4 py-4 font-semibold">
                      ৳{formatPrice(vehicle.dailyPrice)}
                    </td>
                    <td className="px-4 py-4 text-xs text-muted-foreground">
                      {formatVehicleDate(vehicle.createdAt)}
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end">
                        <RowActions
                          vehicle={vehicle}
                          busy={isBusyOn(vehicle.id)}
                          {...rowActionProps}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <div className="mt-3 grid gap-3 md:hidden">
            {filtered.map((vehicle) => (
              <Card key={vehicle.id} className="p-4">
                <div className="flex items-start gap-3">
                  <VehicleThumb vehicle={vehicle} className="h-16 w-20" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/shop/vehicles/${vehicle.id}/edit`}
                        className="text-sm font-semibold hover:text-accent hover:underline"
                      >
                        {vehicle.name}
                      </Link>
                      <VehicleStatusBadge status={vehicle.status} />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {[vehicle.brand, vehicle.model].join(' · ')} ·{' '}
                      {formatVehicleCategory(vehicle.category, vehicle.customCategoryName)}
                    </p>
                    <p className="mt-1 text-sm font-semibold">
                      ৳{formatPrice(vehicle.dailyPrice)}
                      <span className="ml-1 text-xs font-medium text-muted-foreground">
                        / day
                      </span>
                    </p>
                  </div>
                </div>
                {vehicle.status === 'rejected' && vehicle.rejectionReason && (
                  <p className="mt-3 rounded-xl border border-red-200 bg-red-50/70 px-3 py-2 text-xs leading-relaxed text-red-800">
                    {vehicle.rejectionReason}
                  </p>
                )}
                <div className="mt-3">
                  <RowActions
                    vehicle={vehicle}
                    busy={isBusyOn(vehicle.id)}
                    {...rowActionProps}
                  />
                </div>
              </Card>
            ))}
          </div>
        </>
      )}

      <InfoNote className="mt-6">
        New and updated listings are reviewed by RideLocal admins before they appear in the
        public catalog. Only approved shops can submit vehicles.
      </InfoNote>

      <ConfirmDialog
        open={pendingUnpublish !== null}
        title="Unpublish this listing?"
        description={
          pendingUnpublish
            ? `${pendingUnpublish.name} will be hidden from the public catalog. You can submit it for review again later.`
            : undefined
        }
        confirmLabel="Unpublish listing"
        loading={statusMutation.isPending}
        onConfirm={() => void confirmUnpublish()}
        onCancel={() => {
          if (!statusMutation.isPending) setPendingUnpublish(null)
        }}
      />

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this vehicle?"
        description={
          pendingDelete
            ? `${pendingDelete.name} and its listing details will be permanently removed. This cannot be undone.`
            : undefined
        }
        confirmLabel="Delete vehicle"
        tone="danger"
        loading={deleteMutation.isPending}
        onConfirm={() => void confirmDelete()}
        onCancel={() => {
          if (!deleteMutation.isPending) setPendingDelete(null)
        }}
      />
    </div>
  )
}
