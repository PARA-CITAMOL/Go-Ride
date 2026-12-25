import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { AuthField } from '@/features/auth/components/AuthField'
import { AuthShell } from '@/features/auth/components/AuthShell'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { SupabaseSetupNotice } from '@/features/auth/components/SupabaseSetupNotice'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import {
  forgotPasswordSchema,
  type ForgotPasswordValues,
} from '@/features/auth/schemas/authSchemas'
import { requestPasswordReset } from '@/features/auth/services/authService'

export default function ForgotPasswordPage() {
  const { isConfigured } = useAuth()
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  })

  async function onSubmit(values: ForgotPasswordValues) {
    setFormError(null)

    try {
      await requestPasswordReset(values.email)
      setSentTo(values.email)
    } catch (error) {
      setFormError(getAuthErrorMessage(error))
    }
  }

  if (sentTo) {
    return (
      <AuthShell
        eyebrow="Password reset"
        title="Check your email"
        description="If an account exists for that address, a reset link is on its way."
        footer={
          <p>
            Remembered your password?{' '}
            <Link to="/login" className="font-semibold text-primary hover:underline">
              Back to login
            </Link>
          </p>
        }
      >
        <FormAlert tone="success" title={`Reset email sent to ${sentTo}`}>
          Open the link in the email to choose a new password. The link expires after a short
          time, and can only be used once.
        </FormAlert>

        <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
          Nothing in your inbox? Check spam, or wait a minute and request another link.
        </p>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      eyebrow="Password reset"
      title="Reset your password"
      description="Enter the email address linked to your RideLocal account."
      footer={
        <p>
          Remembered your password?{' '}
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Back to login
          </Link>
        </p>
      }
    >
      <SupabaseSetupNotice />

      {formError && (
        <FormAlert tone="error" className="mb-5">
          {formError}
        </FormAlert>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        <AuthField
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          disabled={!isConfigured}
          error={errors.email?.message}
          {...register('email')}
        />

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={!isConfigured}
          loading={isSubmitting}
        >
          {isSubmitting ? 'Sending reset link…' : 'Send reset link'}
        </Button>
      </form>
    </AuthShell>
  )
}
