import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { supabase } from '@/lib/supabase/client'
import { supabaseConfig } from '@/lib/supabase/config'
import { queryClient } from '@/app/providers/queryClient'
import { AuthContext } from './auth-context'
import type { AuthContextValue } from './auth-context'
import { getAuthErrorMessage } from '../lib/authErrors'
import { signOut as signOutRequest } from '../services/authService'
import { ensureProfile } from '../services/profileService'
import {
  fetchMyShopAccess,
  processPendingShopApplication,
} from '../services/shopService'
import type { Profile, ShopAccess } from '../types'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isInitializing, setIsInitializing] = useState(Boolean(supabase))
  const [isSyncing, setIsSyncing] = useState(false)
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<AuthContextValue['user']>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [shops, setShops] = useState<ShopAccess[]>([])
  const [error, setError] = useState<string | null>(null)
  const [applicationError, setApplicationError] = useState<string | null>(null)

  const clearState = useCallback(() => {
    setSession(null)
    setUser(null)
    setProfile(null)
    setShops([])
    setError(null)
    setApplicationError(null)
    setIsInitializing(false)
    setIsSyncing(false)
    queryClient.clear()
  }, [])

  const loadSession = useCallback(
    async (nextSession: Session | null, isActive: () => boolean) => {
      if (!nextSession?.user) {
        clearState()
        return
      }

      const authUser = nextSession.user
      setSession(nextSession)
      setUser(authUser)
      setIsSyncing(true)

      try {
        const nextProfile = await ensureProfile(authUser)
        let nextShops = await fetchMyShopAccess(authUser.id)
        let pendingApplicationError: string | null = null

        if (nextProfile.role === 'customer' && nextShops.length === 0) {
          try {
            const created = await processPendingShopApplication(
              authUser,
              nextProfile,
              nextShops,
            )
            if (created) {
              nextShops = await fetchMyShopAccess(authUser.id)
            }
          } catch (applicationFailure) {
            pendingApplicationError = getAuthErrorMessage(applicationFailure)
          }
        }

        if (!isActive()) return
        setProfile(nextProfile)
        setShops(nextShops)
        setError(null)
        setApplicationError(pendingApplicationError)
      } catch (loadFailure) {
        if (!isActive()) return
        setError(getAuthErrorMessage(loadFailure))
      } finally {
        if (isActive()) {
          setIsInitializing(false)
          setIsSyncing(false)
        }
      }
    },
    [clearState],
  )

  useEffect(() => {
    if (!supabase) return

    const client = supabase
    let active = true
    const isActive = () => active

    void client.auth.getSession().then(({ data, error: sessionError }) => {
      if (!active) return
      if (sessionError) {
        setError(getAuthErrorMessage(sessionError))
        setIsInitializing(false)
        return
      }
      void loadSession(data.session, isActive)
    })

    const { data } = client.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return

      if (event === 'SIGNED_OUT') {
        clearState()
        return
      }

      if (!nextSession?.user) return

      setSession(nextSession)
      setUser(nextSession.user)
      window.setTimeout(() => {
        if (active) void loadSession(nextSession, isActive)
      }, 0)
    })

    return () => {
      active = false
      data.subscription.unsubscribe()
    }
  }, [clearState, loadSession])

  const refresh = useCallback(async () => {
    if (!supabase) return

    setIsInitializing(true)
    const { data, error: sessionError } = await supabase.auth.getSession()

    if (sessionError) {
      setError(getAuthErrorMessage(sessionError))
      setIsInitializing(false)
      return
    }

    await loadSession(data.session, () => true)
  }, [loadSession])

  const signOut = useCallback(async () => {
    await signOutRequest()
    clearState()
  }, [clearState])

  const value = useMemo<AuthContextValue>(
    () => ({
      isConfigured: Boolean(supabase),
      setupMessage: supabaseConfig.setupMessage,
      isInitializing,
      isSyncing,
      session,
      user,
      profile,
      shops,
      error,
      applicationError,
      refresh,
      signOut,
    }),
    [
      applicationError,
      error,
      isInitializing,
      isSyncing,
      profile,
      refresh,
      session,
      shops,
      signOut,
      user,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
