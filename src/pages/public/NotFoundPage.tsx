import { Link } from 'react-router-dom'
import { buttonVariants } from '@/components/ui/button'

export default function NotFoundPage() {
  return (
    <div className="shell grid min-h-[60vh] place-items-center py-16">
      <div className="max-w-lg text-center">
        <p aria-hidden="true" className="text-[6rem] font-black leading-none text-primary/15">
          404
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
          This route wandered off
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          The page you are looking for does not exist or has been moved.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link to="/" className={buttonVariants()}>
            Back home
          </Link>
          <Link to="/vehicles" className={buttonVariants({ variant: 'outline' })}>
            Explore rides
          </Link>
        </div>
      </div>
    </div>
  )
}
