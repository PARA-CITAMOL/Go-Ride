import { z } from 'zod'

export const reviewFormSchema = z.object({
  rating: z
    .number({ message: 'Choose a rating from 1 to 5 stars.' })
    .int('Choose a whole number of stars.')
    .min(1, 'Choose a rating from 1 to 5 stars.')
    .max(5, 'Choose a rating from 1 to 5 stars.'),
  body: z
    .string()
    .trim()
    .max(1500, 'Reviews must be 1500 characters or fewer.')
    .refine(
      (value) => value.length === 0 || value.length >= 10,
      'Write at least 10 characters, or leave the text empty.',
    ),
})

export type ReviewFormValues = z.infer<typeof reviewFormSchema>

export const reviewReportReasons = [
  { value: 'spam', label: 'Spam or advertising' },
  { value: 'abuse', label: 'Abusive or hateful content' },
  { value: 'misleading', label: 'Misleading or false information' },
  { value: 'privacy', label: 'Shares private information' },
  { value: 'other', label: 'Something else' },
] as const

export const reviewReportSchema = z.object({
  reason: z.enum(['spam', 'abuse', 'misleading', 'privacy', 'other'], {
    message: 'Choose a reason for your report.',
  }),
  details: z.string().trim().max(500, 'Details must be 500 characters or fewer.'),
})

export type ReviewReportValues = z.infer<typeof reviewReportSchema>
