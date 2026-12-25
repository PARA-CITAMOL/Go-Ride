import { zodResolver } from '@hookform/resolvers/zod'
import { Mail } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router-dom'
import { Button, buttonVariants } from '@/components/ui/button'
import { AuthField } from '@/features/auth/components/AuthField'
import { AuthShell } from '@/features/auth/components/AuthShell'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { PasswordField } from '@/features/auth/components/PasswordField'
import { SupabaseSetupNotice } from '@/features/auth/components/SupabaseSetupNotice'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import {
  customerRegisterSchema,
  type CustomerRegisterValues,
} from '@/features/auth/schemas/authSchemas'
import { signUpCustomer } from '@/features/auth/services/authService'

export default function CustomerRegisterPage() {
  const { isConfigured } = useAuth()
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CustomerRegisterValues>({
    resolver: zodResolver(customerRegisterSchema),
    defaultValues: {
      fullName: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
    },
  })

  async function onSubmit(values: CustomerRegisterValues) {
    setFormError(null)

    try {
      const data = await signUpCustomer(values)

      if (!data.user) {
        setFormError('Account creation did not return a user. Please try again.')
        return
      }

      if (data.session) {
        navigate('/dashboard', { replace: true })
        return
      }

      setConfirmationEmail(values.email)
    } catch (error) {
      setFormError(getAuthErrorMessage(error))
    }
  }

  if (confirmationEmail) {
    return (
      <AuthShell
        eyebrow="Confirm your email"
        title="Check your inbox"
        description="Your RideLocal account is almost ready."
        footer={
          <p>
            Already confirmed?{' '}
            <Link to="/login" className="font-semibold text-primary hover:underline">
              Log in
            </Link>
          </p>
        }
      >
        <FormAlert tone="success" title={`Confirmation email sent to ${confirmationEmail}`}>
          Open the link in that email to activate your account. If it is not there after a
          minute, check your spam folder.
        </FormAlert>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/login" className={buttonVariants()}>
            Go to login
          </Link>
          <Link to="/vehicles" className={buttonVariants({ variant: 'outline' })}>
            Browse rides
          </Link>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      eyebrow="Customer account"
      title="Create your account"
      description="One account keeps your profile and future booking requests together."
      footer={
        <div className="space-y-2">
          <p>
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-primary hover:underline">
              Log in
            </Link>
          </p>
          <p>
            Running a rental shop?{' '}
            <Link to="/register/partner" className="font-semibold text-primary hover:underline">
              Apply as a partner
            </Link>
          </p>
        </div>
      }
    >
      <SupabaseSetupNotice />

      <div className="mb-6 flex items-start gap-3 rounded-xl border border-border bg-sand/40 px-4 py-3">
        <Mail className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
        <p className="text-xs leading-relaxed text-muted-foreground">
          We use email confirmation to protect your account. Bookings, saved rides and
          payment details are not part of this phase.
        </p>
      </div>

      {formError && (
        <FormAlert tone="error" className="mb-5">
          {formError}
        </FormAlert>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <AuthField
          label="Full name"
          autoComplete="name"
          placeholder="Ayesha Rahman"
          disabled={!isConfigured}
          error={errors.fullName?.message}
          {...register('fullName')}
        />

        <AuthField
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          disabled={!isConfigured}
          error={errors.email?.message}
          {...register('email')}
        />

        <AuthField
          label="Phone number"
          type="tel"
          autoComplete="tel"
          placeholder="+880 1700 000000"
          hint="Optional — used for future booking updates."
          disabled={!isConfigured}
          error={errors.phone?.message}
          {...register('phone')}
        />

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

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={!isConfigured}
          loading={isSubmitting}
        >
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
    </AuthShell>
  )
}
