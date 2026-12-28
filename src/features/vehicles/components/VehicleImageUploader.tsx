import { ImagePlus, Star, Trash2, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { Button } from '@/components/ui/button'
import { useToast } from '@/components/ui/toast'
import { cn } from '@/lib/utils'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import {
  deleteVehicleImage,
  uploadVehicleImage,
  validateVehicleImage,
} from '../services/vehicleStorageService'
import { VehiclePhoto } from './VehiclePhoto'

const MAX_IMAGES = 10

interface VehicleImageUploaderProps {
  shopId: string
  images: string[]
  onChange: (images: string[]) => void
  disabled?: boolean
  deleteRemovedFiles?: boolean
}

export function VehicleImageUploader({
  shopId,
  images,
  onChange,
  disabled = false,
  deleteRemovedFiles = false,
}: VehicleImageUploaderProps) {
  const { toast } = useToast()
  const inputRef = useRef<HTMLInputElement>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const atLimit = images.length >= MAX_IMAGES
  const busy = disabled || isUploading

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (selected.length === 0) return

    const remaining = MAX_IMAGES - images.length
    if (remaining <= 0) {
      setError(`You can add up to ${MAX_IMAGES} photos per listing.`)
      return
    }

    const files = selected.slice(0, remaining)
    const problems = files
      .map((file) => validateVehicleImage(file))
      .filter((problem): problem is string => Boolean(problem))

    if (problems.length > 0) {
      setError(problems[0] ?? null)
      return
    }

    setError(null)
    setIsUploading(true)
    const uploaded: string[] = []

    try {
      for (const file of files) {
        uploaded.push(await uploadVehicleImage(shopId, file))
      }
      onChange([...images, ...uploaded])
      toast(`${uploaded.length} ${uploaded.length === 1 ? 'photo' : 'photos'} uploaded`, {
        tone: 'success',
      })
    } catch (uploadError) {
      if (uploaded.length > 0) {
        onChange([...images, ...uploaded])
      }
      const message = getAuthErrorMessage(uploadError)
      setError(message)
      toast('Could not upload photos', { tone: 'error', description: message })
    } finally {
      setIsUploading(false)
    }
  }

  function makePrimary(index: number) {
    if (index === 0) return
    const next = [...images]
    const [picked] = next.splice(index, 1)
    if (picked) next.unshift(picked)
    onChange(next)
  }

  async function removeImage(index: number) {
    const url = images[index]
    if (!url) return
    onChange(images.filter((_, itemIndex) => itemIndex !== index))
    toast('Photo removed', { tone: 'success' })

    if (!deleteRemovedFiles) return

    try {
      await deleteVehicleImage(url)
    } catch {
      setError('The photo was removed from this listing, but storage cleanup failed.')
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground">Vehicle photos</p>
          <p className="mt-1 text-xs text-muted-foreground">
            The first photo is the primary image on catalog cards. Up to {MAX_IMAGES} photos.
          </p>
        </div>
        <span className="rounded-full border border-border px-2.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {images.length}/{MAX_IMAGES}
        </span>
      </div>

      {images.length > 0 && (
        <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {images.map((url, index) => (
            <li
              key={url}
              className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-border bg-sand"
            >
              <VehiclePhoto
                src={url}
                alt={`Vehicle photo ${index + 1}`}
                loading="lazy"
              />
              {index === 0 && (
                <span className="absolute left-2 top-2 rounded-full bg-primary px-2 py-0.5 text-[0.58rem] font-semibold uppercase tracking-[0.12em] text-primary-foreground">
                  Primary
                </span>
              )}
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-end gap-1 bg-gradient-to-t from-primary/70 to-transparent p-2">
                {index > 0 && (
                  <button
                    type="button"
                    onClick={() => makePrimary(index)}
                    disabled={busy}
                    title="Make primary photo"
                    className="grid size-7 place-items-center rounded-full bg-white/90 text-foreground transition-colors hover:bg-white disabled:opacity-50"
                  >
                    <Star className="size-3.5" aria-hidden="true" />
                    <span className="sr-only">Make photo {index + 1} primary</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void removeImage(index)}
                  disabled={busy}
                  title="Remove photo"
                  className="grid size-7 place-items-center rounded-full bg-white/90 text-red-600 transition-colors hover:bg-white disabled:opacity-50"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  <span className="sr-only">Remove photo {index + 1}</span>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button
          type="button"
          size="sm"
          variant="outline"
          loading={isUploading}
          disabled={busy || atLimit}
          onClick={() => inputRef.current?.click()}
        >
          <Upload aria-hidden="true" />
          {isUploading ? 'Uploading…' : images.length > 0 ? 'Add more photos' : 'Upload photos'}
        </Button>
        {atLimit && (
          <p className="text-xs text-muted-foreground">Maximum of {MAX_IMAGES} photos reached.</p>
        )}
      </div>

      <p className="mt-3 flex items-center gap-1.5 text-[0.65rem] text-muted-foreground">
        <ImagePlus className="size-3.5" aria-hidden="true" />
        JPEG, PNG or WebP · max 5 MB each
      </p>

      {error && (
        <p role="alert" className="mt-3 text-xs font-medium text-red-700">
          {error}
        </p>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className={cn('sr-only')}
        onChange={(event) => void handleFileChange(event)}
      />
    </div>
  )
}
