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

export function isBookingConflictError(error: unknown): boolean {
  return readCode(error) === '23P01'
}

export function getBookingErrorMessage(error: unknown): string {
  const code = readCode(error)

  if (code === '23P01') {
    return 'This vehicle already has a confirmed booking that overlaps these dates. Choose a different window, or reject the other confirmed booking first.'
  }
  if (code === '42501') {
    return 'You do not have permission to make this change.'
  }
  if (code === 'P0002') {
    return 'This booking could not be found. Refresh the page and try again.'
  }
  if (code === '22023') {
    return getAuthErrorMessage(error)
  }

  return getAuthErrorMessage(error)
}
