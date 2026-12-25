import type { PaymentProvider, PaymentStatus } from '../types'
import { paymentProviderLabels } from './paymentLabels'

export const PAYMENT_INTEGRATION_STATUS = 'not_activated' as const

export interface PaymentInitiationRequest {
  bookingId: string
  amount: number
  currency: 'BDT'
  idempotencyKey: string
  transactionReference: string
}

export interface PaymentInitiationResult {
  providerReference: string
  status: Extract<PaymentStatus, 'pending'>
  redirectUrl: string | null
}

export interface PaymentVerificationRequest {
  transactionReference: string
  expectedAmount: number
}

export interface PaymentVerificationResult {
  verified: boolean
  status: Extract<PaymentStatus, 'pending' | 'paid' | 'failed'>
  amount: number | null
  providerReference: string | null
  failureReason: string | null
}

export interface PaymentCallbackPayload {
  rawBody: string
  signature: string | null
}

export interface PaymentProviderAdapter {
  id: PaymentProvider
  label: string
  initiatePayment(request: PaymentInitiationRequest): Promise<PaymentInitiationResult>
  verifyPayment(request: PaymentVerificationRequest): Promise<PaymentVerificationResult>
  handleCallback(payload: PaymentCallbackPayload): Promise<PaymentVerificationResult>
}

export class PaymentProviderUnavailableError extends Error {
  constructor(provider: PaymentProvider) {
    super(
      `${provider} payments are not available. RideLocal does not collect payments online.`,
    )
    this.name = 'PaymentProviderUnavailableError'
  }
}

function notActivated(provider: PaymentProvider): PaymentProviderAdapter {
  const fail = () => Promise.reject(new PaymentProviderUnavailableError(provider))
  return {
    id: provider,
    label: paymentProviderLabels[provider],
    initiatePayment: fail,
    verifyPayment: fail,
    handleCallback: fail,
  }
}

export function createPaymentProvider(provider: PaymentProvider): PaymentProviderAdapter {
  return notActivated(provider)
}
