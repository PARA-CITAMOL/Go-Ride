import type { LucideIcon } from 'lucide-react'
import {
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  CircleUserRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  UserRoundPlus,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Logo } from '@/components/common/Logo'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { UserAvatar } from '@/features/auth/components/UserAvatar'
import { NotificationBell } from '@/features/notifications/components/NotificationBell'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import { resolvePostAuthPath } from '@/features/auth/lib/roleRouting'
import { navLinks } from '@/lib/constants'
import { cn } from '@/lib/utils'

const primaryCta =
  'inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-[0_10px_24px_-14px_rgba(46,107,255,0.7)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-navy-soft hover:shadow-[0_14px_30px_-14px_rgba(46,107,255,0.75)] active:translate-y-0 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background'

interface AccountMenuItem {
  label: string
  to: string
  icon: LucideIcon
}

export function SiteHeader() {
  const [open, setOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState<string | null>(null)
  const { session, profile, shops, signOut } = useAuth()
  const menuRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  const accountHome = profile ? resolvePostAuthPath(profile, shops) : '/dashboard'

  const accountMenu: AccountMenuItem[] =
    profile?.role === 'customer'
      ? [
          { label: 'My dashboard', to: '/dashboard', icon: LayoutDashboard },
          { label: 'My bookings', to: '/dashboard/bookings', icon: CalendarDays },
          { label: 'Profile', to: '/dashboard/profile', icon: CircleUserRound },
          { label: 'Settings', to: '/dashboard/settings', icon: Settings },
        ]
      : [{ label: 'Dashboard', to: accountHome, icon: LayoutDashboard }]

  useEffect(() => {
    if (!open) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open])

  useEffect(() => {
    if (!accountOpen) return

    function handlePointerDown(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setAccountOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setAccountOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [accountOpen])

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
      setAccountOpen(false)
      setOpen(false)
    } catch (error) {
      setSignOutError(getAuthErrorMessage(error))
    } finally {
      setSigningOut(false)
    }
  }

  const closeMenus = () => {
    setOpen(false)
    setAccountOpen(false)
  }

  return (
    <header
      className={cn(
        'sticky top-0 z-50 border-b border-border bg-white/90 backdrop-blur-md transition-shadow duration-300',
        scrolled && 'shadow-[0_12px_32px_-28px_rgba(20,24,38,0.4)]',
      )}
    >
      <div className="shell flex h-16 items-center justify-between gap-4">
        <Link
          to="/"
          aria-label="RideLocal home"
          className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <Logo showTagline={false} />
        </Link>

        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {navLinks.map((link) => (
              <li key={link.to}>
                <NavLink
                  to={link.to}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex rounded-full px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground',
                      isActive && 'bg-ink text-white hover:bg-ink hover:text-white',
                    )
                  }
                >
                  {link.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          {session ? (
            <div className="relative flex items-center gap-2" ref={menuRef}>
              <NotificationBell />
              <button
                ref={triggerRef}
                type="button"
                onClick={() => setAccountOpen((value) => !value)}
                aria-haspopup="menu"
                aria-expanded={accountOpen}
                aria-controls={accountOpen ? 'account-menu' : undefined}
                className="inline-flex items-center gap-2 rounded-full border border-border bg-card py-1 pl-1 pr-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <UserAvatar
                  src={profile?.avatarUrl}
                  name={profile?.fullName ?? ''}
                  email={profile?.email ?? ''}
                  className="size-8"
                />
                <span className="max-w-28 truncate">
                  {profile?.fullName || 'Account'}
                </span>
                <ChevronDown
                  className={cn(
                    'size-4 text-muted-foreground transition-transform duration-200',
                    accountOpen && 'rotate-180',
                  )}
                  aria-hidden="true"
                />
                <span className="sr-only">Account menu</span>
              </button>

              {accountOpen && (
                <div
                  id="account-menu"
                  role="menu"
                  aria-label="Account menu"
                  className="animate-scale-in absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-border bg-card p-2 shadow-float"
                >
                  <div className="flex items-center gap-3 rounded-xl bg-muted px-3 py-2.5">
                    <UserAvatar
                      src={profile?.avatarUrl}
                      name={profile?.fullName ?? ''}
                      email={profile?.email ?? ''}
                      className="size-9"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {profile?.fullName || 'RideLocal account'}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{profile?.email}</p>
                    </div>
                  </div>

                  <div className="mt-1.5 flex flex-col">
                    {accountMenu.map((item) => (
                      <Link
                        key={item.to}
                        to={item.to}
                        role="menuitem"
                        onClick={closeMenus}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-foreground/80 transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                      >
                        <item.icon className="size-4 text-muted-foreground" aria-hidden="true" />
                        {item.label}
                      </Link>
                    ))}
                  </div>

                  {signOutError && (
                    <p role="alert" className="px-3 py-1.5 text-xs font-medium text-red-700">
                      {signOutError}
                    </p>
                  )}

                  <div className="mt-1.5 border-t border-border pt-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handleSignOut()}
                      disabled={signingOut}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-foreground/80 transition-colors hover:bg-muted hover:text-foreground disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                    >
                      <LogOut className="size-4 text-muted-foreground" aria-hidden="true" />
                      {signingOut ? 'Signing out…' : 'Sign out'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link
              to="/login"
              className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Log in
            </Link>
          )}

          <Link to="/vehicles" className={primaryCta}>
            Find a ride
            <ArrowUpRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls={open ? 'mobile-menu' : undefined}
          aria-label={open ? 'Close menu' : 'Open menu'}
          className="grid size-10 place-items-center rounded-xl border border-border bg-card text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 lg:hidden"
        >
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>

      {open && (
        <div
          id="mobile-menu"
          className="animate-slide-down border-t border-border bg-card lg:hidden"
        >
          <nav aria-label="Mobile" className="shell py-5">
            <ul className="flex flex-col">
              {navLinks.map((link) => (
                <li key={link.to}>
                  <NavLink
                    to={link.to}
                    onClick={closeMenus}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center justify-between border-b border-border py-3.5 text-[0.95rem] font-medium text-foreground/75 transition-colors hover:text-foreground',
                        isActive && 'text-primary',
                      )
                    }
                  >
                    {link.label}
                    <ArrowUpRight className="size-4 text-muted-foreground" aria-hidden="true" />
                  </NavLink>
                </li>
              ))}
              <li>
                <Link
                  to="/contact"
                  onClick={closeMenus}
                  className="flex items-center justify-between py-3.5 text-[0.95rem] font-medium text-foreground/75 transition-colors hover:text-foreground"
                >
                  Contact
                  <ArrowUpRight className="size-4 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            </ul>

            {session && (
              <div className="mt-5 rounded-2xl border border-border bg-muted p-3">
                <div className="flex items-center gap-3 px-1 pb-2">
                  <UserAvatar
                    src={profile?.avatarUrl}
                    name={profile?.fullName ?? ''}
                    email={profile?.email ?? ''}
                    className="size-10"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {profile?.fullName || 'RideLocal account'}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{profile?.email}</p>
                  </div>
                </div>
                <ul className="flex flex-col">
                  {accountMenu.map((item) => (
                    <li key={item.to}>
                      <Link
                        to={item.to}
                        onClick={closeMenus}
                        className="flex items-center gap-2.5 rounded-lg px-2 py-2.5 text-sm font-medium text-foreground/80 transition-colors hover:bg-card hover:text-foreground"
                      >
                        <item.icon className="size-4 text-muted-foreground" aria-hidden="true" />
                        {item.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {signOutError && (
              <p role="alert" className="mt-3 text-xs font-medium text-red-700">
                {signOutError}
              </p>
            )}

            <div className="mt-5 grid gap-2">
              {session ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  disabled={signingOut}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-border bg-card text-sm font-semibold text-foreground transition-colors hover:bg-muted disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <LogOut className="size-4" aria-hidden="true" />
                  {signingOut ? 'Signing out…' : 'Sign out'}
                </button>
              ) : (
                <>
                  <Link
                    to="/login"
                    onClick={closeMenus}
                    className="inline-flex h-11 items-center justify-center rounded-full border border-border bg-card text-sm font-semibold text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    Log in
                  </Link>
                  <Link
                    to="/register"
                    onClick={closeMenus}
                    className="inline-flex h-11 items-center justify-center gap-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <UserRoundPlus className="size-4" aria-hidden="true" />
                    Create an account
                  </Link>
                </>
              )}
              <Link
                to="/vehicles"
                onClick={closeMenus}
                className={cn(primaryCta, 'h-11 w-full')}
              >
                Find a ride
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  )
}
