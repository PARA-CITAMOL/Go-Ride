import type {
  AdminReview,
  AdminReviewRow,
  BookingReview,
  BookingReviewRow,
  PublicShopReview,
  PublicShopReviewRow,
  RatingSummary,
  RatingSummaryRow,
  ReviewModerationEvent,
  ReviewModerationEventRow,
  ReviewReport,
  ReviewReportRow,
  ShopReview,
  ShopReviewRow,
} from '../types'

function toNumber(value: number | string | null | undefined, fallback = 0): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) return parsed
  }
  return fallback
}

export function toRatingSummary(row: RatingSummaryRow | null | undefined): RatingSummary {
  if (!row) {
    return {
      average: null,
      total: 0,
      counts: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
    }
  }

  const total = toNumber(row.review_count)
  const average = row.average_rating == null ? null : toNumber(row.average_rating)

  return {
    average: total > 0 ? average : null,
    total,
    counts: {
      5: toNumber(row.rating_5),
      4: toNumber(row.rating_4),
      3: toNumber(row.rating_3),
      2: toNumber(row.rating_2),
      1: toNumber(row.rating_1),
    },
  }
}

export function toPublicShopReview(row: PublicShopReviewRow): PublicShopReview {
  return {
    id: row.id,
    shopId: row.shop_id,
    vehicleId: row.vehicle_id,
    vehicleName: row.vehicle_name,
    authorName: row.author_name,
    rating: toNumber(row.rating),
    body: row.body,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function toShopReview(row: ShopReviewRow): ShopReview {
  return {
    id: row.id,
    bookingId: row.booking_id,
    bookingReference: row.booking_reference,
    vehicleName: row.vehicle_name,
    authorName: row.author_name,
    rating: toNumber(row.rating),
    body: row.body,
    status: row.status,
    moderationNote: row.moderation_note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function toBookingReview(row: BookingReviewRow): BookingReview {
  return {
    id: row.id,
    bookingId: row.booking_id,
    shopId: row.shop_id,
    vehicleName: row.vehicle_name,
    authorName: row.author_name,
    rating: toNumber(row.rating),
    body: row.body,
    status: row.status,
    moderationNote: row.moderation_note,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function toAdminReview(row: AdminReviewRow): AdminReview {
  return {
    ...toShopReview(row),
    shopId: row.shop_id,
    shopName: row.shop_name,
    shopSlug: row.shop_slug,
    moderatedAt: row.moderated_at,
  }
}

export function toReviewReport(row: ReviewReportRow): ReviewReport {
  return {
    reportId: row.report_id,
    reason: row.reason,
    details: row.details,
    status: row.report_status,
    reportedAt: row.reported_at,
    reviewId: row.review_id,
    reviewAuthor: row.review_author,
    reviewRating: toNumber(row.review_rating),
    reviewBody: row.review_body,
    reviewStatus: row.review_status,
    shopId: row.shop_id,
    shopName: row.shop_name,
    reviewCreatedAt: row.review_created_at,
  }
}

export function toReviewModerationEvent(row: ReviewModerationEventRow): ReviewModerationEvent {
  return {
    eventId: row.event_id,
    reviewId: row.review_id,
    shopName: row.shop_name,
    authorName: row.author_name,
    action: row.action,
    note: row.note,
    adminName: row.admin_name,
    createdAt: row.created_at,
  }
}
