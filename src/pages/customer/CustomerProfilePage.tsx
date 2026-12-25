import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, Lock, Mail, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { PageHeading } from '@/components/common/PageHeading'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { useToast } from '@/components/ui/toast'
import { AuthField } from '@/features/auth/components/AuthField'
import { AvatarUploader } from '@/features/auth/components/AvatarUploader'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import {
  profileUpdateSchema,
  type ProfileUpdateValues,
} from '@/features/auth/schemas/authSchemas'
import { updateProfile } from '@/features/auth/services/profileService'

const roleLabels = {
  customer: 'Customer',
  shop_owner: 'Shop owner',
  admin: 'Platform admin',
} as const

function formatMonthYear(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Recently'
  return new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric' }).format(date)
}

function formatDateTime(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export default function CustomerProfilePage() {
  const { profile, refresh } = useAuth()
  const { toast } = useToast()
  const [formError, setFormError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ProfileUpdateValues>({
    resolver: zodResolver(profileUpdateSchema),
    defaultValues: {
      fullName: profile?.fullName ?? '',
      phone: profile?.phone ?? '',
    },
  })

  useEffect(() => {
    reset({
      fullName: profile?.fullName ?? '',
      phone: profile?.phone ?? '',
    })
  }, [profile, reset])

  if (!profile) return null

  const account = profile

  async function onSubmit(values: ProfileUpdateValues) {
    setFormError(null)

    try {
      await updateProfile(account.id, {
        fullName: values.fullName,
        phone: values.phone || null,
      })
      await refresh()
      toast('Profile updated', {
        tone: 'success',
        description: 'Your details are saved to your RideLocal account.',
      })
    } catch (error) {
      setFormError(getAuthErrorMessage(error))
    }
  }

  async function handleAvatarChange(url: string | null) {
    await updateProfile(account.id, {
      fullName: account.fullName,
      phone: account.phone,
      avatarUrl: url,
    })
    await refresh()
  }

  const phoneValue = profile.phone?.trim() ? profile.phone : 'Not provided yet'

  return (
    <div>
      <PageHeading
        size="compact"
        eyebrow="Profile"
        title="Your profile"
        description="Manage how you appear on RideLocal. These details are only visible to you and the shop you book with."
      />

      <div className="mt-8 grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <Card className="p-6 shadow-soft">
          <AvatarUploader
            userId={profile.id}
            name={profile.fullName}
            email={profile.email}
            value={profile.avatarUrl}
            disabled={isSubmitting}
            onChange={handleAvatarChange}
          />

          <div className="mt-5 flex flex-wrap gap-2 border-t border-border/70 pt-5">
            <Badge variant="sand">{roleLabels[profile.role]}</Badge>
            <Badge variant="outline">Member since {formatMonthYear(profile.createdAt)}</Badge>
          </div>

          {formError && (
            <FormAlert tone="error" className="mt-6">
              {formError}
            </FormAlert>
          )}

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-5">
            <AuthField
              label="Full name"
              autoComplete="name"
              placeholder="Your full name"
              error={errors.fullName?.message}
              {...register('fullName')}
            />

            <AuthField
              label="Phone number"
              type="tel"
              autoComplete="tel"
              placeholder="+880 1700 000000"
              hint="Optional — shared with shops only when you send a booking request."
              error={errors.phone?.message}
              {...register('phone')}
            />

            <div>
              <Label htmlFor="profile-email">Email address</Label>
              <div
                id="profile-email"
                className="mt-2 flex h-11 items-center gap-2 rounded-xl border border-input bg-muted/50 px-3.5 text-sm text-muted-foreground"
              >
                <Mail className="size-4 text-muted-foreground" aria-hidden="true" />
                <span className="truncate">{profile.email}</span>
              </div>
              <p className="mt-1.5 text-xs text-muted-foreground">
                Email is tied to your login and can’t be changed from this form.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
                {isSubmitting ? 'Saving…' : 'Save changes'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={!isDirty || isSubmitting}
                onClick={() => reset({ fullName: profile.fullName, phone: profile.phone ?? '' })}
              >
                Cancel
              </Button>
              {!isDirty && (
                <span className="text-xs text-muted-foreground">No unsaved changes.</span>
              )}
            </div>
          </form>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <h2 className="text-sm font-semibold">Account summary</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted-foreground">Account type</dt>
                <dd className="text-right font-medium">{roleLabels[profile.role]}</dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted-foreground">Phone</dt>
                <dd className="text-right font-medium">{phoneValue}</dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted-foreground">Joined</dt>
                <dd className="text-right font-medium">{formatMonthYear(profile.createdAt)}</dd>
              </div>
              <div className="flex items-start justify-between gap-4">
                <dt className="text-muted-foreground">Profile last updated</dt>
                <dd className="text-right font-medium">{formatDateTime(profile.updatedAt)}</dd>
              </div>
            </dl>
            <p className="mt-4 flex items-start gap-2 border-t border-border/70 pt-4 text-xs leading-relaxed text-muted-foreground">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary/60" aria-hidden="true" />
              Only you can see or edit this profile. Database row-level security enforces it, not
              just this page.
            </p>
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold">
              <Lock className="size-4 text-accent" aria-hidden="true" />
              Password &amp; sessions
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Change your password, review your current session, or sign out from your account
              settings page.
            </p>
            <Link
              to="/dashboard/settings"
              className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline"
            >
              Open account settings
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </Card>
        </div>
      </div>
    </div>
  )
}
