import { requireSupabase } from '@/lib/supabase/client'
import type { ShopImageKind } from '../types'

const SHOP_IMAGE_BUCKET = 'shop-images'
export const SHOP_IMAGE_MAX_BYTES = 5 * 1024 * 1024

const EXTENSION_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export function validateShopImage(file: File): string | null {
  if (!EXTENSION_BY_MIME[file.type]) return 'Use a JPEG, PNG or WebP image.'
  if (file.size > SHOP_IMAGE_MAX_BYTES) return 'Images must be 5 MB or smaller.'
  return null
}

export async function uploadShopImage(
  shopId: string,
  kind: ShopImageKind,
  file: File,
): Promise<string> {
  const problem = validateShopImage(file)
  if (problem) throw new Error(problem)

  const extension = EXTENSION_BY_MIME[file.type]
  const path = `${shopId}/${kind}-${Date.now()}.${extension}`

  const { error } = await requireSupabase()
    .storage.from(SHOP_IMAGE_BUCKET)
    .upload(path, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: false,
    })

  if (error) throw error

  const { data } = requireSupabase().storage.from(SHOP_IMAGE_BUCKET).getPublicUrl(path)
  return data.publicUrl
}
