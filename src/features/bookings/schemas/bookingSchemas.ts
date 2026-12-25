import { z } from 'zod'
import { daysBetween, parseIsoDate, todayInDhaka } from '../lib/bookingMath'

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/
const MAX_RENTAL_DAYS = 90

export const bookingRequestSchema = z
  .object({
    pickupDate: z
      .string()
      .trim()
      .regex(DATE_PATTERN, 'Choose a pickup date.')
      .refine((value) => parseIsoDate(value) !== null, 'Choose a valid pickup date.'),
    returnDate: z
      .string()
      .trim()
      .regex(DATE_PATTERN, 'Choose a return date.')
      .refine((value) => parseIsoDate(value) !== null, 'Choose a valid return date.'),
    pickupTime: z.string().trim().regex(TIME_PATTERN, 'Choose a pickup time.'),
    returnTime: z
      .string()
      .trim()
      .refine(
        (value) => value === '' || TIME_PATTERN.test(value),
        'Choose a valid return time, or leave it blank.',
      ),
    customerName: z
      .string()
      .trim()
      .min(2, 'Enter your full name.')
      .max(120, 'Names must be 120 characters or fewer.'),
    customerPhone: z
      .string()
      .trim()
      .min(6, 'Enter a phone number the shop can reach you on.')
      .max(32, 'Phone numbers must be 32 characters or fewer.'),
    customerEmail: z
      .string()
      .trim()
      .max(320, 'Email addresses must be 320 characters or fewer.')
      .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address.'),
    customerNotes: z
      .string()
      .trim()
      .max(1000, 'Messages must be 1000 characters or fewer.'),
  })
  .refine((values) => values.pickupDate >= todayInDhaka(), {
    path: ['pickupDate'],
    message: 'Pickup date cannot be in the past.',
  })
  .refine(
    (values) => {
      const days = daysBetween(values.pickupDate, values.returnDate)
      return days !== null && days >= 1
    },
    { path: ['returnDate'], message: 'Return date must be after the pickup date.' },
  )
  .refine(
    (values) => {
      const days = daysBetween(values.pickupDate, values.returnDate)
      return days !== null && days <= MAX_RENTAL_DAYS
    },
    {
      path: ['returnDate'],
      message: `Rentals are limited to ${MAX_RENTAL_DAYS} days or fewer.`,
    },
  )

export type BookingRequestValues = z.infer<typeof bookingRequestSchema>
