export type ReviewStatus = 'published' | 'hidden'
export type ReviewReportStatus = 'open' | 'resolved' | 'dismissed'
export type ReviewReportReason = 'spam' | 'abuse' | 'misleading' | 'privacy' | 'other'

export interface RatingCounts {
  5: number
  4: number
  3: number
  2: number
  1: number
}

export interface RatingSummary {
  average: number | null
  total: number
  counts: RatingCounts
}

export interface PublicShopReview {
  id: string
  shopId: string
  vehicleId: string | null
  vehicleName: string | null
  authorName: string
  rating: number
  body: string | null
  createdAt: string
  updatedAt: string
}

export interface ShopReview {
  id: string
  bookingId: string
  bookingReference: string
  vehicleName: string | null
  authorName: string
  rating: number
  body: string | null
  status: ReviewStatus
  moderationNote: string | null
  createdAt: string
  updatedAt: string
}

export interface BookingReview {
  id: string
  bookingId: string
  shopId: string
  vehicleName: string | null
  authorName: string
  rating: number
  body: string | null
  status: ReviewStatus
  moderationNote: string | null
  createdAt: string
  updatedAt: string
}

export interface AdminReview extends ShopReview {
  shopId: string
  shopName: string
  shopSlug: string
  moderatedAt: string | null
}

export interface ReviewReport {
  reportId: string
  reason: ReviewReportReason
  details: string | null
  status: ReviewReportStatus
  reportedAt: string
  reviewId: string
  reviewAuthor: string
  reviewRating: number
  reviewBody: string | null
  reviewStatus: ReviewStatus
  shopId: string
  shopName: string
  reviewCreatedAt: string
}

export interface ReviewModerationEvent {
  eventId: string
  reviewId: string
  shopName: string
  authorName: string
  action: 'hidden' | 'restored'
  note: string | null
  adminName: string | null
  createdAt: string
}

export interface ReviewFormInput {
  rating: number
  body: string
}

export interface ReviewReportInput {
  reason: ReviewReportReason
  details: string
}

export interface ReviewPageOptions {
  limit?: number
  offset?: number
}


export interface RatingSummaryRow {
  average_rating: number | string | null
  review_count: number | string | null
  rating_5: number | string | null
  rating_4: number | string | null
  rating_3: number | string | null
  rating_2: number | string | null
  rating_1: number | string | null
}

export interface PublicShopReviewRow {
  id: string
  shop_id: string
  vehicle_id: string | null
  vehicle_name: string | null
  author_name: string
  rating: number | string
  body: string | null
  created_at: string
  updated_at: string
}

export interface ShopReviewRow {
  id: string
  booking_id: string
  booking_reference: string
  vehicle_name: string | null
  author_name: string
  rating: number | string
  body: string | null
  status: ReviewStatus
  moderation_note: string | null
  created_at: string
  updated_at: string
}

export interface BookingReviewRow {
  id: string
  booking_id: string
  shop_id: string
  vehicle_name: string | null
  author_name: string
  rating: number | string
  body: string | null
  status: ReviewStatus
  moderation_note: string | null
  created_at: string
  updated_at: string
}

export interface AdminReviewRow extends ShopReviewRow {
  shop_id: string
  shop_name: string
  shop_slug: string
  moderated_at: string | null
}

export interface ReviewReportRow {
  report_id: string
  reason: ReviewReportReason
  details: string | null
  report_status: ReviewReportStatus
  reported_at: string
  review_id: string
  review_author: string
  review_rating: number | string
  review_body: string | null
  review_status: ReviewStatus
  shop_id: string
  shop_name: string
  review_created_at: string
}

export interface ReviewModerationEventRow {
  event_id: string
  review_id: string
  shop_name: string
  author_name: string
  action: 'hidden' | 'restored'
  note: string | null
  admin_name: string | null
  created_at: string
}
