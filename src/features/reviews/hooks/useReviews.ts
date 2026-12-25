import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  fetchAdminReviews,
  fetchBookingReview,
  fetchPublicShopReviews,
  fetchReviewModerationHistory,
  fetchReviewReports,
  fetchShopRatingSummary,
  fetchShopReviews,
} from '../services/reviewService'

export const reviewKeys = {
  summary: (shopId: string) => ['shop-rating-summary', shopId] as const,
  publicReviews: (shopId: string, limit: number) =>
    ['public-shop-reviews', shopId, limit] as const,
  bookingReview: (bookingId: string) => ['booking-review', bookingId] as const,
  shopReviews: (shopId: string, limit: number) =>
    ['shop-reviews', shopId, limit] as const,
  adminReviews: ['admin-reviews'] as const,
  reports: ['admin-review-reports'] as const,
  moderationHistory: ['admin-review-history'] as const,
}

export function useShopRatingSummary(shopId: string | null | undefined) {
  return useQuery({
    queryKey: reviewKeys.summary(shopId ?? ''),
    queryFn: () => fetchShopRatingSummary(shopId ?? ''),
    enabled: Boolean(shopId),
    staleTime: 30_000,
    retry: false,
  })
}

export function usePublicShopReviews(shopId: string | null | undefined, limit = 5) {
  return useQuery({
    queryKey: reviewKeys.publicReviews(shopId ?? '', limit),
    queryFn: () => fetchPublicShopReviews(shopId ?? '', { limit }),
    enabled: Boolean(shopId),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    retry: false,
  })
}

export function useBookingReview(bookingId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: reviewKeys.bookingReview(bookingId ?? ''),
    queryFn: () => fetchBookingReview(bookingId ?? ''),
    enabled: Boolean(bookingId) && enabled,
    retry: false,
  })
}

export function useShopReviews(
  shopId: string | null | undefined,
  limit = 20,
  enabled = true,
) {
  return useQuery({
    queryKey: reviewKeys.shopReviews(shopId ?? '', limit),
    queryFn: () => fetchShopReviews(shopId ?? '', { limit }),
    enabled: Boolean(shopId) && enabled,
    placeholderData: keepPreviousData,
    retry: false,
  })
}

export function useAdminReviews() {
  return useQuery({
    queryKey: reviewKeys.adminReviews,
    queryFn: () => fetchAdminReviews({ limit: 200 }),
    retry: false,
  })
}

export function useReviewReports() {
  return useQuery({
    queryKey: reviewKeys.reports,
    queryFn: () => fetchReviewReports({ limit: 200 }),
    retry: false,
  })
}

export function useReviewModerationHistory() {
  return useQuery({
    queryKey: reviewKeys.moderationHistory,
    queryFn: () => fetchReviewModerationHistory({ limit: 100 }),
    retry: false,
  })
}
