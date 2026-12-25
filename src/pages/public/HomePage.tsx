import { Sparkles } from 'lucide-react'
import coastImage from '@/assets/images/coast-scooter-wide.jpg'
import coastImageSmall from '@/assets/images/coast-scooter-wide-sm.jpg'
import { Reveal } from '@/components/common/Reveal'
import { CategorySection } from '@/features/home/components/CategorySection'
import { HeroContent } from '@/features/home/components/HeroContent'
import { HowItWorks } from '@/features/home/components/HowItWorks'
import { PopularRides } from '@/features/home/components/PopularRides'
import { WhyRideLocal } from '@/features/home/components/WhyRideLocal'
import { SearchForm } from '@/features/vehicles/components/SearchForm'

export default function HomePage() {
  return (
    <div className="bg-background">
      <section className="shell pb-12 pt-6 sm:pt-8 lg:pt-10">
        <div className="relative overflow-hidden rounded-3xl border border-border shadow-float">
          <img
            src={coastImage}
            srcSet={`${coastImageSmall} 800w, ${coastImage} 1600w`}
            sizes="(min-width: 1280px) 1200px, 100vw"
            alt="A white electric scooter parked on a seafront path beside a stone wall, with turquoise sea and islands under a blue sky"
            width={1600}
            height={900}
            loading="eager"
            decoding="async"
            fetchPriority="high"
            className="absolute inset-0 size-full object-cover object-right-bottom"
          />

          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-primary/85 via-primary/30 to-transparent"
          />

          <span className="absolute left-5 top-5 z-20 inline-flex items-center gap-2 rounded-full border border-white/70 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-soft backdrop-blur-md sm:left-8 sm:top-7 lg:left-12 lg:top-8">
            <Sparkles className="size-3.5 text-primary" aria-hidden="true" />
            Local bike &amp; scooter marketplace
          </span>

          <div className="relative z-10 flex min-h-[26rem] flex-col justify-end px-6 pb-7 pt-16 sm:min-h-[32rem] sm:px-10 sm:pb-10 lg:min-h-[36rem] lg:px-14 lg:pb-12">
            <HeroContent />
          </div>
        </div>

        <div className="pt-6 sm:pt-8">
          <Reveal delay={200} className="relative z-30">
            <SearchForm />
          </Reveal>
        </div>
      </section>

      <Reveal delay={60}>
        <CategorySection />
      </Reveal>
      <HowItWorks />
      <WhyRideLocal />
      <PopularRides />
    </div>
  )
}
