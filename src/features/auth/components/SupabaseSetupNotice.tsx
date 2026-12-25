import { useAuth } from '../hooks/useAuth'
import { FormAlert } from './FormAlert'

export function SupabaseSetupNotice() {
  const { isConfigured, setupMessage } = useAuth()

  if (isConfigured) return null

  return (
    <FormAlert tone="info" title="Supabase setup required" className="mb-6">
      <p>{setupMessage}</p>
      <p className="mt-2 text-xs text-muted-foreground">
        Copy <code className="rounded bg-card px-1 py-0.5">.env.example</code> to{' '}
        <code className="rounded bg-card px-1 py-0.5">.env</code> and restart the dev server.
        Full steps are in <code className="rounded bg-card px-1 py-0.5">supabase/README.md</code>.
      </p>
    </FormAlert>
  )
}
