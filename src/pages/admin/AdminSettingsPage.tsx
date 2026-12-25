import { zodResolver } from '@hookform/resolvers/zod'
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  Globe2,
  KeyRound,
  LogOut,
  MonitorSmartphone,
  ShieldCheck,
  Store,
  UserRound,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { PageHeading } from '@/components/common/PageHeading'
import { InfoNote } from '@/components/common/InfoNote'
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
  profileUpdateSchema,
  type PasswordChangeValues,
  type ProfileUpdateValues,
} from '@/features/auth/schemas/authSchemas'
import { changePassword } from '@/features/auth/services/authService'
import { updateProfile } from '@/features/auth/services/profileService'
import { CURRENCY_SYMBOL, TIMEZONE } from '@/features/bookings/lib/bookingLabels'
import { site } from '@/lib/constants'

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

export default function AdminSettingsPage() {
  const { profile, session, signOut, refresh } = useAuth()
  const { toast } = useToast()
  const [formError, setFormError] = useState<string | null>(null)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState<string | null>(null)

  const {
    register: registerProfile,
    handleSubmit: handleProfileSubmit,
    reset: resetProfile,
    formState: { errors: profileErrors, isSubmitting: isSavingProfile },
  } = useForm<ProfileUpdateValues>({
    resolver: zodResolver(profileUpdateSchema),
    defaultValues: {
      fullName: profile?.fullName ?? '',
      phone: profile?.phone ?? '',
    },
  })

  useEffect(() => {
    resetProfile({
      fullName: profile?.fullName ?? '',
      phone: profile?.phone ?? '',
    })
  }, [profile, resetProfile])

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
  const emailVerified = Boolean(session?.user.email_confirmed_at)

  async function onSaveProfile(values: ProfileUpdateValues) {
    setProfileError(null)
    try {
      await updateProfile(account.id, {
        fullName: values.fullName,
        phone: values.phone || null,
      })
      await refresh()
      toast('Profile updated', {
        tone: 'success',
        description: 'Your name and phone are saved to your admin account.',
      })
    } catch (error) {
      setProfileError(getAuthErrorMessage(error))
    }
  }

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

  return (
    <div>
      <PageHeading
        size="compact"
        eyebrow="Settings"
        title="Admin settings"
        description="Your admin account details, password and session, plus the platform values that currently apply to every booking."
      />

      <div className="mt-8 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-4">
          <Card className="p-6 shadow-soft">
            <h2 className="text-sm font-semibold">Admin account</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted-foreground">Full name</dt>
                <dd className="text-right font-medium">
                  {account.fullName || 'Not set — add it below'}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted-foreground">Email</dt>
                <dd className="flex flex-wrap items-center justify-end gap-2 text-right font-medium">
                  <span className="truncate">{account.email}</span>
                  <Badge variant={emailVerified ? 'sand' : 'outline'}>
                    {emailVerified ? 'Verified' : 'Not verified'}
                  </Badge>
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted-foreground">Platform role</dt>
                <dd className="text-right font-medium">Administrator</dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted-foreground">Profile created</dt>
                <dd className="text-right font-medium">{formatDateTime(account.createdAt)}</dd>
              </div>
            </dl>
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
              Admin access is tied to your account role and can’t be changed from this screen.
            </p>
          </Card>

          <Card className="p-6 shadow-soft">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <BellRing className="size-4 text-accent" aria-hidden="true" />
              Notification preferences
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Choose which platform review and account updates reach your bell. Security decisions
              are always delivered.
            </p>
            <Link
              to="/admin/notifications"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
            >
              Manage notification preferences
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Card>

          <Card className="p-6 shadow-soft">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <UserRound className="size-4 text-accent" aria-hidden="true" />
              Profile details
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              This is your own profile row. The name appears in the admin sidebar and on activity
              you review, and it can be updated at any time.
            </p>

            {profileError && (
              <FormAlert tone="error" className="mt-4">
                {profileError}
              </FormAlert>
            )}

            <form
              onSubmit={handleProfileSubmit(onSaveProfile)}
              noValidate
              className="mt-5 space-y-5"
            >
              <AuthField
                label="Full name"
                autoComplete="name"
                placeholder="Your full name"
                error={profileErrors.fullName?.message}
                {...registerProfile('fullName')}
              />
              <AuthField
                label="Phone number"
                type="tel"
                autoComplete="tel"
                placeholder="Optional contact number"
                error={profileErrors.phone?.message}
                {...registerProfile('phone')}
              />
              <Button type="submit" loading={isSavingProfile}>
                {isSavingProfile ? 'Saving…' : 'Save profile'}
              </Button>
            </form>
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

          <Card className="p-6 shadow-soft">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Globe2 className="size-4 text-accent" aria-hidden="true" />
              Platform configuration
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              These values are applied by the app today. There is no settings table, so they are
              read-only here and change through a code deployment rather than a toggle.
            </p>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted-foreground">Platform name</dt>
                <dd className="text-right font-medium">{site.name}</dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted-foreground">Marketplace currency</dt>
                <dd className="text-right font-medium">
                  BDT ({CURRENCY_SYMBOL})
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted-foreground">Booking timezone</dt>
                <dd className="text-right font-medium">{TIMEZONE}</dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted-foreground">Customer booking hours</dt>
                <dd className="text-right font-medium">6:00–22:00 local time</dd>
              </div>
            </dl>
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
                <dd className="max-w-[60%] truncate text-right font-medium">{account.email}</dd>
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
              Security model
            </h2>
            <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-muted-foreground">
              <li className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 size-3.5 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
                Admin pages and admin actions are protected by your account role.
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 size-3.5 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
                Signing in never loads a service-role key or any secret into the browser.
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 size-3.5 shrink-0 text-emerald-600"
                  aria-hidden="true"
                />
                Customers and shop owners can’t read admin data or perform moderation actions.
              </li>
            </ul>
          </Card>

          <Card className="border-border bg-sand/35 p-5 shadow-none">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Store className="size-4 text-primary" aria-hidden="true" />
              Moderation scope
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Admins review shop applications and vehicle listings, and monitor bookings read-only.
              Shop and vehicle workflows stay with their owners, so moderation here never rewrites
              prices or booking statuses.
            </p>
          </Card>
        </div>
      </div>

      <InfoNote className="mt-6">
        These settings apply to your own admin account.
      </InfoNote>
    </div>
  )
}
