import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  CircleDollarSign,
  FileText,
  Images,
  ListChecks,
  Motorbike,
  Save,
  Send,
  Settings2,
  Store,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { EmptyStateCard } from '@/components/common/EmptyStateCard'
import { PageHeading } from '@/components/common/PageHeading'
import { InfoNote } from '@/components/common/InfoNote'
import { Reveal } from '@/components/common/Reveal'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useToast } from '@/components/ui/toast'
import { AuthField } from '@/features/auth/components/AuthField'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import type { Shop } from '@/features/auth/types'
import { VehicleImageUploader } from '@/features/vehicles/components/VehicleImageUploader'
import { VehicleStatusBadge } from '@/features/vehicles/components/VehicleStatusBadge'
import {
  vehicleCategoryOptions,
  vehicleTransmissionOptions,
} from '@/features/vehicles/lib/vehicleLabels'
import {
  toVehicleInput,
  vehicleFormSchema,
  type VehicleFormValues,
} from '@/features/vehicles/schemas/vehicleSchemas'
import {
  createVehicle,
  fetchVehicleById,
  submitVehicleListing,
  updateVehicle,
} from '@/features/vehicles/services/vehicleService'
import { deleteVehicleImage } from '@/features/vehicles/services/vehicleStorageService'
import type { Vehicle } from '@/features/vehicles/types'

const textareaClass =
  'mt-2 min-h-32 w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-sm text-foreground transition-colors placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 aria-[invalid=true]:border-red-400'

const currentYear = String(new Date().getFullYear())

function vehicleDefaults(vehicle: Vehicle | null): VehicleFormValues {
  return {
    name: vehicle?.name ?? '',
    brand: vehicle?.brand ?? '',
    model: vehicle?.model ?? '',
    category: vehicle?.category ?? 'scooter',
    customCategoryName: vehicle?.customCategoryName ?? '',
    modelYear: vehicle?.modelYear != null ? String(vehicle.modelYear) : '',
    description: vehicle?.description ?? '',
    transmission: vehicle?.transmission ?? 'automatic',
    engineCapacityCc:
      vehicle?.engineCapacityCc != null ? String(vehicle.engineCapacityCc) : '',
    color: vehicle?.color ?? '',
    vehicleType: vehicle?.vehicleType ?? '',
    registrationNumber: vehicle?.registrationNumber ?? '',
    dailyPrice: vehicle ? String(vehicle.dailyPrice) : '',
    securityDeposit:
      vehicle?.securityDeposit != null ? String(vehicle.securityDeposit) : '',
  }
}

interface FormSectionProps {
  icon: LucideIcon
  title: string
  description: string
  children: ReactNode
}

function FormSection({ icon: Icon, title, description, children }: FormSectionProps) {
  return (
    <Card className="p-6 shadow-soft">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-sand text-primary">
          <Icon className="size-4" strokeWidth={1.7} aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>
        </div>
      </div>
      <div className="mt-5 space-y-5">{children}</div>
    </Card>
  )
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} role="alert" className="mt-1.5 text-xs font-medium text-red-600">
      {message}
    </p>
  )
}

interface VehicleFormProps {
  shop: Shop
  vehicle: Vehicle | null
}

function VehicleForm({ shop, vehicle }: VehicleFormProps) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { toast } = useToast()
  const originalImages = useMemo(() => vehicle?.images ?? [], [vehicle])
  const [images, setImages] = useState<string[]>(() => vehicle?.images ?? [])
  const [formError, setFormError] = useState<string | null>(null)
  const [pendingIntent, setPendingIntent] = useState<'save' | 'review' | null>(null)

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<VehicleFormValues>({
    resolver: zodResolver(vehicleFormSchema),
    defaultValues: vehicleDefaults(vehicle),
  })

  const selectedCategory = watch('category')
  const busy = pendingIntent !== null
  const canSubmitForReview =
    !vehicle ||
    vehicle.status === 'draft' ||
    vehicle.status === 'unpublished' ||
    vehicle.status === 'rejected'

  async function refreshVehicleLists() {
    const keys: string[][] = [
      ['shop-vehicles', shop.id],
      ['shop-vehicle-counts', shop.id],
      ['public-vehicles'],
      ['public-shop-vehicles', shop.id],
      ['admin-vehicles'],
    ]
    if (vehicle) keys.push(['shop-vehicle', vehicle.id])
    await Promise.all(
      keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    )
  }

  async function persist(values: VehicleFormValues, intent: 'save' | 'review') {
    setFormError(null)
    setPendingIntent(intent)

    try {
      const input = toVehicleInput(values, images)

      if (vehicle) {
        await updateVehicle(vehicle.id, input)
        if (intent === 'review') {
          await submitVehicleListing(vehicle.id)
        }
      } else {
        await createVehicle(shop.id, input, intent === 'review' ? 'under_review' : 'draft')
      }

      await refreshVehicleLists()

      const keptImages = new Set(images)
      const removedImages = originalImages.filter((url) => !keptImages.has(url))
      await Promise.all(
        removedImages.map((url) =>
          deleteVehicleImage(url).catch(() => undefined),
        ),
      )

      if (intent === 'review') {
        toast('Listing submitted for review', {
          tone: 'success',
          description:
            'A RideLocal admin will review it before it appears in the public catalog.',
        })
      } else {
        toast(vehicle ? 'Vehicle updated' : 'Draft saved', {
          tone: 'success',
          description: vehicle
            ? undefined
            : 'Add photos and submit the listing for review when you are ready.',
        })
      }

      navigate('/shop/vehicles')
    } catch (error) {
      const message = getAuthErrorMessage(error)
      setFormError(message)
      toast('Could not save vehicle', { tone: 'error', description: message })
    } finally {
      setPendingIntent(null)
    }
  }

  const saveDraft = handleSubmit((values) => persist(values, 'save'))
  const saveAndReview = handleSubmit((values) => {
    if (images.length === 0) {
      setFormError('Add at least one vehicle photo before submitting for review.')
      return
    }
    return persist(values, 'review')
  })

  function withImages(next: string[]) {
    setImages(next)
  }

  return (
    <div>
      <Reveal>
        <Link
          to="/shop/vehicles"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to inventory
        </Link>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
          <PageHeading
            size="compact"
            eyebrow="Vehicles"
            title={vehicle ? 'Edit vehicle listing' : 'Add a vehicle'}
            description={
              vehicle
                ? 'Update the details, photos and pricing travelers see for this ride.'
                : 'Describe the ride, add photos and set your daily price. Listings go live after a RideLocal admin reviews them.'
            }
          />
          {vehicle && <VehicleStatusBadge status={vehicle.status} />}
        </div>
      </Reveal>

      {vehicle?.status === 'rejected' && (
        <FormAlert tone="error" title="Changes requested" className="mt-6">
          {vehicle.rejectionReason ||
            'A RideLocal admin asked for changes before this listing can be published.'}{' '}
          Update the listing, then submit it for review again.
        </FormAlert>
      )}

      {vehicle?.status === 'under_review' && (
        <FormAlert tone="info" title="Under review" className="mt-6">
          A RideLocal admin is reviewing this listing. You can still save edits, but it stays
          hidden from the public catalog until it is approved.
        </FormAlert>
      )}

      {vehicle?.status === 'published' && (
        <FormAlert tone="success" title="Published listing" className="mt-6">
          This listing is live in the public catalog. Changes you save appear on the public
          page immediately.
        </FormAlert>
      )}

      {formError && (
        <FormAlert tone="error" className="mt-6">
          {formError}
        </FormAlert>
      )}

      <form
        onSubmit={(event) => {
          event.preventDefault()
          void saveDraft()
        }}
        noValidate
        className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]"
      >
        <div className="space-y-5">
          <FormSection
            icon={FileText}
            title="Basic information"
            description="How travelers will recognise this ride in your shop and in the catalog."
          >
            <AuthField
              label="Listing name"
              placeholder="Classic 125 scooter"
              hint="A short, descriptive title. You can include the model."
              error={errors.name?.message}
              {...register('name')}
            />

            <div className="grid gap-5 sm:grid-cols-2">
              <AuthField
                label="Brand"
                placeholder="Honda"
                error={errors.brand?.message}
                {...register('brand')}
              />
              <AuthField
                label="Model"
                placeholder="PCX 125"
                error={errors.model?.message}
                {...register('model')}
              />
            </div>

            <div>
              <Label htmlFor="vehicle-category">Category</Label>
              <Select
                id="vehicle-category"
                aria-invalid={Boolean(errors.category)}
                aria-describedby={errors.category ? 'vehicle-category-error' : undefined}
                className="mt-2"
                {...register('category')}
              >
                {vehicleCategoryOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
              <FieldError id="vehicle-category-error" message={errors.category?.message} />
            </div>

            {selectedCategory === 'other' && (
              <AuthField
                label="Custom category name"
                placeholder="Car, van, bicycle…"
                hint="Shown on your listing instead of the word “Other”."
                error={errors.customCategoryName?.message}
                {...register('customCategoryName')}
              />
            )}

            <div>
              <Label htmlFor="vehicle-description">Description</Label>
              <textarea
                id="vehicle-description"
                placeholder="Tell travelers about condition, comfort, included gear and what makes this ride a good choice."
                className={textareaClass}
                aria-invalid={Boolean(errors.description)}
                aria-describedby={
                  errors.description ? 'vehicle-description-error' : undefined
                }
                {...register('description')}
              />
              <FieldError
                id="vehicle-description-error"
                message={errors.description?.message}
              />
              <p className="mt-1.5 text-xs text-muted-foreground">
                Optional · up to 2000 characters.
              </p>
            </div>
          </FormSection>

          <FormSection
            icon={Settings2}
            title="Specifications"
            description="Technical details help travelers compare rides and check eligibility."
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <Label htmlFor="vehicle-transmission">Transmission</Label>
                <Select
                  id="vehicle-transmission"
                  aria-invalid={Boolean(errors.transmission)}
                  aria-describedby={
                    errors.transmission ? 'vehicle-transmission-error' : undefined
                  }
                  className="mt-2"
                  {...register('transmission')}
                >
                  {vehicleTransmissionOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
                <FieldError
                  id="vehicle-transmission-error"
                  message={errors.transmission?.message}
                />
              </div>

              <AuthField
                label="Model year"
                inputMode="numeric"
                placeholder={currentYear}
                error={errors.modelYear?.message}
                {...register('modelYear')}
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <AuthField
                label="Engine capacity (cc)"
                inputMode="numeric"
                placeholder="125"
                hint="Optional."
                error={errors.engineCapacityCc?.message}
                {...register('engineCapacityCc')}
              />
              <AuthField
                label="Colour"
                placeholder="Pearl white"
                hint="Optional."
                error={errors.color?.message}
                {...register('color')}
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <AuthField
                label="Vehicle type"
                placeholder="Sport, cruiser, step-through…"
                hint="Optional — shown as extra detail on your listing."
                error={errors.vehicleType?.message}
                {...register('vehicleType')}
              />
              <AuthField
                label="Registration number"
                placeholder="Chattogram Metro-HA 12-3456"
                hint="Private — never shown in the public catalog."
                error={errors.registrationNumber?.message}
                {...register('registrationNumber')}
              />
            </div>
          </FormSection>

          <FormSection
            icon={CircleDollarSign}
            title="Pricing"
            description="Amounts are shown in Bangladeshi taka (৳)."
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <AuthField
                label="Daily price (৳)"
                inputMode="decimal"
                placeholder="1500"
                error={errors.dailyPrice?.message}
                {...register('dailyPrice')}
              />
              <AuthField
                label="Security deposit (৳)"
                inputMode="decimal"
                placeholder="5000"
                hint="Optional. Refundable deposit collected by your shop."
                error={errors.securityDeposit?.message}
                {...register('securityDeposit')}
              />
            </div>
          </FormSection>
        </div>

        <div className="space-y-5">
          <FormSection
            icon={Images}
            title="Photos"
            description="Clear photos build trust. The first photo is used on catalog cards."
          >
            <VehicleImageUploader
              shopId={shop.id}
              images={images}
              onChange={withImages}
              disabled={busy}
              deleteRemovedFiles={!vehicle}
            />
            {images.length === 0 && (
              <p className="text-xs leading-relaxed text-muted-foreground">
                At least one photo is required before a listing can be submitted for review.
              </p>
            )}
          </FormSection>

          <FormSection
            icon={ListChecks}
            title="Listing"
            description={
              vehicle
                ? 'Save your changes or send the listing to RideLocal for review.'
                : 'Save a draft anytime, or submit the finished listing for review.'
            }
          >
            {vehicle && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-sand/40 px-3.5 py-2.5">
                <span className="text-xs font-medium text-muted-foreground">
                  Current status
                </span>
                <VehicleStatusBadge status={vehicle.status} />
              </div>
            )}

            <div className="flex flex-col gap-2">
              <Button
                type="submit"
                variant="outline"
                loading={pendingIntent === 'save'}
                disabled={busy && pendingIntent !== 'save'}
              >
                <Save aria-hidden="true" />
                {vehicle ? 'Save changes' : 'Save as draft'}
              </Button>

              {canSubmitForReview && (
                <Button
                  type="button"
                  loading={pendingIntent === 'review'}
                  disabled={busy && pendingIntent !== 'review'}
                  onClick={() => void saveAndReview()}
                >
                  <Send aria-hidden="true" />
                  {vehicle?.status === 'rejected' ? 'Resubmit for review' : 'Submit for review'}
                </Button>
              )}
            </div>

            <p className="text-[0.7rem] leading-relaxed text-muted-foreground">
              {canSubmitForReview
                ? 'RideLocal admins review every listing before it appears in the public catalog. You can unpublish a live listing at any time from the inventory page.'
                : vehicle?.status === 'under_review'
                  ? 'This listing is waiting for admin review. Use the inventory page to withdraw it if you need to make bigger changes.'
                  : 'This listing is live. Edits save directly to the public catalog. Use the inventory page to unpublish it.'}
            </p>
          </FormSection>

          <InfoNote>
            Photos are stored securely with your shop's listings. Only your shop can manage
            its vehicles, and only approved shops can publish them.
          </InfoNote>
        </div>
      </form>
    </div>
  )
}

function FormSkeleton() {
  return (
    <div>
      <Skeleton className="h-4 w-32" />
      <Skeleton className="mt-5 h-9 w-72 max-w-full" />
      <Skeleton className="mt-3 h-4 w-96 max-w-full" />
      <div className="mt-8 grid gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-5">
          {[0, 1, 2].map((card) => (
            <Card key={card} className="space-y-4 p-6">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-full" />
              <Skeleton className="h-11 w-2/3" />
            </Card>
          ))}
        </div>
        <div className="space-y-5">
          <Card className="p-6">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-4 aspect-[4/3] w-full" />
          </Card>
          <Card className="p-6">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="mt-4 h-11 w-full" />
            <Skeleton className="mt-2 h-11 w-full" />
          </Card>
        </div>
      </div>
    </div>
  )
}

export default function VehicleFormPage() {
  const { id } = useParams<{ id: string }>()
  const { shops } = useAuth()

  const approvedAccess = shops.find(
    (access) => access.shop.verificationStatus === 'approved',
  )
  const shop = approvedAccess?.shop ?? null

  const vehicleQuery = useQuery({
    queryKey: ['shop-vehicle', id],
    queryFn: () => fetchVehicleById(id ?? ''),
    enabled: Boolean(id && shop),
  })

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

  if (id) {
    if (vehicleQuery.isLoading) return <FormSkeleton />

    if (vehicleQuery.isError) {
      return (
        <div>
          <FormAlert tone="error" title="Could not load this vehicle">
            {getAuthErrorMessage(vehicleQuery.error)}
          </FormAlert>
          <div className="mt-4 flex gap-3">
            <Button variant="outline" onClick={() => void vehicleQuery.refetch()}>
              Try again
            </Button>
            <Link to="/shop/vehicles" className={buttonVariants({ variant: 'ghost' })}>
              Back to inventory
            </Link>
          </div>
        </div>
      )
    }

    const vehicle = vehicleQuery.data
    if (!vehicle || vehicle.shopId !== shop.id) {
      return (
        <EmptyStateCard
          icon={Motorbike}
          title="Vehicle not found"
          description="This listing does not exist, or it belongs to a shop you cannot manage."
        >
          <Link to="/shop/vehicles" className={buttonVariants()}>
            Back to inventory
          </Link>
        </EmptyStateCard>
      )
    }

    return <VehicleForm shop={shop} vehicle={vehicle} />
  }

  return <VehicleForm shop={shop} vehicle={null} />
}
