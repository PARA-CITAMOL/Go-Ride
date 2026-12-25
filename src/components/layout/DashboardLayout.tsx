import type { LucideIcon } from 'lucide-react'
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Motorbike,
  CircleUserRound,
  Settings,
  Star,
  Store,
  Users,
  Wallet,
} from 'lucide-react'
import { Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router-dom'
import { Logo } from '@/components/common/Logo'
import { PageLoader } from '@/components/common/PageLoader'
import { NotificationBell } from '@/features/notifications/components/NotificationBell'
import { UserAvatar } from '@/features/auth/components/UserAvatar'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import type { AppRole } from '@/features/auth/types'
import { cn } from '@/lib/utils'

type Workspace = 'customer' | 'shop' | 'admin'

const roleLabels: Record<AppRole, string> = {
  customer: 'Customer',
  shop_owner: 'Shop owner',
  admin: 'Platform admin',
}

interface WorkspaceNavItem {
  label: string
  to: string
  icon: LucideIcon
  end?: boolean
}

interface WorkspaceConfig {
  label: string
  title: string
  nav: WorkspaceNavItem[]
}

const workspaces: Record<Workspace, WorkspaceConfig> = {
  customer: {
    label: 'Customer space',
    title: 'Your travel hub',
    nav: [
      { label: 'Overview', to: '/dashboard', icon: LayoutDashboard, end: true },
      { label: 'Bookings', to: '/dashboard/bookings', icon: CalendarDays },
      { label: 'Profile', to: '/dashboard/profile', icon: CircleUserRound },
      { label: 'Settings', to: '/dashboard/settings', icon: Settings },
    ],
  },
  shop: {
    label: 'Shop workspace',
    title: 'Rental partner console',
    nav: [
      { label: 'Overview', to: '/shop/dashboard', icon: LayoutDashboard, end: true },
      { label: 'Vehicles', to: '/shop/vehicles', icon: Motorbike },
      { label: 'Bookings', to: '/shop/bookings', icon: ClipboardList },
      { label: 'Reviews', to: '/shop/reviews', icon: Star },
      { label: 'Payments', to: '/shop/finance', icon: Wallet },
      { label: 'Shop profile', to: '/shop/profile', icon: Store },
    ],
  },
  admin: {
    label: 'Admin console',
    title: 'Platform management',
    nav: [
      { label: 'Overview', to: '/admin', icon: LayoutDashboard, end: true },
      { label: 'Users', to: '/admin/users', icon: Users },
      { label: 'Shops', to: '/admin/shops', icon: Store },
      { label: 'Vehicles', to: '/admin/vehicles', icon: Motorbike },
      { label: 'Bookings', to: '/admin/bookings', icon: ClipboardList },
      { label: 'Finance', to: '/admin/finance', icon: Wallet },
      { label: 'Reviews', to: '/admin/reviews', icon: Star },
      { label: 'Settings', to: '/admin/settings', icon: Settings },
    ],
  },
}

export function DashboardLayout({ workspace }: { workspace: Workspace }) {
  const config = workspaces[workspace]
  const { profile, shops, signOut } = useAuth()
  const hasApprovedShop = shops.some(
    (access) => access.shop.verificationStatus === 'approved',
  )
  const navItems: WorkspaceNavItem[] =
    workspace === 'shop' && !hasApprovedShop
      ? [
          { label: 'Overview', to: '/shop/dashboard', icon: LayoutDashboard, end: true },
          { label: 'Application', to: '/shop/application', icon: ClipboardCheck },
          { label: 'Shop profile', to: '/shop/profile', icon: Store },
        ]
      : config.nav
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState<string | null>(null)
  const [scrolled, setScrolled] = useState(false)
  const location = useLocation()

  useEffect(() => {
    function handleScroll() {
      setScrolled(window.scrollY > 6)
    }

    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  async function handleSignOut() {
    setSigningOut(true)
    setSignOutError(null)
    try {
      await signOut()
    } catch (error) {
      setSignOutError(getAuthErrorMessage(error))
      setSigningOut(false)
    }
  }

  return (
    <div className="min-h-svh bg-background lg:grid lg:grid-cols-[17.5rem_1fr]">
      <aside className="sticky top-0 hidden h-svh flex-col overflow-hidden border-r border-border bg-card lg:flex">
        <div className="relative border-b border-border px-6 py-6">
          <Link
            to="/"
            aria-label="RideLocal home"
            className="inline-block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          >
            <Logo showTagline={false} />
          </Link>
          <p className="mt-6 text-[0.6rem] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
            {config.label}
          </p>
          <p className="mt-1 text-sm font-medium text-foreground">{config.title}</p>
        </div>

        <nav aria-label={config.label} className="flex-1 overflow-y-auto px-3 py-5">
          <ul className="flex flex-col gap-1">
            {navItems.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all duration-200',
                      isActive
                        ? 'bg-ink text-white'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                    )
                  }
                >
                  <item.icon
                    className="size-4.5 shrink-0 transition-transform duration-300 group-hover:scale-105"
                    aria-hidden="true"
                  />
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="border-t border-border p-4">
          <div className="rounded-2xl border border-border bg-background p-4 transition-colors duration-300 hover:border-primary/20">
            <div className="flex items-center gap-3">
              <span className="relative shrink-0">
                <UserAvatar
                  src={profile?.avatarUrl}
                  name={profile?.fullName ?? ''}
                  email={profile?.email ?? ''}
                  className="size-9 bg-primary/10 text-[0.68rem] font-semibold text-primary ring-1 ring-primary/15"
                />
                <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-card bg-emerald-500" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-foreground">
                  {profile?.fullName || 'RideLocal account'}
                </p>
                <p className="truncate text-[0.68rem] text-muted-foreground">{profile?.email}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between gap-2">
              <span className="rounded-full border border-border px-2 py-0.5 text-[0.58rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {profile ? roleLabels[profile.role] : 'Account'}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="inline-flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-[0.68rem] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-60"
              >
                <LogOut className="size-3.5" aria-hidden="true" />
                {signingOut ? 'Signing out…' : 'Sign out'}
              </button>
            </div>
            {signOutError && (
              <p role="alert" className="mt-2 text-[0.68rem] text-red-600">
                {signOutError}
              </p>
            )}
            <Link
              to="/"
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              Back to site
            </Link>
          </div>
        </div>
      </aside>

      <div className="flex min-h-svh min-w-0 flex-col">
        <header
          className={cn(
            'sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-md transition-shadow duration-300',
            scrolled && 'shadow-[0_10px_30px_-24px_rgba(20,24,38,0.45)]',
          )}
        >
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-10">
            <div className="flex min-w-0 items-center gap-3">
              <Link
                to="/"
                aria-label="RideLocal home"
                className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 lg:hidden"
              >
                <Logo showTagline={false} />
              </Link>
              <span className="hidden truncate text-sm font-semibold text-foreground lg:inline">
                {config.title}
              </span>
              <span className="hidden rounded-full border border-border bg-card px-2.5 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground sm:inline">
                {config.label}
              </span>
            </div>
            <div className="flex items-center gap-3 sm:gap-4">
              <NotificationBell />
              <Link
                to="/"
                className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
              >
                View marketplace
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground disabled:opacity-60 lg:hidden"
              >
                <LogOut className="size-3.5" aria-hidden="true" />
                <span className="sr-only">Sign out</span>
              </button>
            </div>
          </div>

          <nav aria-label={`${config.label} navigation`} className="lg:hidden">
            <ul className="flex gap-1 overflow-x-auto px-3 pb-3">
              {navItems.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all duration-200',
                        isActive
                          ? 'border-transparent bg-ink text-white'
                          : 'border-border bg-card text-muted-foreground hover:-translate-y-px hover:border-primary/25 hover:text-foreground',
                      )
                    }
                  >
                    <item.icon className="size-3.5" aria-hidden="true" />
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </header>

        <main className="relative flex-1 px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60rem_28rem_at_75%_-8%,rgba(46,107,255,0.06),transparent)]"
          />
          <div key={location.pathname} className="page-enter mx-auto w-full max-w-7xl">
            <Suspense fallback={<PageLoader />}>
              <Outlet />
            </Suspense>
          </div>
        </main>
      </div>

      <ScrollRestoration />
    </div>
  )
}
