import { Link } from 'react-router-dom'
import { Logo } from '@/components/common/Logo'
import { footerLinkGroups, site } from '@/lib/constants'

const currentYear = new Date().getFullYear()

export function SiteFooter() {
  return (
    <footer className="bg-ink text-cream">
      <div className="shell grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr] lg:gap-8">
        <div className="sm:col-span-2 lg:col-span-1">
          <Link
            to="/"
            aria-label="RideLocal home"
            className="inline-block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <Logo variant="light" />
          </Link>
          <p className="mt-5 max-w-xs text-sm leading-relaxed text-cream/60">
            {site.description}
          </p>
          <p className="mt-6 text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-cream/35">
            Marketplace for local rental shops
          </p>
        </div>

        {footerLinkGroups.map((group) => (
          <nav key={group.title} aria-label={group.title}>
            <h2 className="text-[0.66rem] font-semibold uppercase tracking-[0.2em] text-cream/40">
              {group.title}
            </h2>
            <ul className="mt-4 flex flex-col gap-2.5">
              {group.links.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="text-sm text-cream/70 transition-colors hover:text-white"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="border-t border-white/10">
        <div className="shell flex flex-col gap-2 py-6 text-xs text-cream/45 sm:flex-row sm:items-center sm:justify-between">
          <p>© {currentYear} RideLocal. All rights reserved.</p>
          <p>{site.tagline}</p>
        </div>
      </div>
    </footer>
  )
}
