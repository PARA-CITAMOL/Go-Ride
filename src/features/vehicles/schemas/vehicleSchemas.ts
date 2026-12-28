import { z } from 'zod'
import type { VehicleInput } from '../types'

const DECIMAL_PATTERN = /^\d+(\.\d{1,2})?$/
const INTEGER_PATTERN = /^\d+$/
const MAX_MODEL_YEAR = new Date().getFullYear() + 1

const vehicleCategoryValues = [
  'scooter',
  'motorcycle',
  'premium_motorcycle',
  'other',
] as const
const vehicleTransmissionValues = ['automatic', 'manual'] as const

export const vehicleFormSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Enter a listing name with at least 2 characters.')
      .max(120, 'Listing names must be 120 characters or fewer.'),
    brand: z
      .string()
      .trim()
      .min(1, 'Enter the vehicle brand.')
      .max(80, 'Brand names must be 80 characters or fewer.'),
    model: z
      .string()
      .trim()
      .min(1, 'Enter the vehicle model.')
      .max(80, 'Model names must be 80 characters or fewer.'),
    category: z.enum(vehicleCategoryValues),
    customCategoryName: z
      .string()
      .trim()
      .max(40, 'Category names must be 40 characters or fewer.'),
    modelYear: z
      .string()
      .trim()
      .regex(INTEGER_PATTERN, 'Enter the model year as a 4-digit number.')
      .refine((value) => {
        const year = Number(value)
        return year >= 1950 && year <= MAX_MODEL_YEAR
      }, `Enter a model year between 1950 and ${MAX_MODEL_YEAR}.`),
    description: z.string().trim().max(2000, 'Descriptions must be 2000 characters or fewer.'),
    transmission: z.enum(vehicleTransmissionValues),
    engineCapacityCc: z
      .string()
      .trim()
      .refine(
        (value) =>
          value === '' ||
          (INTEGER_PATTERN.test(value) && Number(value) >= 25 && Number(value) <= 3000),
        'Enter engine capacity in cc (25–3000), or leave it blank.',
      ),
    color: z.string().trim().max(40, 'Colour names must be 40 characters or fewer.'),
    vehicleType: z.string().trim().max(80, 'Vehicle types must be 80 characters or fewer.'),
    registrationNumber: z
      .string()
      .trim()
      .max(40, 'Registration numbers must be 40 characters or fewer.'),
    dailyPrice: z
      .string()
      .trim()
      .regex(DECIMAL_PATTERN, 'Enter a daily price, for example 1500 or 1500.00.')
      .refine(
        (value) => Number(value) > 0 && Number(value) <= 100000,
        'Daily price must be between 1 and 100,000.',
      ),
    securityDeposit: z
      .string()
      .trim()
      .refine(
        (value) =>
          value === '' ||
          (DECIMAL_PATTERN.test(value) && Number(value) >= 0 && Number(value) <= 1000000),
        'Enter a deposit of 0 or more, or leave it blank.',
      ),
  })
  .superRefine((values, ctx) => {
    if (values.category !== 'other') return
    if (values.customCategoryName.trim().length < 2) {
      ctx.addIssue({
        code: 'custom',
        path: ['customCategoryName'],
        message: 'Enter a category name, for example Car or Van.',
      })
    }
  })

export type VehicleFormValues = z.infer<typeof vehicleFormSchema>

export function toVehicleInput(values: VehicleFormValues, images: string[]): VehicleInput {
  return {
    name: values.name.trim(),
    brand: values.brand.trim(),
    model: values.model.trim(),
    category: values.category,
    customCategoryName:
      values.category === 'other' ? values.customCategoryName.trim() || null : null,
    description: values.description.trim() || null,
    vehicleType: values.vehicleType.trim() || null,
    transmission: values.transmission,
    engineCapacityCc: values.engineCapacityCc.trim()
      ? Number(values.engineCapacityCc.trim())
      : null,
    modelYear: Number(values.modelYear.trim()),
    color: values.color.trim() || null,
    registrationNumber: values.registrationNumber.trim() || null,
    dailyPrice: Number(values.dailyPrice.trim()),
    securityDeposit: values.securityDeposit.trim()
      ? Number(values.securityDeposit.trim())
      : null,
    images,
  }
}
