import { ArrowRight, Compass, Store } from 'lucide-react'
import { Link } from 'react-router-dom'
import { InfoNote } from '@/components/common/InfoNote'
import { Reveal } from '@/components/common/Reveal'
import { buttonVariants } from '@/components/ui/button'
import { AuthShell } from '@/features/auth/components/AuthShell'

export default function RegisterPage() {
  return (
    <AuthShell
      eyebrow="Get started"
      title="Join RideLocal"
      description="Choose how you want to use the marketplace. Both paths use the same secure email account."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-primary hover:underline">
            Go to login
          </Link>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Reveal delay={60}>
          <div className="card-hover group flex h-full flex-col rounded-2xl border border-border bg-background p-5">
            <span className="grid size-10 place-items-center rounded-xl bg-sand text-primary transition-transform duration-300 group-hover:-translate-y-0.5">
              <Compass className="size-5" strokeWidth={1.7} aria-hidden="true" />
            </span>
            <h2 className="mt-3 text-base font-semibold">I&apos;m here to ride</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              Create a traveler account to manage your profile and booking requests.
            </p>
            <Link
              to="/register/customer"
              className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-semibold text-primary hover:underline"
            >
              Create a customer account
              <ArrowRight
                className="size-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
        </Reveal>

        <Reveal delay={140}>
          <div className="card-hover group flex h-full flex-col rounded-2xl border border-border bg-background p-5">
            <span className="grid size-10 place-items-center rounded-xl bg-sand text-primary transition-transform duration-300 group-hover:-translate-y-0.5">
              <Store className="size-5" strokeWidth={1.7} aria-hidden="true" />
            </span>
            <h2 className="mt-3 text-base font-semibold">I run a rental shop</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              Apply as a partner. Shop tools stay locked until the RideLocal team verifies
              your business.
            </p>
            <Link
              to="/register/partner"
              className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-semibold text-primary hover:underline"
            >
              Apply as a rental shop
              <ArrowRight
                className="size-4 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
        </Reveal>
      </div>

      <InfoNote className="mt-5">
        Shop applications are reviewed by the RideLocal team before partner tools unlock.
      </InfoNote>

      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/login" className={buttonVariants({ variant: 'outline' })}>
          Login instead
        </Link>
        <Link to="/contact" className={buttonVariants({ variant: 'ghost' })}>
          Talk to us
        </Link>
      </div>
    </AuthShell>
  )
}
