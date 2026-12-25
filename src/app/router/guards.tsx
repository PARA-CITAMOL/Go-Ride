import { useState } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { PageLoader } from '@/components/common/PageLoader'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import { resolvePostAuthPath } from '@/features/auth/lib/roleRouting'

function FullPageLoader() {
  return (
    <div className="grid min-h-svh place-items-center bg-background">
      <PageLoader />
    </div>
  )
}

function AuthProfileFallback() {
  const { error, refresh, signOut } = useAuth()
  const [busy, setBusy] = useState<'retry' | 'signout' | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  async function handleRetry() {
    setBusy('retry')
    setActionError(null)
    try {
      await refresh()
    } catch (retryError) {
      setActionError(getAuthErrorMessage(retryError))
    } finally {
      setBusy(null)
    }
  }

  async function handleSignOut() {
    setBusy('signout')
    setActionError(null)
    try {
      await signOut()
    } catch (signOutError) {
      setActionError(getAuthErrorMessage(signOutError))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="grid min-h-svh place-items-center bg-background px-5 py-12">
      <Card className="w-full max-w-md p-8 text-center shadow-soft">
        <h1 className="text-lg font-semibold">We couldn&apos;t load your account</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {error ?? 'Your profile could not be loaded.'}
        </p>
        {actionError && (
          <p role="alert" className="mt-3 text-xs font-medium text-red-600">
            {actionError}
          </p>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button onClick={handleRetry} disabled={busy !== null}>
            {busy === 'retry' ? 'Retrying…' : 'Try again'}
          </Button>
          <Button variant="outline" onClick={handleSignOut} disabled={busy !== null}>
            {busy === 'signout' ? 'Signing out…' : 'Sign out'}
          </Button>
        </div>
      </Card>
    </div>
  )
}

export function GuestOnly() {
  const { isInitializing, session, profile, shops, error } = useAuth()

  if (isInitializing) return <FullPageLoader />
  if (session && !profile) {
    return error ? <AuthProfileFallback /> : <FullPageLoader />
  }
  if (session && profile) {
    return <Navigate to={resolvePostAuthPath(profile, shops)} replace />
  }

  return <Outlet />
}

export function CustomerArea() {
  const { isInitializing, isSyncing, session, profile, shops, error } = useAuth()

  if (isInitializing) return <FullPageLoader />
  if (!session) return <Navigate to="/login" replace />
  if (!profile) {
    return error ? <AuthProfileFallback /> : <FullPageLoader />
  }

  if (profile.role === 'admin') return <Navigate to="/admin" replace />

  if (isSyncing && shops.length === 0 && profile.role === 'shop_owner') {
    return <FullPageLoader />
  }

  if (profile.role === 'shop_owner') {
    return <Navigate to={resolvePostAuthPath(profile, shops)} replace />
  }

  const hasApprovedShop = shops.some(
    (access) => access.shop.verificationStatus === 'approved',
  )
  if (hasApprovedShop) return <Navigate to="/shop/dashboard" replace />

  return <Outlet />
}

export function ShopArea() {
  const { isInitializing, isSyncing, session, profile, shops, error } = useAuth()

  if (isInitializing) return <FullPageLoader />
  if (!session) return <Navigate to="/login" replace />
  if (!profile) {
    return error ? <AuthProfileFallback /> : <FullPageLoader />
  }

  if (profile.role === 'admin') return <Navigate to="/admin" replace />

  if (isSyncing && shops.length === 0 && profile.role === 'shop_owner') {
    return <FullPageLoader />
  }

  if (shops.length > 0 || profile.role === 'shop_owner') return <Outlet />

  return <Navigate to="/dashboard" replace />
}

export function ApprovedShopGate() {
  const { shops } = useAuth()
  const hasApprovedShop = shops.some(
    (access) => access.shop.verificationStatus === 'approved',
  )

  if (!hasApprovedShop) return <Navigate to="/shop/dashboard" replace />

  return <Outlet />
}

export function ShopStatusGate() {
  const { isInitializing, isSyncing, session, profile, shops, error } = useAuth()

  if (isInitializing) return <FullPageLoader />
  if (!session) return <Navigate to="/login" replace />
  if (!profile) {
    return error ? <AuthProfileFallback /> : <FullPageLoader />
  }

  if (profile.role === 'admin') return <Navigate to="/admin" replace />

  const hasApprovedShop = shops.some(
    (access) => access.shop.verificationStatus === 'approved',
  )
  if (hasApprovedShop) return <Navigate to="/shop/dashboard" replace />

  if (isSyncing && shops.length === 0 && profile.role === 'shop_owner') {
    return <FullPageLoader />
  }

  return <Outlet />
}

export function AdminArea() {
  const { isInitializing, session, profile, shops, error } = useAuth()

  if (isInitializing) return <FullPageLoader />
  if (!session) return <Navigate to="/login" replace />
  if (!profile) {
    return error ? <AuthProfileFallback /> : <FullPageLoader />
  }

  if (profile.role !== 'admin') {
    return <Navigate to={resolvePostAuthPath(profile, shops)} replace />
  }

  return <Outlet />
}
