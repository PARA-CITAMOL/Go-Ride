import { zodResolver } from '@hookform/resolvers/zod'
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  KeyRound,
  LogOut,
  Mail,
  MonitorSmartphone,
  ShieldCheck,
} from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { PageHeading } from '@/components/common/PageHeading'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useToast } from '@/components/ui/toast'
import { AuthField } from '@/features/auth/components/AuthField'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import {
  passwordChangeSchema,
  type PasswordChangeValues,
} from '@/features/auth/schemas/authSchemas'
import { changePassword } from '@/features/auth/services/authService'

const roleLabels = {
  customer: 'Customer',
  shop_owner: 'Shop owner',
  admin: 'Platform admin',
} as const

function formatDateTime(value: string | null | undefined) {
  if (!value) return 'Not available'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Not available'
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function formatUnixSeconds(value: number | undefined) {
  if (!value) return 'Not available'
  return formatDateTime(new Date(value * 1000).toISOString())
}

export default function CustomerSettingsPage() {
  const { profile, session, signOut } = useAuth()
  const { toast } = useToast()
  const [formError, setFormError] = useState<string | null>(null)
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordChangeValues>({
    resolver: zodResolver(passwordChangeSchema),
    defaultValues: {
      currentPassword: '',
      password: '',
      confirmPassword: '',
    },
  })

  if (!profile) return null

  const account = profile

  async function onChangePassword(values: PasswordChangeValues) {
    setFormError(null)

    try {
      await changePassword(account.email, values.currentPassword, values.password)
      reset()
      toast('Password updated', {
        tone: 'success',
        description: 'Use your new password the next time you sign in.',
      })
    } catch (error) {
      setFormError(getAuthErrorMessage(error))
    }
  }

  async function handleSignOut() {
    setSigningOut(true)
    setSignOutError(null)
    try {
      await signOut()
    } catch (error) {
      setSignOutError(getAuthErrorMessage(error))
      setSigningOut(false)
    }
  }

  const emailVerified = Boolean(session?.user.email_confirmed_at)

  return (
    <div>
      <PageHeading
        size="compact"
        eyebrow="Account"
        title="Account settings"
        description="Review your account details, change your password, and manage the current session."
      />

      <div className="mt-8 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-4">
          <Card className="p-6 shadow-soft">
            <h2 className="text-sm font-semibold">Account details</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted-foreground">Full name</dt>
                <dd className="text-right font-medium">{profile.fullName || 'Not set'}</dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted-foreground">Account type</dt>
                <dd className="text-right font-medium">{roleLabels[profile.role]}</dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted-foreground">Phone</dt>
                <dd className="text-right font-medium">
                  {profile.phone?.trim() ? profile.phone : 'Not provided'}
                </dd>
              </div>
            </dl>
            <Link
              to="/dashboard/profile"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
            >
              Edit profile details
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Card>

          <Card className="p-6 shadow-soft">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <BellRing className="size-4 text-accent" aria-hidden="true" />
              Notification preferences
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Choose which booking, platform and promotional updates reach your bell. Account and
              security notices are always delivered.
            </p>
            <Link
              to="/dashboard/notifications"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
            >
              Manage notification preferences
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Card>

          <Card className="p-6 shadow-soft">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Mail className="size-4 text-accent" aria-hidden="true" />
              Email address
            </h2>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium">{profile.email}</span>
              <Badge variant={emailVerified ? 'sand' : 'outline'}>
                {emailVerified ? 'Verified' : 'Not verified'}
              </Badge>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Your email is your login and the address used for password reset links. It can’t be
              changed from account settings in this release.
            </p>
          </Card>

          <Card className="p-6 shadow-soft">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <KeyRound className="size-4 text-accent" aria-hidden="true" />
              Change password
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Confirm your current password, then choose a new one with at least 8 characters.
            </p>

            {formError && (
              <FormAlert tone="error" className="mt-4">
                {formError}
              </FormAlert>
            )}

            <form onSubmit={handleSubmit(onChangePassword)} noValidate className="mt-5 space-y-5">
              <AuthField
                label="Current password"
                type="password"
                autoComplete="current-password"
                placeholder="Your current password"
                error={errors.currentPassword?.message}
                {...register('currentPassword')}
              />

              <AuthField
                label="New password"
                type="password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                error={errors.password?.message}
                {...register('password')}
              />

              <AuthField
                label="Confirm new password"
                type="password"
                autoComplete="new-password"
                placeholder="Repeat your new password"
                error={errors.confirmPassword?.message}
                {...register('confirmPassword')}
              />

              <Button type="submit" loading={isSubmitting}>
                {isSubmitting ? 'Updating…' : 'Update password'}
              </Button>
            </form>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <MonitorSmartphone className="size-4 text-accent" aria-hidden="true" />
              Current session
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted-foreground">Signed in as</dt>
                <dd className="max-w-[60%] truncate text-right font-medium">{profile.email}</dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted-foreground">Last sign-in</dt>
                <dd className="text-right font-medium">
                  {formatDateTime(session?.user.last_sign_in_at)}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted-foreground">Session expires</dt>
                <dd className="text-right font-medium">
                  {formatUnixSeconds(session?.expires_at)}
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              You’re signed in on this device. Your session refreshes automatically until it
              expires or you sign out.
            </p>
            {signOutError && (
              <p role="alert" className="mt-3 text-xs font-medium text-red-700">
                {signOutError}
              </p>
            )}
            <Button
              type="button"
              variant="outline"
              className="mt-4 w-full"
              loading={signingOut}
              onClick={handleSignOut}
            >
              <LogOut aria-hidden="true" />
              {signingOut ? 'Signing out…' : 'Sign out'}
            </Button>
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="size-4 text-accent" aria-hidden="true" />
              Security
            </h2>
            <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-muted-foreground">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                Passwords are stored securely and are never visible to shops or other users.
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                Your role and email can only change through secure account controls.
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                Booking and profile data are only shared with the people involved.
              </li>
            </ul>
          </Card>

          <Card className="border-border bg-sand/35 p-5 shadow-none">
            <p className="text-sm font-semibold">Account deletion</p>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Self-service account deletion isn’t available in this release. If you need your
              account removed, contact support so it can be handled securely.
            </p>
            <Link
              to="/contact"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
            >
              Contact support
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Card>
        </div>
      </div>
    </div>
  )
}
