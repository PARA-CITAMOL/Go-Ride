import { requireSupabase } from '@/lib/supabase/client'
import type { CustomerRegisterValues, PartnerRegisterValues } from '../schemas/authSchemas'

export interface SignInInput {
  email: string
  password: string
}

function absoluteUrl(path: string) {
  return `${window.location.origin}${path}`
}

export async function signInWithPassword(input: SignInInput) {
  const { data, error } = await requireSupabase().auth.signInWithPassword({
    email: input.email,
    password: input.password,
  })

  if (error) throw error
  return data
}

export async function signUpCustomer(input: CustomerRegisterValues) {
  const { data, error } = await requireSupabase().auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      emailRedirectTo: absoluteUrl('/login'),
      data: {
        full_name: input.fullName,
        phone: input.phone || null,
        account_intent: 'customer',
      },
    },
  })

  if (error) throw error
  return data
}

export async function signUpPartner(input: PartnerRegisterValues) {
  const { data, error } = await requireSupabase().auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      emailRedirectTo: absoluteUrl('/login'),
      data: {
        full_name: input.fullName,
        phone: input.phone,
        account_intent: 'shop_owner',
        pending_shop_application: {
          name: input.shopName,
          phone: input.shopPhone,
          email: input.shopEmail || undefined,
          address: input.address,
          city: input.city,
          region: input.region || undefined,
          description: input.description || undefined,
        },
      },
    },
  })

  if (error) throw error
  return data
}

export async function signOut() {
  const { error } = await requireSupabase().auth.signOut()
  if (error) throw error
}

export async function requestPasswordReset(email: string) {
  const { error } = await requireSupabase().auth.resetPasswordForEmail(email, {
    redirectTo: absoluteUrl('/reset-password'),
  })

  if (error) throw error
}

export async function updatePassword(password: string) {
  const { error } = await requireSupabase().auth.updateUser({ password })
  if (error) throw error
}

export async function changePassword(
  email: string,
  currentPassword: string,
  nextPassword: string,
) {
  const client = requireSupabase()

  const { error: verifyError } = await client.auth.signInWithPassword({
    email,
    password: currentPassword,
  })
  if (verifyError) {
    if (verifyError.message.toLowerCase().includes('invalid login credentials')) {
      throw new Error('Your current password is incorrect.')
    }
    throw verifyError
  }

  const { error } = await client.auth.updateUser({ password: nextPassword })
  if (error) throw error
}
