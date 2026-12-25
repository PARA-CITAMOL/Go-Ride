import { requireSupabase } from '@/lib/supabase/client'

const VEHICLE_IMAGE_BUCKET = 'vehicle-images'
const PUBLIC_PATH_MARKER = `/storage/v1/object/public/${VEHICLE_IMAGE_BUCKET}/`
export const VEHICLE_IMAGE_MAX_BYTES = 5 * 1024 * 1024

const EXTENSION_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export function validateVehicleImage(file: File): string | null {
  if (!EXTENSION_BY_MIME[file.type]) return 'Use a JPEG, PNG or WebP image.'
  if (file.size > VEHICLE_IMAGE_MAX_BYTES) return 'Images must be 5 MB or smaller.'
  return null
}

export async function uploadVehicleImage(shopId: string, file: File): Promise<string> {
  const problem = validateVehicleImage(file)
  if (problem) throw new Error(problem)

  const extension = EXTENSION_BY_MIME[file.type]
  const path = `${shopId}/${crypto.randomUUID()}.${extension}`

  const { error } = await requireSupabase()
    .storage.from(VEHICLE_IMAGE_BUCKET)
    .upload(path, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: false,
    })

  if (error) throw error

  const { data } = requireSupabase().storage.from(VEHICLE_IMAGE_BUCKET).getPublicUrl(path)
  return data.publicUrl
}

export async function deleteVehicleImage(url: string): Promise<void> {
  const index = url.indexOf(PUBLIC_PATH_MARKER)
  if (index < 0) return

  const path = decodeURIComponent(
    url.slice(index + PUBLIC_PATH_MARKER.length).split('?')[0] ?? '',
  )
  if (!path) return

  const { error } = await requireSupabase()
    .storage.from(VEHICLE_IMAGE_BUCKET)
    .remove([path])

  if (error) throw error
}
