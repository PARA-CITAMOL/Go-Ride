import { requireSupabase } from '@/lib/supabase/client'

const AVATAR_BUCKET = 'avatars'
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024

const EXTENSION_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export function validateAvatar(file: File): string | null {
  if (!EXTENSION_BY_MIME[file.type]) return 'Use a JPEG, PNG or WebP image.'
  if (file.size > AVATAR_MAX_BYTES) return 'Profile photos must be 2 MB or smaller.'
  return null
}

export async function uploadAvatar(userId: string, file: File): Promise<string> {
  const problem = validateAvatar(file)
  if (problem) throw new Error(problem)

  const extension = EXTENSION_BY_MIME[file.type]
  const path = `${userId}/avatar-${Date.now()}.${extension}`

  const { error } = await requireSupabase()
    .storage.from(AVATAR_BUCKET)
    .upload(path, file, {
      cacheControl: '3600',
      contentType: file.type,
      upsert: false,
    })

  if (error) throw error

  const { data } = requireSupabase().storage.from(AVATAR_BUCKET).getPublicUrl(path)
  return data.publicUrl
}
