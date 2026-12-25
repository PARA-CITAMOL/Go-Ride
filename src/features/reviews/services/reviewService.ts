import { requireSupabase } from '@/lib/supabase/client'
import {
  toAdminReview,
  toBookingReview,
  toPublicShopReview,
  toRatingSummary,
  toReviewModerationEvent,
  toReviewReport,
  toShopReview,
} from '../lib/mappers'
import type {
  AdminReview,
  AdminReviewRow,
  BookingReview,
  BookingReviewRow,
  PublicShopReview,
  PublicShopReviewRow,
  RatingSummary,
  RatingSummaryRow,
  ReviewFormInput,
  ReviewModerationEvent,
  ReviewModerationEventRow,
  ReviewPageOptions,
  ReviewReport,
  ReviewReportInput,
  ReviewReportRow,
  ShopReview,
  ShopReviewRow,
} from '../types'

const PUBLIC_REVIEW_COLUMNS =
  'id, shop_id, vehicle_id, vehicle_name, author_name, rating, body, created_at, updated_at'

function normalizeBody(value: string): string | null {
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

export async function fetchShopRatingSummary(shopId: string): Promise<RatingSummary> {
  const { data, error } = await requireSupabase().rpc('shop_rating_summary', {
    p_shop_id: shopId,
  })

  if (error) throw error
  const rows = (data ?? []) as RatingSummaryRow[]
  return toRatingSummary(rows[0] ?? null)
}

export async function fetchPublicShopReviews(
  shopId: string,
  options: ReviewPageOptions = {},
): Promise<PublicShopReview[]> {
  const limit = options.limit ?? 5
  const offset = options.offset ?? 0

  const { data, error } = await requireSupabase()
    .from('public_shop_reviews')
    .select(PUBLIC_REVIEW_COLUMNS)
    .eq('shop_id', shopId)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1)

  if (error) throw error
  return ((data ?? []) as PublicShopReviewRow[]).map(toPublicShopReview)
}

export async function fetchBookingReview(bookingId: string): Promise<BookingReview | null> {
  const { data, error } = await requireSupabase().rpc('get_booking_review', {
    p_booking_id: bookingId,
  })

  if (error) throw error
  const rows = (data ?? []) as BookingReviewRow[]
  return rows[0] ? toBookingReview(rows[0]) : null
}

export async function fetchShopReviews(
  shopId: string,
  options: ReviewPageOptions = {},
): Promise<ShopReview[]> {
  const limit = options.limit ?? 20
  const offset = options.offset ?? 0

  const { data, error } = await requireSupabase().rpc('get_shop_reviews', {
    p_shop_id: shopId,
    p_limit: limit,
    p_offset: offset,
  })

  if (error) throw error
  return ((data ?? []) as ShopReviewRow[]).map(toShopReview)
}

export async function fetchAdminReviews(
  options: ReviewPageOptions = {},
): Promise<AdminReview[]> {
  const limit = options.limit ?? 100
  const offset = options.offset ?? 0

  const { data, error } = await requireSupabase().rpc('get_admin_reviews', {
    p_limit: limit,
    p_offset: offset,
  })

  if (error) throw error
  return ((data ?? []) as AdminReviewRow[]).map(toAdminReview)
}

export async function fetchReviewReports(
  options: ReviewPageOptions = {},
): Promise<ReviewReport[]> {
  const limit = options.limit ?? 100
  const offset = options.offset ?? 0

  const { data, error } = await requireSupabase().rpc('get_review_reports', {
    p_limit: limit,
    p_offset: offset,
  })

  if (error) throw error
  return ((data ?? []) as ReviewReportRow[]).map(toReviewReport)
}

export async function fetchReviewModerationHistory(
  options: ReviewPageOptions = {},
): Promise<ReviewModerationEvent[]> {
  const limit = options.limit ?? 50
  const offset = options.offset ?? 0

  const { data, error } = await requireSupabase().rpc('get_review_moderation_history', {
    p_limit: limit,
    p_offset: offset,
  })

  if (error) throw error
  return ((data ?? []) as ReviewModerationEventRow[]).map(toReviewModerationEvent)
}

export async function submitBookingReview(
  bookingId: string,
  input: ReviewFormInput,
): Promise<BookingReview> {
  const { data, error } = await requireSupabase().rpc('submit_booking_review', {
    p_booking_id: bookingId,
    p_rating: input.rating,
    p_body: normalizeBody(input.body),
  })

  if (error) throw error
  return toBookingReview(data as BookingReviewRow)
}

export async function updateBookingReview(
  reviewId: string,
  input: ReviewFormInput,
): Promise<BookingReview> {
  const { data, error } = await requireSupabase().rpc('update_my_review', {
    p_review_id: reviewId,
    p_rating: input.rating,
    p_body: normalizeBody(input.body),
  })

  if (error) throw error
  return toBookingReview(data as BookingReviewRow)
}

export async function reportReview(
  reviewId: string,
  input: ReviewReportInput,
): Promise<void> {
  const { error } = await requireSupabase().rpc('report_review', {
    p_review_id: reviewId,
    p_reason: input.reason,
    p_details: input.details.trim() === '' ? null : input.details.trim(),
  })

  if (error) throw error
}

export async function moderateReview(
  reviewId: string,
  action: 'hide' | 'restore',
  note: string | null,
): Promise<void> {
  const { error } = await requireSupabase().rpc('moderate_review', {
    p_review_id: reviewId,
    p_action: action,
    p_note: note && note.trim() !== '' ? note.trim() : null,
  })

  if (error) throw error
}

export async function resolveReviewReport(
  reportId: string,
  status: 'resolved' | 'dismissed',
  note: string | null = null,
): Promise<void> {
  const { error } = await requireSupabase().rpc('resolve_review_report', {
    p_report_id: reportId,
    p_status: status,
    p_note: note && note.trim() !== '' ? note.trim() : null,
  })

  if (error) throw error
}
