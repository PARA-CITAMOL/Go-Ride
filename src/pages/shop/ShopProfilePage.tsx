import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, ShieldCheck, Store } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { EmptyStateCard } from '@/components/common/EmptyStateCard'
import { PageHeading } from '@/components/common/PageHeading'
import { InfoNote } from '@/components/common/InfoNote'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { useToast } from '@/components/ui/toast'
import { AuthField } from '@/features/auth/components/AuthField'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { ShopImageUploader } from '@/features/auth/components/ShopImageUploader'
import { ShopStatusBadge } from '@/features/auth/components/ShopStatusBadge'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import {
  shopProfileSchema,
  type ShopProfileValues,
} from '@/features/auth/schemas/shopSchemas'
import { updateShop } from '@/features/auth/services/shopService'
import type { Shop } from '@/features/auth/types'

const textareaClass =
  'mt-2 min-h-28 w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-sm text-foreground transition-colors placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25'

function ShopProfileForm({ shop }: { shop: Shop }) {
  const { refresh } = useAuth()
  const { toast } = useToast()
  const [logoUrl, setLogoUrl] = useState<string | null>(shop.logoUrl)
  const [coverImageUrl, setCoverImageUrl] = useState<string | null>(shop.coverImageUrl)
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ShopProfileValues>({
    resolver: zodResolver(shopProfileSchema),
    defaultValues: {
      name: shop.name,
      phone: shop.phone ?? '',
      email: shop.email ?? '',
      address: shop.address ?? '',
      city: shop.city ?? '',
      region: shop.region ?? '',
      description: shop.description ?? '',
    },
  })

  const isApproved = shop.verificationStatus === 'approved'

  async function onSubmit(values: ShopProfileValues) {
    setFormError(null)
    try {
      await updateShop(shop.id, {
        ...values,
        logoUrl,
        coverImageUrl,
      })
      await refresh()
      toast('Shop profile saved', { tone: 'success' })
    } catch (error) {
      const message = getAuthErrorMessage(error)
      setFormError(message)
      toast('Could not save shop profile', { tone: 'error', description: message })
    }
  }

  return (
    <>
      <PageHeading
        size="compact"
        eyebrow="Shop profile"
        title="Profile & storefront"
        description="These details power your public shop page. Verification status stays under RideLocal control."
      />

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <ShopStatusBadge status={shop.verificationStatus} />
        <span className="text-xs text-muted-foreground">
          {isApproved ? `/shops/${shop.slug}` : 'Public page unlocks after approval'}
        </span>
        {isApproved && (
          <Link
            to={`/shops/${shop.slug}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
          >
            View public page
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        )}
      </div>

      {shop.verificationStatus === 'rejected' && (
        <FormAlert tone="error" title="Application not approved" className="mt-6">
          {shop.rejectionReason ||
            'Update your shop details, then resubmit from the application page.'}{' '}
          <Link to="/shop/application" className="font-semibold underline underline-offset-2">
            Go to application status
          </Link>
        </FormAlert>
      )}

      {shop.verificationStatus === 'pending' && (
        <FormAlert tone="success" title="Application in review" className="mt-6">
          You can keep improving your profile while the RideLocal team reviews it. Changes are
          saved immediately.
        </FormAlert>
      )}

      {shop.verificationStatus === 'suspended' && (
        <FormAlert tone="error" title="Partner access suspended" className="mt-6">
          Profile edits are saved, but your public page stays hidden until a RideLocal admin
          restores access.
        </FormAlert>
      )}

      <div className="mt-8 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Card className="p-6 shadow-soft">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold">Shop details</h2>
            <Store className="size-4 text-muted-foreground" aria-hidden="true" />
          </div>

          {formError && (
            <FormAlert tone="error" className="mt-5">
              {formError}
            </FormAlert>
          )}

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 space-y-5">
            <AuthField
              label="Shop name"
              autoComplete="organization"
              error={errors.name?.message}
              {...register('name')}
            />

            <div className="grid gap-5 sm:grid-cols-2">
              <AuthField
                label="Shop phone"
                type="tel"
                autoComplete="tel"
                error={errors.phone?.message}
                {...register('phone')}
              />
              <AuthField
                label="Shop email"
                type="email"
                placeholder="bookings@yourshop.com"
                error={errors.email?.message}
                {...register('email')}
              />
            </div>

            <AuthField
              label="Street address"
              autoComplete="street-address"
              error={errors.address?.message}
              {...register('address')}
            />

            <div className="grid gap-5 sm:grid-cols-2">
              <AuthField
                label="City"
                autoComplete="address-level2"
                error={errors.city?.message}
                {...register('city')}
              />
              <AuthField
                label="Region / state"
                autoComplete="address-level1"
                hint="Optional — helps travelers find you."
                error={errors.region?.message}
                {...register('region')}
              />
            </div>

            <div>
              <Label htmlFor="shop-profile-description">Shop description</Label>
              <textarea
                id="shop-profile-description"
                placeholder="Tell travelers about your fleet and location."
                className={textareaClass}
                {...register('description')}
              />
              {errors.description?.message && (
                <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">
                  {errors.description.message}
                </p>
              )}
            </div>

            <div className="grid gap-4">
              <ShopImageUploader
                shopId={shop.id}
                kind="logo"
                label="Shop logo"
                hint="Square image works best. Shown on cards and your public page."
                value={logoUrl}
                onChange={setLogoUrl}
              />
              <ShopImageUploader
                shopId={shop.id}
                kind="cover"
                label="Cover image"
                hint="Wide storefront or fleet photo for the top of your public page."
                value={coverImageUrl}
                onChange={setCoverImageUrl}
              />
            </div>

            <Button type="submit" loading={isSubmitting}>
              {isSubmitting ? 'Saving…' : 'Save shop profile'}
            </Button>
          </form>
        </Card>

        <div className="space-y-4">
          <Card className="border-border bg-sand/35 p-6 shadow-none">
            <span className="grid size-11 place-items-center rounded-xl bg-card text-primary shadow-soft">
              <ShieldCheck className="size-5" strokeWidth={1.7} aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-base font-semibold">Verification</h2>
            <div className="mt-3">
              <ShopStatusBadge status={shop.verificationStatus} />
            </div>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {isApproved
                ? `${shop.name} is a verified RideLocal partner. Platform admins can suspend or restore access, but owners cannot change verification status.`
                : shop.verificationStatus === 'pending'
                  ? 'Your application is being reviewed. Shop tools unlock once a RideLocal admin approves it.'
                  : shop.verificationStatus === 'rejected'
                    ? 'Fix the details noted by the review team, then resubmit your application.'
                    : 'Partner access is paused. Contact RideLocal support to discuss restoring it.'}
            </p>
            <Link
              to="/shop/application"
              className="group mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              Application status
              <ArrowRight
                className="size-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Store className="size-4 text-accent" aria-hidden="true" />
              Managed by RideLocal
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Verification status, review notes and the public shop handle are controlled by
              platform admins. Owners can update business details and images only.
            </p>
          </Card>

          <InfoNote>
            Your logo and cover image are shown publicly on your shop page. Only you can update
            them.
          </InfoNote>
        </div>
      </div>
    </>
  )
}

export default function ShopProfilePage() {
  const { shops } = useAuth()
  const approvedAccess = shops.find(
    (access) => access.shop.verificationStatus === 'approved',
  )
  const shop = (approvedAccess ?? shops[0])?.shop ?? null

  if (!shop) {
    return (
      <EmptyStateCard
        icon={Store}
        title="No shop linked to this account"
        description="Apply as a rental partner to create a shop profile."
      >
        <Link to="/shop/application" className={buttonVariants()}>
          Open partner application
        </Link>
      </EmptyStateCard>
    )
  }

  return (
    <div>
      <ShopProfileForm shop={shop} />
    </div>
  )
}
