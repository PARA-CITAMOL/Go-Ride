import { BellRing, CheckCircle2, Mail, Megaphone, ShieldAlert, Store } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useToast } from '@/components/ui/toast'
import { useAuth } from '@/features/auth/hooks/useAuth'
import {
  useNotificationPreferences,
  useSaveNotificationPreferences,
} from '../hooks/useNotifications'
import type { NotificationPreferences, NotificationPreferencesInput } from '../types'
import { cn } from '@/lib/utils'

interface ToggleRowProps {
  id: string
  label: string
  description: string
  icon: typeof Mail
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}

function ToggleRow({
  id,
  label,
  description,
  icon: Icon,
  checked,
  disabled,
  onChange,
}: ToggleRowProps) {
  return (
    <div
      className={cn(
        'flex items-start justify-between gap-4 py-3',
        disabled && 'opacity-55',
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-sand text-primary">
          <Icon className="size-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p id={`${id}-label`} className="text-sm font-medium text-foreground">
            {label}
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</p>
        </div>
      </div>
      <button
        type="button"
        id={id}
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-label`}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative mt-1 inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:cursor-not-allowed',
          checked ? 'border-accent bg-accent' : 'border-border bg-muted',
        )}
      >
        <span
          aria-hidden="true"
          className={cn(
            'size-3.5 rounded-full bg-white shadow-sm transition-transform',
            checked ? 'translate-x-[1.15rem]' : 'translate-x-[0.15rem]',
          )}
        />
      </button>
    </div>
  )
}

function toInput(preferences: NotificationPreferences): NotificationPreferencesInput {
  return {
    inAppEnabled: preferences.inAppEnabled,
    emailEnabled: preferences.emailEnabled,
    bookingUpdates: preferences.bookingUpdates,
    shopUpdates: preferences.shopUpdates,
    platformUpdates: preferences.platformUpdates,
    marketingUpdates: preferences.marketingUpdates,
  }
}

export function NotificationPreferencesCard() {
  const { user } = useAuth()
  const { toast } = useToast()
  const preferencesQuery = useNotificationPreferences(user?.id ?? null)
  const savePreferences = useSaveNotificationPreferences(user?.id ?? null)
  const [draft, setDraft] = useState<NotificationPreferencesInput | null>(null)

  if (!user) return null

  const saved = preferencesQuery.data
  const values = draft ?? (saved ? toInput(saved) : null)

  function update(key: keyof NotificationPreferencesInput, checked: boolean) {
    if (!values) return
    setDraft({ ...values, [key]: checked })
  }

  const dirty =
    values && saved
      ? (Object.keys(values) as (keyof NotificationPreferencesInput)[]).some(
          (key) => values[key] !== saved[key],
        )
      : false

  async function handleSave() {
    if (!values) return
    try {
      const result = await savePreferences.mutateAsync(values)
      setDraft(null)
      toast('Notification preferences saved', {
        tone: 'success',
        description: result.inAppEnabled
          ? 'New updates will follow these choices.'
          : 'In-app notifications are paused until you turn them back on.',
      })
    } catch {
      toast('Could not save preferences', {
        tone: 'error',
        description: 'Your previous settings are unchanged. Please try again.',
      })
    }
  }

  return (
    <Card className="p-6 shadow-soft">
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <BellRing className="size-4 text-accent" aria-hidden="true" />
        Notification preferences
      </h2>
      <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
        Choose what reaches your notification bell and inbox. Saving stores the choice on your
        account.
      </p>

      {preferencesQuery.isPending && (
        <p className="mt-4 text-xs text-muted-foreground">Loading preferences…</p>
      )}

      {preferencesQuery.isError && (
        <p className="mt-4 text-xs font-medium text-red-700" role="alert">
          Could not load your preferences. Reload the page to try again.
        </p>
      )}

      {values && (
        <>
          <div className="mt-3 divide-y divide-border/70">
            <ToggleRow
              id="notify-in-app"
              label="In-app notifications"
              description="Show updates in the bell and the notification centre."
              icon={BellRing}
              checked={values.inAppEnabled}
              onChange={(checked) => update('inAppEnabled', checked)}
            />
            <ToggleRow
              id="notify-email"
              label="Email updates"
              description="Saved for later. Email updates are coming soon, so no email is sent yet."
              icon={Mail}
              checked={values.emailEnabled}
              onChange={(checked) => update('emailEnabled', checked)}
            />
            <ToggleRow
              id="notify-booking"
              label="Booking updates"
              description="New requests, confirmations, declines, cancellations and payment changes."
              icon={CheckCircle2}
              checked={values.bookingUpdates}
              disabled={!values.inAppEnabled}
              onChange={(checked) => update('bookingUpdates', checked)}
            />
            <ToggleRow
              id="notify-platform"
              label="Platform and security updates"
              description="Application reviews, listing decisions and account notices."
              icon={ShieldAlert}
              checked={values.platformUpdates}
              disabled={!values.inAppEnabled}
              onChange={(checked) => update('platformUpdates', checked)}
            />
            <ToggleRow
              id="notify-shop"
              label="Shop workspace updates"
              description="Listing and shop changes for shops you manage."
              icon={Store}
              checked={values.shopUpdates}
              disabled={!values.inAppEnabled}
              onChange={(checked) => update('shopUpdates', checked)}
            />
            <ToggleRow
              id="notify-marketing"
              label="Promotional offers"
              description="Offers and seasonal announcements. Off by default."
              icon={Megaphone}
              checked={values.marketingUpdates}
              disabled={!values.inAppEnabled}
              onChange={(checked) => update('marketingUpdates', checked)}
            />
          </div>

          <p className="mt-3 rounded-xl border border-border bg-sand/35 px-3 py-2 text-[0.7rem] leading-relaxed text-muted-foreground">
            Shop approval, shop suspension and account security notices are always delivered and
            can’t be turned off.
          </p>

          <div className="mt-4 flex items-center gap-3">
            <Button onClick={handleSave} loading={savePreferences.isPending} disabled={!dirty}>
              {savePreferences.isPending ? 'Saving…' : 'Save preferences'}
            </Button>
            {dirty && (
              <button
                type="button"
                onClick={() => setDraft(null)}
                className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                Discard changes
              </button>
            )}
            {!dirty && saved && (
              <span className="text-[0.7rem] text-muted-foreground">All changes saved</span>
            )}
          </div>
        </>
      )}
    </Card>
  )
}
