import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'

interface DatabaseErrorLike {
  code?: string
  message?: string
}

function readCode(error: unknown): string | null {
  if (error && typeof error === 'object' && 'code' in error) {
    const code = (error as DatabaseErrorLike).code
    if (typeof code === 'string' && code) return code
  }
  return null
}

function readMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = (error as DatabaseErrorLike).message
    if (typeof message === 'string') return message
  }
  return ''
}

export function getReviewErrorMessage(error: unknown): string {
  const code = readCode(error)
  const message = readMessage(error)
  const normalized = message.toLowerCase()

  if (
    normalized.includes('could not find the function') ||
    normalized.includes('does not exist') ||
    normalized.includes('schema cache')
  ) {
    return 'Reviews are unavailable right now. Please try again shortly.'
  }
  if (code === '23505') {
    return message || 'This review already exists.'
  }
  if (code === '42501') {
    return message || 'You do not have permission to do that.'
  }
  if (code === 'P0002') {
    return message || 'This review could not be found.'
  }

  return getAuthErrorMessage(error)
}
