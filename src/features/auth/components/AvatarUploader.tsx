import { Camera, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { Button } from '@/components/ui/button'
import { useToast } from '@/components/ui/toast'
import { getAuthErrorMessage } from '../lib/authErrors'
import { AVATAR_MAX_BYTES, uploadAvatar, validateAvatar } from '../services/avatarStorageService'
import { UserAvatar } from './UserAvatar'

interface AvatarUploaderProps {
  userId: string
  name: string
  email: string
  value: string | null
  disabled?: boolean
  onChange: (url: string | null) => Promise<void> | void
}

export function AvatarUploader({
  userId,
  name,
  email,
  value,
  disabled = false,
  onChange,
}: AvatarUploaderProps) {
  const { toast } = useToast()
  const inputRef = useRef<HTMLInputElement>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const problem = validateAvatar(file)
    if (problem) {
      setError(problem)
      return
    }

    setError(null)
    setIsUploading(true)
    try {
      const url = await uploadAvatar(userId, file)
      await onChange(url)
      toast('Profile photo updated', { tone: 'success' })
    } catch (uploadError) {
      const message = getAuthErrorMessage(uploadError)
      setError(message)
      toast('Could not update your profile photo', {
        tone: 'error',
        description: message,
      })
    } finally {
      setIsUploading(false)
    }
  }

  async function handleRemove() {
    setError(null)
    setIsUploading(true)
    try {
      await onChange(null)
      toast('Profile photo removed', { tone: 'success' })
    } catch (removeError) {
      const message = getAuthErrorMessage(removeError)
      setError(message)
      toast('Could not remove your profile photo', {
        tone: 'error',
        description: message,
      })
    } finally {
      setIsUploading(false)
    }
  }

  const busy = disabled || isUploading

  return (
    <div>
      <div className="flex flex-wrap items-center gap-4">
        <UserAvatar
          src={value}
          name={name}
          email={email}
          decorative={false}
          className="size-20 text-lg ring-4 ring-card sm:size-24"
        />
        <div className="flex flex-col items-start gap-2">
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              loading={isUploading}
              disabled={busy}
              onClick={() => inputRef.current?.click()}
            >
              <Camera aria-hidden="true" />
              {value ? 'Change photo' : 'Upload photo'}
            </Button>
            {value && !isUploading && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => void handleRemove()}
              >
                <Trash2 aria-hidden="true" />
                Remove
              </Button>
            )}
          </div>
          <p className="text-[0.68rem] text-muted-foreground">
            JPEG, PNG or WebP · max {Math.round(AVATAR_MAX_BYTES / (1024 * 1024))} MB. Shown on
            your dashboard and account menu.
          </p>
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-3 text-xs font-medium text-red-700">
          {error}
        </p>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        aria-label="Upload profile photo"
        className="sr-only"
        disabled={busy}
        onChange={(event) => void handleFileChange(event)}
      />
    </div>
  )
}
