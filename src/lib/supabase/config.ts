const rawUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
const rawKey =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
  import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ||
  ''

function looksLikeSecretKey(key: string) {
  if (key.startsWith('sb_secret_')) return true

  const segments = key.split('.')
  if (segments.length !== 3) return false

  try {
    const payload = JSON.parse(atob(segments[1].replace(/-/g, '+').replace(/_/g, '/'))) as {
      role?: string
    }
    return payload.role === 'service_role'
  } catch {
    return false
  }
}

const unsafeKey = rawKey.length > 0 && looksLikeSecretKey(rawKey)
const configured = Boolean(rawUrl && rawKey) && !unsafeKey

const missingVariables = [
  ...(!rawUrl ? ['VITE_SUPABASE_URL'] : []),
  ...(!rawKey ? ['VITE_SUPABASE_PUBLISHABLE_KEY'] : []),
]

const setupMessage = unsafeKey
  ? 'The configured Supabase key is a secret/service key. Remove it and use the publishable (or legacy anon) key instead. Secret keys must never reach the browser.'
  : `Supabase is not configured yet. Add ${missingVariables.join(' and ')} to a local .env file (see .env.example), then restart the dev server.`

export const supabaseConfig = {
  url: rawUrl,
  publishableKey: rawKey,
  isConfigured: configured,
  unsafeKey,
  missingVariables,
  setupMessage,
} as const

export const SUPABASE_SETUP_DOCS = 'See supabase/README.md for the full setup steps.'
