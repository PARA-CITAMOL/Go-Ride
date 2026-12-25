import { z } from 'zod'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const email = z
  .string()
  .trim()
  .min(1, 'Enter your email address.')
  .max(320, 'Email addresses must be 320 characters or fewer.')
  .email('Enter a valid email address.')

const password = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(72, 'Passwords must be 72 characters or fewer.')

const confirmPassword = z.string().min(1, 'Confirm your password.')

const optionalPhone = z
  .string()
  .trim()
  .max(32, 'Phone numbers must be 32 characters or fewer.')

const optionalEmail = z
  .string()
  .trim()
  .max(320, 'Email addresses must be 320 characters or fewer.')
  .refine((value) => value === '' || EMAIL_PATTERN.test(value), 'Enter a valid email address.')

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password.'),
})

export const customerRegisterSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Enter your full name.')
      .max(120, 'Names must be 120 characters or fewer.'),
    email,
    phone: optionalPhone,
    password,
    confirmPassword,
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })

export const partnerRegisterSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Enter your full name.')
      .max(120, 'Names must be 120 characters or fewer.'),
    email,
    phone: z.string().trim().min(5, 'Enter a contact phone number.').max(32, 'Phone numbers must be 32 characters or fewer.'),
    password,
    confirmPassword,
    shopName: z
      .string()
      .trim()
      .min(2, 'Enter your shop name.')
      .max(120, 'Shop names must be 120 characters or fewer.'),
    shopPhone: z
      .string()
      .trim()
      .min(5, 'Enter the shop phone number.')
      .max(32, 'Phone numbers must be 32 characters or fewer.'),
    shopEmail: optionalEmail,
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
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })

export const forgotPasswordSchema = z.object({ email })

export const profileUpdateSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Enter your full name.')
    .max(120, 'Names must be 120 characters or fewer.'),
  phone: optionalPhone,
})

export const resetPasswordSchema = z
  .object({
    password,
    confirmPassword,
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.'),
    password,
    confirmPassword,
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })
  .refine((values) => values.password !== values.currentPassword, {
    message: 'Choose a password that is different from your current one.',
    path: ['password'],
  })

export const pendingShopApplicationSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(5).max(32),
  email: optionalEmail.optional(),
  address: z.string().trim().min(5).max(240),
  city: z.string().trim().min(2).max(120),
  region: z.string().trim().max(120).optional(),
  description: z.string().trim().max(2000).optional(),
})

export type LoginValues = z.infer<typeof loginSchema>
export type CustomerRegisterValues = z.infer<typeof customerRegisterSchema>
export type PartnerRegisterValues = z.infer<typeof partnerRegisterSchema>
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>
export type ProfileUpdateValues = z.infer<typeof profileUpdateSchema>
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>
export type PasswordChangeValues = z.infer<typeof passwordChangeSchema>
