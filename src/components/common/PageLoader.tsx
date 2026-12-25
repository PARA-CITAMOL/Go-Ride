export function PageLoader() {
  return (
    <div className="grid min-h-[55vh] place-items-center" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-4">
        <span className="relative grid size-11 place-items-center">
          <span className="absolute inset-0 rounded-full border-2 border-border" aria-hidden="true" />
          <span
            className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-primary"
            aria-hidden="true"
          />
          <span
            className="animate-pulse-ring size-3 rounded-full bg-accent"
            aria-hidden="true"
          />
        </span>
        <span className="text-[0.65rem] font-semibold uppercase tracking-[0.24em] text-muted-foreground">
          Loading
        </span>
      </div>
    </div>
  )
}
