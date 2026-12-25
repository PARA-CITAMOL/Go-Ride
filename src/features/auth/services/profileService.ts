import type { User } from '@supabase/supabase-js'
import { requireSupabase } from '@/lib/supabase/client'
import { toProfile } from '../lib/mappers'
import type { Profile, ProfileRow } from '../types'

export interface ProfileUpdateInput {
  fullName: string
  phone: string | null
  avatarUrl?: string | null
}

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await requireSupabase()
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()

  if (error) throw error
  return data ? toProfile(data as ProfileRow) : null
}

export async function ensureProfile(user: User): Promise<Profile> {
  const existing = await fetchProfile(user.id)
  if (existing) return existing

  const metadata = (user.user_metadata ?? {}) as Record<string, unknown>
  const fullName = typeof metadata.full_name === 'string' ? metadata.full_name.slice(0, 120) : ''
  const phone = typeof metadata.phone === 'string' ? metadata.phone.slice(0, 32) : null

  const { data, error } = await requireSupabase()
    .from('profiles')
    .insert({
      id: user.id,
      full_name: fullName,
      email: user.email ?? '',
      phone,
      role: 'customer',
    })
    .select('*')
    .single()

  if (error) {
    if (error.code === '23505') {
      const retried = await fetchProfile(user.id)
      if (retried) return retried
    }
    throw error
  }

  return toProfile(data as ProfileRow)
}

export async function updateProfile(userId: string, input: ProfileUpdateInput) {
  const patch: Record<string, unknown> = {
    full_name: input.fullName.trim(),
    phone: input.phone?.trim() || null,
  }
  if (input.avatarUrl !== undefined) {
    patch.avatar_url = input.avatarUrl
  }

  const { data, error } = await requireSupabase()
    .from('profiles')
    .update(patch)
    .eq('id', userId)
    .select('*')
    .single()

  if (error) throw error
  return toProfile(data as ProfileRow)
}
