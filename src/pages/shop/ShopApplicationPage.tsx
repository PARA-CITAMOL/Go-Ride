import {
  CheckCircle2,
  Clock3,
  LogOut,
  ShieldAlert,
  Store,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { EmptyStateCard } from '@/components/common/EmptyStateCard'
import { PageHeading } from '@/components/common/PageHeading'
import { InfoNote } from '@/components/common/InfoNote'
import { Reveal } from '@/components/common/Reveal'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useToast } from '@/components/ui/toast'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { ShopStatusBadge } from '@/features/auth/components/ShopStatusBadge'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import { resubmitShopApplication } from '@/features/auth/services/shopService'

function formatTimestamp(value: string | null) {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

export default function ShopApplicationPage() {
  const { shops, profile, applicationError, refresh, signOut } = useAuth()
  const navigate = useNavigate()
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [resubmitting, setResubmitting] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  const shop = shops[0]?.shop ?? null
  const status = shop?.verificationStatus ?? null

  async function handleSignOut() {
    setBusy(true)
    setActionError(null)
    try {
      await signOut()
    } catch (error) {
      setActionError(getAuthErrorMessage(error))
      setBusy(false)
    }
  }

  async function handleSignOutAndApply() {
    setBusy(true)
    setActionError(null)
    try {
      await signOut()
      navigate('/register/partner', { replace: true })
    } catch (error) {
      setActionError(getAuthErrorMessage(error))
      setBusy(false)
    }
  }

  async function handleResubmit() {
    if (!shop) return
    setResubmitting(true)
    setActionError(null)
    try {
      await resubmitShopApplication(shop.id)
      await refresh()
      setConfirmOpen(false)
      toast('Application resubmitted', {
        tone: 'success',
        description: 'A RideLocal admin will review your shop again.',
      })
    } catch (error) {
      const message = getAuthErrorMessage(error)
      setActionError(message)
      toast('Could not resubmit application', { tone: 'error', description: message })
    } finally {
      setResubmitting(false)
    }
  }

  if (!shop) {
    return (
      <div className="shell py-12 sm:py-16">
        <div className="mx-auto max-w-3xl">
          <Reveal>
            <PageHeading
              size="compact"
              eyebrow="Rental partner"
              title="Shop application status"
              description="This page tracks verification for rental shop partners."
            />
          </Reveal>

          <div className="mt-8">
            <EmptyStateCard
              icon={Store}
              title="No shop application found"
              description={
                profile?.role === 'shop_owner'
                  ? 'This account is marked as a shop owner but has no shop attached. Sign out and submit a partner application to create your shop profile.'
                  : 'Your account does not have a shop application yet. Partner applications are created from the partner registration screen, which sets up a separate shop account.'
              }
            >
              <Button onClick={handleSignOutAndApply} loading={busy}>
                Sign out and apply as a partner
              </Button>
              {profile?.role !== 'shop_owner' && (
                <Link to="/dashboard" className={buttonVariants({ variant: 'outline' })}>
                  Back to your account
                </Link>
              )}
            </EmptyStateCard>
          </div>

          {actionError && (
            <FormAlert tone="error" className="mt-6">
              {actionError}
            </FormAlert>
          )}

          <InfoNote className="mt-6">
            Your application is reviewed by a RideLocal admin before the shop workspace unlocks.
          </InfoNote>
        </div>
      </div>
    )
  }

  const isPending = status === 'pending'
  const isRejected = status === 'rejected'
  const isSuspended = status === 'suspended'

  return (
    <div className="shell py-12 sm:py-16">
      <div className="mx-auto max-w-3xl">
        <Reveal>
          <PageHeading
            size="compact"
            eyebrow="Rental partner"
            title={
              isPending
                ? 'Your shop is awaiting review'
                : isRejected
                  ? 'Application needs changes'
                  : 'Partner access paused'
            }
            description={`Signed in as ${profile?.email ?? 'your account'}. Shop tools unlock only after approval.`}
          />
        </Reveal>

        {applicationError && (
          <FormAlert tone="error" title="Application submission needs attention" className="mt-6">
            {applicationError}
          </FormAlert>
        )}

        {actionError && (
          <FormAlert tone="error" className="mt-6">
            {actionError}
          </FormAlert>
        )}

        <Card className="mt-8 p-6 shadow-soft sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <span className="relative grid size-12 shrink-0 place-items-center rounded-2xl bg-sand text-primary">
                {isPending && (
                  <span
                    className="absolute inset-0 animate-pulse-ring rounded-2xl"
                    aria-hidden="true"
                  />
                )}
                {isPending ? (
                  <Clock3 className="size-5" strokeWidth={1.7} aria-hidden="true" />
                ) : (
                  <ShieldAlert className="size-5" strokeWidth={1.7} aria-hidden="true" />
                )}
              </span>
              <div>
                <h2 className="text-lg font-semibold">{shop.name}</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {[shop.city, shop.region].filter(Boolean).join(', ') ||
                    shop.address ||
                    'No location provided'}
                </p>
              </div>
            </div>
            <ShopStatusBadge status={shop.verificationStatus} />
          </div>

          <dl className="mt-6 grid gap-4 border-t border-border pt-5 sm:grid-cols-2">
            <div>
              <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Application submitted
              </dt>
              <dd className="mt-1 text-sm font-medium">
                {formatTimestamp(shop.createdAt) ?? 'Unknown'}
              </dd>
            </div>
            <div>
              <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Last reviewed
              </dt>
              <dd className="mt-1 text-sm font-medium">
                {formatTimestamp(shop.reviewedAt) ?? 'Not reviewed yet'}
              </dd>
            </div>
            <div>
              <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Shop contact
              </dt>
              <dd className="mt-1 text-sm font-medium">
                {shop.phone ?? 'Not provided'}
                {shop.email ? ` · ${shop.email}` : ''}
              </dd>
            </div>
            <div>
              <dt className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Public shop page
              </dt>
              <dd className="mt-1 text-sm font-medium">
                {shop.verificationStatus === 'approved'
                  ? `/shops/${shop.slug}`
                  : 'Unlocks after approval'}
              </dd>
            </div>
          </dl>

          {isPending && (
            <>
              <p className="mt-6 text-sm leading-relaxed text-muted-foreground">
                The RideLocal team is checking your business details. You can keep exploring
                the marketplace with your customer account in the meantime.
              </p>
              <ol className="relative mt-5 space-y-3 before:absolute before:bottom-3 before:left-[13px] before:top-3 before:w-px before:bg-border">
                <li className="animate-fade-up flex items-start gap-3 text-sm">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-emerald-50">
                    <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />
                  </span>
                  <span className="pt-1">Application received</span>
                </li>
                <li
                  className="animate-fade-up flex items-start gap-3 text-sm"
                  style={{ animationDelay: '80ms' }}
                >
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-sand">
                    <Clock3 className="size-4 text-accent" aria-hidden="true" />
                  </span>
                  <span className="pt-1">Business details under review</span>
                </li>
                <li
                  className="animate-fade-up flex items-start gap-3 text-sm text-muted-foreground"
                  style={{ animationDelay: '160ms' }}
                >
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-sand/50">
                    <Store className="size-4" aria-hidden="true" />
                  </span>
                  <span className="pt-1">Shop tools unlock after approval</span>
                </li>
              </ol>
            </>
          )}

          {isRejected && (
            <div className="mt-6 rounded-2xl border border-red-200 bg-red-50/70 p-4">
              <p className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-red-700">
                Review notes
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-red-900">
                {shop.rejectionReason ||
                  'No specific reason was recorded. Update your shop details and resubmit, or contact support for details.'}
              </p>
            </div>
          )}

          {isSuspended && (
            <p className="mt-6 text-sm leading-relaxed text-muted-foreground">
              This shop&apos;s access to RideLocal is currently suspended. Contact the
              RideLocal team for details about restoring partner access.
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {isRejected && (
              <Button onClick={() => setConfirmOpen(true)} loading={resubmitting}>
                Resubmit for review
              </Button>
            )}
            <Link to="/shop/profile" className={buttonVariants({ variant: 'outline' })}>
              {isRejected ? 'Update shop details' : 'View shop profile'}
            </Link>
            <Link to="/shop/dashboard" className={buttonVariants({ variant: 'outline' })}>
              Shop overview
            </Link>
            <Button variant="ghost" onClick={handleSignOut} disabled={busy}>
              <LogOut className="size-4" aria-hidden="true" />
              {busy ? 'Signing out…' : 'Sign out'}
            </Button>
          </div>
        </Card>

        <InfoNote className="mt-6">
          Application decisions are made by RideLocal admins. Submitting or resubmitting never
          approves the shop automatically.
        </InfoNote>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Resubmit this application?"
        description="Make sure your shop profile is up to date. A RideLocal admin will review the application again — resubmitting does not approve the shop automatically."
        confirmLabel="Resubmit application"
        loading={resubmitting}
        onConfirm={() => void handleResubmit()}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  )
}
