import { SupabaseNotConfiguredError } from '@/lib/supabase/client'

function readMessage(error: unknown): string {
  if (typeof error === 'string') return error
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as { message: unknown }).message
    if (typeof message === 'string' && message.trim()) return message
  }
  return ''
}

export function getAuthErrorMessage(error: unknown): string {
  if (error instanceof SupabaseNotConfiguredError) return error.message

  const message = readMessage(error)
  const normalized = message.toLowerCase()

  if (normalized.includes('invalid login credentials')) {
    return 'Email or password is incorrect.'
  }
  if (normalized.includes('email not confirmed')) {
    return 'Confirm your email address before signing in. Check your inbox for the confirmation link.'
  }
  if (
    normalized.includes('user already registered') ||
    normalized.includes('already been registered')
  ) {
    return 'An account with this email already exists. Try signing in instead.'
  }
  if (normalized.includes('password should be at least')) {
    return 'Use a password with at least 8 characters.'
  }
  if (normalized.includes('rate limit') || normalized.includes('too many requests')) {
    return 'Too many attempts in a short time. Wait a moment and try again.'
  }
  if (normalized.includes('failed to fetch') || normalized.includes('networkerror')) {
    return 'Could not reach the server. Check your connection and try again.'
  }
  if (normalized.includes('auth session missing')) {
    return 'Your session expired. Sign in again to continue.'
  }
  if (normalized.includes('email link is invalid or has expired')) {
    return 'This reset link is invalid or has expired. Request a new password reset email.'
  }

  return message || 'Something went wrong. Please try again.'
}
