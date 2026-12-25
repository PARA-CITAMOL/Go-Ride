import { ImagePlus, Trash2, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { Button } from '@/components/ui/button'
import { useToast } from '@/components/ui/toast'
import { cn } from '@/lib/utils'
import { getAuthErrorMessage } from '../lib/authErrors'
import {
  uploadShopImage,
  validateShopImage,
} from '../services/shopStorageService'
import type { ShopImageKind } from '../types'

interface ShopImageUploaderProps {
  shopId: string
  kind: ShopImageKind
  label: string
  hint: string
  value: string | null
  onChange: (url: string | null) => void
}

export function ShopImageUploader({
  shopId,
  kind,
  label,
  hint,
  value,
  onChange,
}: ShopImageUploaderProps) {
  const { toast } = useToast()
  const inputRef = useRef<HTMLInputElement>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const problem = validateShopImage(file)
    if (problem) {
      setError(problem)
      return
    }

    setError(null)
    setIsUploading(true)
    try {
      const url = await uploadShopImage(shopId, kind, file)
      onChange(url)
      toast(`${label} uploaded`, { tone: 'success' })
    } catch (uploadError) {
      const message = getAuthErrorMessage(uploadError)
      setError(message)
      toast(`Could not upload ${label.toLowerCase()}`, {
        tone: 'error',
        description: message,
      })
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-foreground">{label}</p>
          <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
        </div>
        <span className="rounded-full border border-border px-2.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          Optional
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-4">
        <div
          className={cn(
            'grid shrink-0 place-items-center overflow-hidden rounded-xl border border-dashed border-border bg-muted/60',
            kind === 'logo' ? 'size-24' : 'aspect-[16/9] w-full max-w-xs',
          )}
        >
          {value ? (
            <img src={value} alt={`${label} preview`} className="size-full object-cover" />
          ) : (
            <div className="flex flex-col items-center gap-1 text-muted-foreground">
              <ImagePlus className="size-5" aria-hidden="true" />
              <span className="text-[0.6rem] font-semibold uppercase tracking-[0.14em]">
                No image
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-col items-start gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            loading={isUploading}
            onClick={() => inputRef.current?.click()}
          >
            <Upload aria-hidden="true" />
            {value ? 'Replace image' : 'Upload image'}
          </Button>
          {value && !isUploading && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                onChange(null)
                setError(null)
              }}
            >
              <Trash2 aria-hidden="true" />
              Remove
            </Button>
          )}
          <p className="text-[0.65rem] text-muted-foreground">JPEG, PNG or WebP · max 5 MB</p>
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
        className="sr-only"
        onChange={(event) => void handleFileChange(event)}
      />
    </div>
  )
}
