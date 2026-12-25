import { zodResolver } from '@hookform/resolvers/zod'
import { KeyRound } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { PageLoader } from '@/components/common/PageLoader'
import { Button, buttonVariants } from '@/components/ui/button'
import { AuthShell } from '@/features/auth/components/AuthShell'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { PasswordField } from '@/features/auth/components/PasswordField'
import { SupabaseSetupNotice } from '@/features/auth/components/SupabaseSetupNotice'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import { resolvePostAuthPath } from '@/features/auth/lib/roleRouting'
import {
  resetPasswordSchema,
  type ResetPasswordValues,
} from '@/features/auth/schemas/authSchemas'
import { updatePassword } from '@/features/auth/services/authService'

export default function ResetPasswordPage() {
  const { isConfigured, isInitializing, isSyncing, session, profile, shops, error } =
    useAuth()
  const [formError, setFormError] = useState<string | null>(null)
  const [updated, setUpdated] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  })

  async function onSubmit(values: ResetPasswordValues) {
    setFormError(null)

    try {
      await updatePassword(values.password)
      setUpdated(true)
    } catch (updateError) {
      setFormError(getAuthErrorMessage(updateError))
    }
  }

  if (!isConfigured) {
    return (
      <AuthShell
        eyebrow="Password reset"
        title="Set a new password"
        description="Password reset is temporarily unavailable."
      >
        <SupabaseSetupNotice />
        <Link to="/login" className={buttonVariants({ variant: 'outline' })}>
          Back to login
        </Link>
      </AuthShell>
    )
  }

  const waiting = isInitializing || (Boolean(session) && !profile && !error)
  const destination = resolvePostAuthPath(profile, shops)

  if (waiting) {
    return (
      <AuthShell
        eyebrow="Password reset"
        title="Checking your reset link"
        description="One moment while we verify the secure session."
      >
        <PageLoader />
      </AuthShell>
    )
  }

  if (!session) {
    return (
      <AuthShell
        eyebrow="Password reset"
        title="Reset link unavailable"
        description="This link may have expired, already been used, or been opened without the secure token."
        footer={
          <p>
            Need a new link?{' '}
            <Link to="/forgot-password" className="font-semibold text-primary hover:underline">
              Request another reset email
            </Link>
          </p>
        }
      >
        <FormAlert tone="error" title="This reset session is missing">
          {error ?? 'Request a fresh password reset email and open the newest link.'}
        </FormAlert>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/forgot-password" className={buttonVariants()}>
            Request reset link
          </Link>
          <Link to="/login" className={buttonVariants({ variant: 'outline' })}>
            Back to login
          </Link>
        </div>
      </AuthShell>
    )
  }

  if (updated) {
    return (
      <AuthShell
        eyebrow="Password updated"
        title="You're all set"
        description="Your new password is active immediately."
        footer={
          <p>
            You can sign out at any time from your dashboard.
          </p>
        }
      >
        <FormAlert tone="success" title="Password changed">
          Your session is still signed in. Continue to your account, or log in again later
          with the new password.
        </FormAlert>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link to={destination} className={buttonVariants()}>
            Continue to your account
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
      eyebrow="Password reset"
      title="Choose a new password"
      description={`Set a new password for ${session.user.email ?? 'your account'}.`}
      footer={
        <p>
          Changed your mind?{' '}
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Back to login
          </Link>
        </p>
      }
    >
      <div className="mb-6 flex items-start gap-3 rounded-xl border border-border bg-sand/40 px-4 py-3">
        <KeyRound className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
        <p className="text-xs leading-relaxed text-muted-foreground">
          Use at least 8 characters. The reset link stops working after your password is
          changed.
        </p>
      </div>

      {formError && (
        <FormAlert tone="error" className="mb-5">
          {formError}
        </FormAlert>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <PasswordField
          label="New password"
          autoComplete="new-password"
          placeholder="New password"
          disabled={isSyncing}
          error={errors.password?.message}
          {...register('password')}
        />

        <PasswordField
          label="Confirm new password"
          autoComplete="new-password"
          placeholder="Repeat the new password"
          disabled={isSyncing}
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          {isSubmitting ? 'Updating password…' : 'Update password'}
        </Button>
      </form>
    </AuthShell>
  )
}
