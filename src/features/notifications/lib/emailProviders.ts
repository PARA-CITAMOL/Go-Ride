import type { NotificationKind } from '../types'

export type EmailProviderStatus = 'not_configured'

export interface EmailMessage {
  to: string
  subject: string
  text: string
  kind: NotificationKind
  userId: string
}

export interface EmailSendResult {
  accepted: boolean
  providerMessageId: string | null
}

export interface EmailProvider {
  id: 'resend' | 'postmark' | 'ses' | 'smtp'
  send(message: EmailMessage): Promise<EmailSendResult>
}

export class EmailProviderUnavailableError extends Error {
  constructor() {
    super('Email delivery is not live yet. No email was sent.')
    this.name = 'EmailProviderUnavailableError'
  }
}

export const emailProviderStatus: EmailProviderStatus = 'not_configured'

export const emailEligibleKinds: NotificationKind[] = [
  'booking_confirmed',
  'booking_rejected',
  'booking_cancelled',
  'booking_completed',
  'payment_updated',
  'shop_application_approved',
  'shop_application_rejected',
  'shop_suspended',
]

export function createEmailProvider(_id: EmailProvider['id']): EmailProvider {
  return {
    id: _id,
    async send() {
      throw new EmailProviderUnavailableError()
    },
  }
}
