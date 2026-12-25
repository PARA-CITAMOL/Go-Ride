import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { AuthField } from '@/features/auth/components/AuthField'
import { AuthShell } from '@/features/auth/components/AuthShell'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { PasswordField } from '@/features/auth/components/PasswordField'
import { SupabaseSetupNotice } from '@/features/auth/components/SupabaseSetupNotice'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import { loginSchema, type LoginValues } from '@/features/auth/schemas/authSchemas'
import { signInWithPassword } from '@/features/auth/services/authService'
import { getPostAuthDestination } from '@/features/auth/services/postAuthService'

export default function LoginPage() {
  const { isConfigured } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })

  async function onSubmit(values: LoginValues) {
    setFormError(null)

    try {
      const data = await signInWithPassword({
        email: values.email,
        password: values.password,
      })

      if (!data.user) {
        setFormError('Sign-in did not return an account. Please try again.')
        return
      }

      const destination = await getPostAuthDestination(data.user.id)
      const requested = searchParams.get('redirect')
      const safeRedirect =
        requested && requested.startsWith('/') && !requested.startsWith('//')
          ? requested
          : null
      navigate(safeRedirect ?? destination, { replace: true })
    } catch (error) {
      setFormError(getAuthErrorMessage(error))
    }
  }

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Log in to RideLocal"
      description="Sign in to manage your bookings or run your rental shop."
      footer={
        <div className="space-y-2">
          <p>
            New to RideLocal?{' '}
            <Link to="/register" className="font-semibold text-primary hover:underline">
              Create an account
            </Link>
          </p>
          <p>
            Run a rental shop?{' '}
            <Link to="/register/partner" className="font-semibold text-primary hover:underline">
              Apply as a partner
            </Link>
          </p>
        </div>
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

        <PasswordField
          label="Password"
          autoComplete="current-password"
          placeholder="Your password"
          disabled={!isConfigured}
          error={errors.password?.message}
          {...register('password')}
        />

        <div className="flex justify-end">
          <Link
            to="/forgot-password"
            className="text-xs font-semibold text-primary hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <Button
          type="submit"
          size="lg"
          className="w-full"
          disabled={!isConfigured}
          loading={isSubmitting}
        >
          {isSubmitting ? 'Signing in…' : 'Log in'}
        </Button>
      </form>
    </AuthShell>
  )
}
