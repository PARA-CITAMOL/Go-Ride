import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { supabaseConfig } from './config'

export const isSupabaseConfigured = supabaseConfig.isConfigured

export const supabase: SupabaseClient | null = supabaseConfig.isConfigured
  ? createClient(supabaseConfig.url, supabaseConfig.publishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null

export class SupabaseNotConfiguredError extends Error {
  constructor() {
    super(supabaseConfig.setupMessage)
    this.name = 'SupabaseNotConfiguredError'
  }
}

export function requireSupabase(): SupabaseClient {
  if (!supabase) throw new SupabaseNotConfiguredError()
  return supabase
}
