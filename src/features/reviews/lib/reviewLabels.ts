import type { ReviewReportReason, ReviewStatus } from '../types'

export const reviewStatusLabels: Record<ReviewStatus, string> = {
  published: 'Published',
  hidden: 'Hidden by moderation',
}

export const reportReasonLabels: Record<ReviewReportReason, string> = {
  spam: 'Spam or advertising',
  abuse: 'Abusive or hateful content',
  misleading: 'Misleading or false information',
  privacy: 'Shares private information',
  other: 'Something else',
}

export const ratingLabels: Record<number, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very good',
  5: 'Excellent',
}

export function formatReviewDate(value: string, withTime = false): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  }).format(date)
}

export function formatAverageRating(value: number | null): string {
  return value == null ? '—' : value.toFixed(1)
}
