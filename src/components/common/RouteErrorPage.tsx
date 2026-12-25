import { Link, isRouteErrorResponse, useRouteError } from 'react-router-dom'
import { Logo } from '@/components/common/Logo'
import { buttonVariants } from '@/components/ui/button'

export function RouteErrorPage() {
  const error = useRouteError()
  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : 'An unexpected error occurred.'

  return (
    <div className="grid min-h-svh place-items-center px-5 py-16">
      <div className="w-full max-w-md text-center">
        <Logo className="justify-center" />
        <h1 className="mt-8 text-3xl font-extrabold tracking-tight">Something went wrong</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          This page could not be loaded. Please try again or head back to the homepage.
        </p>
        {import.meta.env.DEV && (
          <p className="mt-4 rounded-xl border border-border bg-card px-4 py-2 text-xs text-muted-foreground">
            {message}
          </p>
        )}
        <Link to="/" className={`${buttonVariants()} mt-7`}>
          Back to RideLocal
        </Link>
      </div>
    </div>
  )
}
