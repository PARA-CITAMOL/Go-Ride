import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Search, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { EmptyStateCard } from '@/components/common/EmptyStateCard'
import { PageHeading } from '@/components/common/PageHeading'
import { InfoNote } from '@/components/common/InfoNote'
import { Reveal } from '@/components/common/Reveal'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { UserAvatar } from '@/features/auth/components/UserAvatar'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import { fetchProfilesForAdmin } from '@/features/auth/services/shopService'
import type { AppRole, Profile } from '@/features/auth/types'
import { cn } from '@/lib/utils'

type RoleFilter = 'all' | AppRole

const PAGE_SIZE = 15

const roleLabels: Record<AppRole, string> = {
  customer: 'Customer',
  shop_owner: 'Shop owner',
  admin: 'Admin',
}

const roleBadgeClass: Record<AppRole, string> = {
  customer: '',
  shop_owner: 'border-transparent bg-sand text-primary',
  admin: 'border-transparent bg-primary text-primary-foreground',
}

const roleOptions: Array<{ value: RoleFilter; label: string }> = [
  { value: 'all', label: 'All accounts' },
  { value: 'customer', label: 'Customers' },
  { value: 'shop_owner', label: 'Shop owners' },
  { value: 'admin', label: 'Admins' },
]

const roleDescriptions: Array<{ role: AppRole; name: string; description: string }> = [
  {
    role: 'customer',
    name: 'Customer',
    description: 'Travelers who browse rides, request bookings and manage their profile.',
  },
  {
    role: 'shop_owner',
    name: 'Rental shop owner',
    description:
      'Set automatically when a shop application is approved. Owners manage one rental business.',
  },
  {
    role: 'admin',
    name: 'Platform admin',
    description: 'RideLocal staff who review shops and listings and monitor platform activity.',
  },
]

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function isValidRole(value: string | null): value is AppRole {
  return value === 'customer' || value === 'shop_owner' || value === 'admin'
}

function UsersSkeleton() {
  return (
    <Card className="mt-3 divide-y divide-border">
      {[0, 1, 2, 3, 4, 5].map((row) => (
        <div key={row} className="flex items-center gap-4 p-4 sm:p-5">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-3 w-56 max-w-full" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
      ))}
    </Card>
  )
}

function UserIdentity({ user }: { user: Profile }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <UserAvatar
        src={user.avatarUrl}
        name={user.fullName}
        email={user.email}
        className="size-10 shrink-0"
      />
      <div className="min-w-0">
        <Link
          to={`/admin/users/${user.id}`}
          className="block truncate text-sm font-semibold hover:text-accent hover:underline"
        >
          {user.fullName || 'Unnamed account'}
        </Link>
        <p className="truncate text-xs text-muted-foreground">{user.email}</p>
      </div>
    </div>
  )
}

export default function AdminUsersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const initialRole = searchParams.get('role')
  const [roleFilter, setRoleFilter] = useState<RoleFilter>(
    isValidRole(initialRole) ? initialRole : 'all',
  )

  const usersQuery = useQuery({
    queryKey: ['admin-users'],
    queryFn: fetchProfilesForAdmin,
  })

  const users = useMemo(() => usersQuery.data ?? [], [usersQuery.data])

  const counts = useMemo(() => {
    const next: Record<RoleFilter, number> = {
      all: users.length,
      customer: 0,
      shop_owner: 0,
      admin: 0,
    }
    for (const user of users) next[user.role] += 1
    return next
  }, [users])

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    return users.filter((user) => {
      if (roleFilter !== 'all' && user.role !== roleFilter) return false
      if (!term) return true
      return [user.fullName, user.email, user.id]
        .filter((value): value is string => Boolean(value))
        .some((value) => value.toLowerCase().includes(term))
    })
  }, [users, roleFilter, search])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const start = (currentPage - 1) * PAGE_SIZE
  const visible = filtered.slice(start, start + PAGE_SIZE)
  const hasFilters = search.trim().length > 0 || roleFilter !== 'all'

  function changeRole(value: RoleFilter) {
    setRoleFilter(value)
    setPage(1)

    const next = new URLSearchParams(searchParams)
    if (value === 'all') next.delete('role')
    else next.set('role', value)
    setSearchParams(next, { replace: true })
  }

  function changeSearch(value: string) {
    setSearch(value)
    setPage(1)
  }

  function clearFilters() {
    setSearch('')
    setPage(1)
    setRoleFilter('all')
    const next = new URLSearchParams(searchParams)
    next.delete('role')
    setSearchParams(next, { replace: true })
  }

  return (
    <div>
      <Reveal>
        <PageHeading
          size="compact"
          eyebrow="Users"
          title="User management"
          description="Search every registered account, filter by role and open a profile to review related shops and bookings."
        />
      </Reveal>

      <div className="mt-6">
        <div className="relative max-w-md">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={search}
            onChange={(event) => changeSearch(event.target.value)}
            placeholder="Search by name, email or user ID"
            aria-label="Search accounts by name, email or user ID"
            className="pl-10"
          />
        </div>

        <div
          className="mt-4 flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Filter accounts by role"
        >
          {roleOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={roleFilter === option.value}
              onClick={() => changeRole(option.value)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors',
                roleFilter === option.value
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-card text-muted-foreground hover:border-primary/25 hover:text-foreground',
              )}
            >
              {option.label}
              <span
                className={cn(
                  'rounded-full px-1.5 text-[0.62rem]',
                  roleFilter === option.value
                    ? 'bg-primary-foreground/15 text-primary-foreground'
                    : 'bg-muted text-muted-foreground',
                )}
              >
                {counts[option.value]}
              </span>
            </button>
          ))}
        </div>
      </div>

      {usersQuery.isLoading && <UsersSkeleton />}

      {usersQuery.isError && (
        <div className="mt-6">
          <FormAlert tone="error" title="Could not load accounts">
            {getAuthErrorMessage(usersQuery.error)}
          </FormAlert>
          <Button variant="outline" className="mt-4" onClick={() => void usersQuery.refetch()}>
            Try again
          </Button>
        </div>
      )}

      {!usersQuery.isLoading && !usersQuery.isError && users.length === 0 && (
        <div className="mt-6">
          <EmptyStateCard
            icon={Users}
            title="No user accounts yet"
            description="Customer and shop owner accounts appear here after they register."
          />
        </div>
      )}

      {users.length > 0 && filtered.length === 0 && (
        <div className="mt-6">
          <EmptyStateCard
            icon={Search}
            title="No accounts match these filters"
            description="Try another name, email, user ID or role filter."
          >
            <Button variant="outline" onClick={clearFilters}>
              Clear filters
            </Button>
          </EmptyStateCard>
        </div>
      )}

      {visible.length > 0 && (
        <>
          <p className="mt-6 text-xs text-muted-foreground">
            Showing {start + 1}–{start + visible.length} of {filtered.length}{' '}
            {filtered.length === 1 ? 'account' : 'accounts'}
            {hasFilters ? ' matching your filters' : ''}
          </p>

          <Card className="mt-3 hidden overflow-hidden lg:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-sand/40 text-[0.62rem] uppercase tracking-[0.16em] text-muted-foreground">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">
                    Account
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Role
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Registered
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Phone
                  </th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">
                    Details
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {visible.map((user) => (
                  <tr key={user.id} className="transition-colors hover:bg-sand/25">
                    <td className="px-5 py-3.5">
                      <UserIdentity user={user} />
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge className={roleBadgeClass[user.role]}>{roleLabels[user.role]}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted-foreground">
                      {formatDate(user.createdAt)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-muted-foreground">
                      {user.phone || 'Not added'}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        to={`/admin/users/${user.id}`}
                        className={buttonVariants({ variant: 'outline', size: 'sm' })}
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>

          <div className="mt-3 space-y-3 lg:hidden">
            {visible.map((user) => (
              <Card key={user.id} className="p-4">
                <UserIdentity user={user} />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <Badge className={roleBadgeClass[user.role]}>{roleLabels[user.role]}</Badge>
                  <span className="text-[0.68rem] text-muted-foreground">
                    Joined {formatDate(user.createdAt)}
                  </span>
                </div>
                <Link
                  to={`/admin/users/${user.id}`}
                  className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'mt-3 w-full')}
                >
                  View account
                </Link>
              </Card>
            ))}
          </div>

          {totalPages > 1 && (
            <nav
              aria-label="Account pages"
              className="mt-4 flex items-center justify-between gap-3"
            >
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
                Previous
              </Button>
              <p className="text-xs text-muted-foreground">
                Page {currentPage} of {totalPages}
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
              >
                Next
                <ChevronRight className="size-4" aria-hidden="true" />
              </Button>
            </nav>
          )}
        </>
      )}

      <Reveal delay={160}>
        <Card className="card-hover mt-6 p-6">
          <h2 className="text-base font-semibold">Role model</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Access is separated by role, and every request is checked against your role.
          </p>
          <ul className="mt-4 divide-y divide-border">
            {roleDescriptions.map((role) => (
              <li
                key={role.role}
                className="flex flex-col gap-1.5 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-6"
              >
                <div>
                  <p className="text-sm font-medium">{role.name}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                    {role.description}
                  </p>
                </div>
                <Badge variant="outline" className="w-fit shrink-0">
                  Role-protected
                </Badge>
              </li>
            ))}
          </ul>
        </Card>
      </Reveal>

      <Reveal delay={220}>
        <InfoNote className="mt-6">
          Roles are assigned through the shop approval process and cannot be changed by account
          holders.
        </InfoNote>
      </Reveal>
    </div>
  )
}
