import type { Session, User } from '@supabase/supabase-js'
import { createContext } from 'react'
import type { Profile, ShopAccess } from '../types'

export interface AuthContextValue {
  isConfigured: boolean
  setupMessage: string
  isInitializing: boolean
  isSyncing: boolean
  session: Session | null
  user: User | null
  profile: Profile | null
  shops: ShopAccess[]
  error: string | null
  applicationError: string | null
  refresh: () => Promise<void>
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)
