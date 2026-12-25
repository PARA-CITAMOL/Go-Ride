import { ArrowRight, BadgeCheck, CalendarCheck, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const trustPoints = [
  { icon: BadgeCheck, label: 'Verified local shops' },
  { icon: Wallet, label: 'Transparent daily pricing' },
  { icon: CalendarCheck, label: 'Dates confirmed by the shop' },
]

export function HeroContent() {
  return (
    <div className="flex w-full flex-col gap-5">
      <div className="min-w-0">
        <h1
          className="animate-fade-up max-w-2xl text-[2.2rem] font-extrabold leading-[1.05] tracking-[-0.04em] text-white sm:text-[2.6rem] md:text-[2.9rem] xl:text-[3.2rem]"
          style={{ animationDelay: '80ms' }}
        >
          Explore your destination.
          <br />
          <span className="text-white/95">Ride on your terms.</span>
        </h1>

        <p
          className="animate-fade-up mt-4 max-w-lg text-sm leading-relaxed text-white/85 sm:text-base"
          style={{ animationDelay: '160ms' }}
        >
          Find bikes and scooters from approved rental shops near you. Compare daily
          prices, pick your dates, and book directly with the shop in minutes.
        </p>

        <ul
          className="animate-fade-up mt-5 flex flex-wrap items-center gap-x-5 gap-y-2.5"
          style={{ animationDelay: '280ms' }}
        >
          {trustPoints.map((point) => (
            <li key={point.label} className="flex items-center gap-1.5 text-xs font-medium text-white/85">
              <point.icon className="size-3.5 text-white/90" aria-hidden="true" />
              {point.label}
            </li>
          ))}
        </ul>
      </div>

      <div
        className="animate-fade-up flex flex-wrap items-center gap-3"
        style={{ animationDelay: '220ms' }}
      >
        <Link
          to="/vehicles"
          className={cn(
            buttonVariants({ size: 'lg' }),
            'bg-white text-ink shadow-[0_14px_30px_-18px_rgba(10,20,50,0.7)] hover:bg-white/90',
          )}
        >
          Browse all rides
          <ArrowRight aria-hidden="true" />
        </Link>
        <Link
          to="/register/partner"
          className={cn(
            buttonVariants({ variant: 'outline', size: 'lg' }),
            'border-white/40 bg-white/10 text-white shadow-none hover:border-white/60 hover:bg-white/20 hover:text-white',
          )}
        >
          List your shop
        </Link>
      </div>
    </div>
  )
}
