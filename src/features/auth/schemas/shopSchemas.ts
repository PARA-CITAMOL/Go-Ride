import { z } from 'zod'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const shopProfileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Enter your shop name.')
    .max(120, 'Shop names must be 120 characters or fewer.'),
  phone: z
    .string()
    .trim()
    .min(5, 'Enter a contact phone number.')
    .max(32, 'Phone numbers must be 32 characters or fewer.'),
  email: z
    .string()
    .trim()
    .max(320, 'Email addresses must be 320 characters or fewer.')
    .refine((value) => value === '' || EMAIL_PATTERN.test(value), 'Enter a valid email address.'),
  address: z
    .string()
    .trim()
    .min(5, 'Enter the shop street address.')
    .max(240, 'Addresses must be 240 characters or fewer.'),
  city: z
    .string()
    .trim()
    .min(2, 'Enter the city where the shop operates.')
    .max(120, 'City names must be 120 characters or fewer.'),
  region: z
    .string()
    .trim()
    .max(120, 'Region names must be 120 characters or fewer.'),
  description: z.string().trim().max(2000, 'Descriptions must be 2000 characters or fewer.'),
})

export type ShopProfileValues = z.infer<typeof shopProfileSchema>
