import { zodResolver } from '@hookform/resolvers/zod'
import { Store } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { Button, buttonVariants } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { AuthField } from '@/features/auth/components/AuthField'
import { AuthShell } from '@/features/auth/components/AuthShell'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { PasswordField } from '@/features/auth/components/PasswordField'
import { SupabaseSetupNotice } from '@/features/auth/components/SupabaseSetupNotice'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import {
  partnerRegisterSchema,
  type PartnerRegisterValues,
} from '@/features/auth/schemas/authSchemas'
import { signUpPartner } from '@/features/auth/services/authService'
import { createShopApplication } from '@/features/auth/services/shopService'

type Stage =
  | { kind: 'form' }
  | { kind: 'check_email'; email: string }
  | { kind: 'application_error'; message: string }

const textareaClass =
  'mt-2 min-h-24 w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-sm text-foreground transition-colors placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50'

export default function PartnerRegisterPage() {
  const { isConfigured } = useAuth()
  const navigate = useNavigate()
  const [stage, setStage] = useState<Stage>({ kind: 'form' })
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<PartnerRegisterValues>({
    resolver: zodResolver(partnerRegisterSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      shopName: '',
      shopPhone: '',
      shopEmail: '',
      address: '',
      city: '',
      region: '',
      description: '',
    },
  })

  async function onSubmit(values: PartnerRegisterValues) {
    setFormError(null)

    try {
      const data = await signUpPartner(values)

      if (!data.user) {
        setFormError('Account creation did not return a user. Please try again.')
        return
      }

      if (!data.session) {
        setStage({ kind: 'check_email', email: values.email })
        return
      }

      try {
        await createShopApplication({
          name: values.shopName,
          phone: values.shopPhone,
          email: values.shopEmail || undefined,
          address: values.address,
          city: values.city,
          region: values.region || undefined,
          description: values.description || undefined,
        })
        navigate('/shop/application', { replace: true })
      } catch (applicationFailure) {
        setStage({
          kind: 'application_error',
          message: getAuthErrorMessage(applicationFailure),
        })
      }
    } catch (error) {
      setFormError(getAuthErrorMessage(error))
    }
  }

  if (stage.kind === 'check_email') {
    return (
      <AuthShell
        variant="centered"
        eyebrow="Confirm your email"
        title="Application saved — check your inbox"
        description="Your shop details are stored securely with your account."
        footer={
          <p>
            Already confirmed?{' '}
            <Link to="/login" className="font-semibold text-primary hover:underline">
              Log in
            </Link>
          </p>
        }
      >
        <FormAlert tone="success" title={`Confirmation email sent to ${stage.email}`}>
          Open the link in that email, then log in. Your shop application will be submitted
          automatically and marked as pending review.
        </FormAlert>

        <ol className="mt-6 space-y-3 text-sm text-muted-foreground">
          <li>1. Confirm your email address.</li>
          <li>2. Log in with your new password.</li>
          <li>3. Track the verification status from your shop status page.</li>
        </ol>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/login" className={buttonVariants()}>
            Go to login
          </Link>
          <Link to="/how-it-works" className={buttonVariants({ variant: 'outline' })}>
            See the partner flow
          </Link>
        </div>
      </AuthShell>
    )
  }

  if (stage.kind === 'application_error') {
    return (
      <AuthShell
        variant="centered"
        eyebrow="Application pending"
        title="Account created"
        description="Your account is ready, but the shop application was not submitted."
        footer={
          <p>
            Need help?{' '}
            <Link to="/contact" className="font-semibold text-primary hover:underline">
              Contact the RideLocal team
            </Link>
          </p>
        }
      >
        <FormAlert tone="error" title="Shop application could not be saved">
          {stage.message}
        </FormAlert>
        <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
          Log in and the application will be retried automatically using the shop details
          you just entered. If it still fails, contact support.
        </p>
        <div className="mt-6">
          <Link to="/login" className={buttonVariants()}>
            Go to login
          </Link>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      variant="centered"
      eyebrow="Rental partner"
      title="Apply as a rental shop"
      description="Tell us about you and your business. Applications are reviewed before shop tools unlock."
      footer={
        <div className="space-y-2">
          <p>
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-primary hover:underline">
              Log in
            </Link>
          </p>
          <p>
            Just here to ride?{' '}
            <Link to="/register/customer" className="font-semibold text-primary hover:underline">
              Create a customer account
            </Link>
          </p>
        </div>
      }
    >
      <SupabaseSetupNotice />

      <div className="mb-6 flex items-start gap-3 rounded-xl border border-border bg-sand/40 px-4 py-3">
        <Store className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
        <p className="text-xs leading-relaxed text-muted-foreground">
          Creating this application does not grant shop dashboard access. A RideLocal admin
          must approve your shop first.
        </p>
      </div>

      {formError && (
        <FormAlert tone="error" className="mb-5">
          {formError}
        </FormAlert>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
        <section className="space-y-5">
          <p className="text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Your details
          </p>

          <div className="grid gap-5 sm:grid-cols-2">
            <AuthField
              label="Full name"
              autoComplete="name"
              placeholder="Ayesha Rahman"
              disabled={!isConfigured}
              error={errors.fullName?.message}
              {...register('fullName')}
            />
            <AuthField
              label="Phone number"
              type="tel"
              autoComplete="tel"
              placeholder="+880 1700 000000"
              disabled={!isConfigured}
              error={errors.phone?.message}
              {...register('phone')}
            />
          </div>

          <AuthField
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            disabled={!isConfigured}
            error={errors.email?.message}
            {...register('email')}
          />

          <div className="grid gap-5 sm:grid-cols-2">
            <PasswordField
              label="Password"
              autoComplete="new-password"
              placeholder="Create a password"
              hint="At least 8 characters."
              disabled={!isConfigured}
              error={errors.password?.message}
              {...register('password')}
            />
            <PasswordField
              label="Confirm password"
              autoComplete="new-password"
              placeholder="Repeat your password"
              disabled={!isConfigured}
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />
          </div>
        </section>

        <section className="space-y-5 border-t border-border pt-6">
          <div>
            <p className="text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              Your shop
            </p>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              A logo and cover image are optional. You can upload them from your shop profile
              after your application is saved.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <AuthField
              label="Shop name"
              autoComplete="organization"
              placeholder="Coastline Scooters"
              disabled={!isConfigured}
              error={errors.shopName?.message}
              {...register('shopName')}
            />
            <AuthField
              label="Shop phone"
              type="tel"
              autoComplete="tel"
              placeholder="+880 1700 000000"
              disabled={!isConfigured}
              error={errors.shopPhone?.message}
              {...register('shopPhone')}
            />
          </div>

          <AuthField
            label="Shop email"
            type="email"
            placeholder="bookings@yourshop.com"
            hint="Optional — where travelers can reach the shop."
            disabled={!isConfigured}
            error={errors.shopEmail?.message}
            {...register('shopEmail')}
          />

          <AuthField
            label="Street address"
            autoComplete="street-address"
            placeholder="House, street, area"
            disabled={!isConfigured}
            error={errors.address?.message}
            {...register('address')}
          />

          <div className="grid gap-5 sm:grid-cols-2">
            <AuthField
              label="City"
              autoComplete="address-level2"
              placeholder="Cox's Bazar"
              disabled={!isConfigured}
              error={errors.city?.message}
              {...register('city')}
            />
            <AuthField
              label="Region / state"
              autoComplete="address-level1"
              placeholder="Chattogram Division"
              hint="Optional — helps travelers find your shop."
              disabled={!isConfigured}
              error={errors.region?.message}
              {...register('region')}
            />
          </div>

          <div>
            <Label htmlFor="shop-description">Shop description</Label>
            <textarea
              id="shop-description"
              placeholder="Tell travelers what makes your fleet and location special."
              disabled={!isConfigured}
              className={textareaClass}
              {...register('description')}
            />
            {errors.description?.message && (
              <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">
                {errors.description.message}
              </p>
            )}
          </div>
        </section>

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={!isConfigured}
          loading={isSubmitting}
        >
          {isSubmitting ? 'Submitting application…' : 'Create account & apply'}
        </Button>
      </form>
    </AuthShell>
  )
}
