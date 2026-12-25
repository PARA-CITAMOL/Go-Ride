import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  BadgeCheck,
  ClipboardList,
  Motorbike,
  Store,
  UserPlus,
  Users,
} from 'lucide-react'
import type { ComponentType } from 'react'
import { Link } from 'react-router-dom'
import { EmptyStateCard } from '@/components/common/EmptyStateCard'
import { PageHeading } from '@/components/common/PageHeading'
import { InfoNote } from '@/components/common/InfoNote'
import { Reveal } from '@/components/common/Reveal'
import { StatTile } from '@/components/common/StatTile'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  adminBookingStatusLabel,
  fetchAdminOverview,
} from '@/features/admin/services/adminService'
import type {
  AdminActivityItem,
  AdminMonthlyPoint,
  AdminOverview,
} from '@/features/admin/types'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { getAuthErrorMessage } from '@/features/auth/lib/authErrors'
import type { BookingStatus } from '@/features/bookings/types'
import { cn } from '@/lib/utils'

const pipelineOrder: BookingStatus[] = ['pending', 'confirmed', 'completed', 'rejected', 'cancelled']

const pipelineBar: Record<BookingStatus, string> = {
  pending: 'bg-amber-400',
  confirmed: 'bg-emerald-500',
  completed: 'bg-teal-600',
  rejected: 'bg-red-500',
  cancelled: 'bg-slate-400',
}

const activityIcon: Record<AdminActivityItem['kind'], ComponentType<{ className?: string }>> = {
  account: UserPlus,
  shop: Store,
  vehicle: Motorbike,
  booking: ClipboardList,
}

const activityTone: Record<AdminActivityItem['kind'], string> = {
  account: 'bg-sky-500 text-white',
  shop: 'bg-violet-500 text-white',
  vehicle: 'bg-amber-400 text-amber-950',
  booking: 'bg-emerald-500 text-white',
}

const quickActionTone = [
  'bg-violet-500 text-white',
  'bg-amber-400 text-amber-950',
  'bg-primary text-white',
  'bg-sky-500 text-white',
]

function formatActivityTime(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function OverviewSkeleton() {
  return (
    <div className="mt-8 space-y-5" aria-hidden="true">
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Card key={item} className="space-y-3 p-6">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-10 w-20" />
            <Skeleton className="h-3 w-32" />
          </Card>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        {[0, 1].map((item) => (
          <Card key={item} className="space-y-4 p-7">
            <Skeleton className="h-4 w-36" />
            {[0, 1, 2, 3].map((row) => (
              <Skeleton key={row} className="h-3.5 w-full" />
            ))}
          </Card>
        ))}
      </div>
    </div>
  )
}

function PipelineCard({ data }: { data: AdminOverview }) {
  const total = data.bookings.total

  return (
    <Card className="h-full p-6 shadow-soft sm:p-7">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Booking pipeline</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Every request by current status, read live from the bookings table.
          </p>
        </div>
        <Link
          to="/admin/bookings"
          className="shrink-0 text-xs font-semibold text-primary underline-offset-4 hover:underline"
        >
          View all
        </Link>
      </div>

      {total === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-6">
          <p className="text-sm font-medium">No booking requests yet</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            Status distribution appears once travelers start sending rental requests.
          </p>
        </div>
      ) : (
        <ul className="mt-5 space-y-3.5">
          {pipelineOrder.map((status) => {
            const count = data.bookings[status]
            const percent = Math.round((count / total) * 100)
            return (
              <li key={status}>
                <Link
                  to={`/admin/bookings?status=${status}`}
                  className="group block rounded-xl p-1.5 transition-colors hover:bg-sand/50"
                >
                  <span className="flex items-center justify-between gap-3 text-sm">
                    <span className="inline-flex items-center gap-2 font-medium">
                      <span
                        aria-hidden="true"
                        className={cn('size-2.5 rounded-full', pipelineBar[status])}
                      />
                      {adminBookingStatusLabel(status)}
                    </span>
                    <span className="text-muted-foreground">
                      <span className="font-semibold text-foreground">{count}</span> · {percent}%
                    </span>
                  </span>
                  <span className="mt-2 block h-2.5 overflow-hidden rounded-full bg-muted">
                    <span
                      className={cn('block h-full rounded-full', pipelineBar[status])}
                      style={{ width: `${percent}%` }}
                    />
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

function MonthlyChart({
  points,
  title,
  description,
  tone,
  unitLabel,
}: {
  points: AdminMonthlyPoint[]
  title: string
  description: string
  tone: string
  unitLabel: string
}) {
  const total = points.reduce((sum, point) => sum + point.count, 0)
  const max = Math.max(...points.map((point) => point.count), 1)

  return (
    <Card className="h-full p-6 shadow-soft sm:p-7">
      <h2 className="text-base font-semibold">{title}</h2>
      <p className="mt-1 text-xs text-muted-foreground">{description}</p>

      {total === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-border bg-muted/30 px-4 py-6">
          <p className="text-sm font-medium">Not enough history yet</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            This chart fills in as new {unitLabel} are recorded.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-6 flex h-44 items-end gap-2.5" aria-hidden="true">
            {points.map((point) => (
              <div key={point.key} className="flex h-full flex-1 flex-col justify-end gap-1.5">
                <span className="text-center text-[0.68rem] font-semibold text-muted-foreground">
                  {point.count > 0 ? point.count : ''}
                </span>
                <div
                  className={cn('w-full rounded-t-lg transition-all duration-300', tone)}
                  style={{ height: `${Math.max((point.count / max) * 100, 2)}%` }}
                />
                <span className="text-center text-[0.66rem] font-medium uppercase tracking-wide text-muted-foreground">
                  {point.label}
                </span>
              </div>
            ))}
          </div>
          <p className="sr-only">
            {points.map((point) => `${point.label}: ${point.count}`).join(', ')}
          </p>
        </>
      )}
    </Card>
  )
}

function ActivityCard({ items }: { items: AdminActivityItem[] }) {
  return (
    <Card className="p-6 shadow-soft sm:p-7">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Recent activity</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Latest account, shop, listing and booking records by their stored timestamps.
          </p>
        </div>
        <Badge variant="outline" className="shrink-0">
          {items.length}
        </Badge>
      </div>

      {items.length === 0 ? (
        <div className="mt-4">
          <EmptyStateCard
            icon={ClipboardList}
            title="No platform activity yet"
            description="New accounts, shop applications, listings and booking requests will appear here as they are created."
            className="border-dashed shadow-none"
          />
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-border/70">
          {items.map((item) => {
            const Icon = activityIcon[item.kind]
            const content = (
              <>
                <span
                  className={cn(
                    'mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl',
                    activityTone[item.kind],
                  )}
                >
                  <Icon className="size-4.5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{item.title}</span>
                  <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                    {item.description}
                  </span>
                  <time
                    dateTime={item.at}
                    className="mt-0.5 block text-[0.68rem] text-muted-foreground"
                  >
                    {formatActivityTime(item.at)}
                  </time>
                </span>
                {item.to && (
                  <ArrowRight
                    className="mt-1 size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                )}
              </>
            )

            return (
              <li key={item.id}>
                {item.to ? (
                  <Link
                    to={item.to}
                    className="group -mx-2 flex items-start gap-3.5 rounded-xl px-2 py-3.5 transition-colors hover:bg-sand/50"
                  >
                    {content}
                  </Link>
                ) : (
                  <div className="-mx-2 flex items-start gap-3.5 px-2 py-3.5">{content}</div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

export default function AdminOverviewPage() {
  const overviewQuery = useQuery({
    queryKey: ['admin-overview'],
    queryFn: fetchAdminOverview,
  })

  const data = overviewQuery.data

  return (
    <div>
      <Reveal>
        <PageHeading
          size="compact"
          eyebrow="Admin overview"
          title="Platform operations"
          description="Live marketplace totals, moderation queues and booking activity across RideLocal."
        />
      </Reveal>

      {overviewQuery.isLoading && <OverviewSkeleton />}

      {overviewQuery.isError && (
        <div className="mt-8">
          <FormAlert tone="error" title="Could not load platform data">
            {getAuthErrorMessage(overviewQuery.error)}
          </FormAlert>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => void overviewQuery.refetch()}
          >
            Try again
          </Button>
        </div>
      )}

      {data && (
        <>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <Reveal delay={60}>
              <StatTile
                label="Registered users"
                hint={`${data.users.joinedLast30Days} joined in the last 30 days`}
                icon={Users}
                tone="sky"
                value={data.users.total}
              />
            </Reveal>
            <Reveal delay={120}>
              <StatTile
                label="Approved shops"
                hint={`${data.shops.pending} application${data.shops.pending === 1 ? '' : 's'} pending`}
                icon={BadgeCheck}
                tone="violet"
                value={data.shops.approved}
              />
            </Reveal>
            <Reveal delay={180}>
              <StatTile
                label="Vehicle listings"
                hint={`${data.vehicles.under_review} awaiting review`}
                icon={Motorbike}
                tone="amber"
                value={data.vehicles.total}
              />
            </Reveal>
            <Reveal delay={240}>
              <StatTile
                label="Booking requests"
                hint={`${data.bookings.pending} pending · ${data.bookings.confirmed} confirmed`}
                icon={ClipboardList}
                tone="primary"
                value={data.bookings.total}
              />
            </Reveal>
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <Reveal delay={300}>
              <PipelineCard data={data} />
            </Reveal>

            <Reveal delay={360}>
              <Card className="h-full p-6 shadow-soft sm:p-7">
                <h2 className="text-base font-semibold">Quick actions</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Jump straight to the queues that need an admin decision.
                </p>
                <ul className="mt-4 divide-y divide-border/70">
                  {[
                    {
                      label: 'Review shop applications',
                      hint: `${data.shops.pending} pending`,
                      to: '/admin/shops?status=pending',
                      icon: Store,
                    },
                    {
                      label: 'Review vehicle listings',
                      hint: `${data.vehicles.under_review} awaiting review`,
                      to: '/admin/vehicles?status=under_review',
                      icon: Motorbike,
                    },
                    {
                      label: 'Monitor bookings',
                      hint: `${data.bookings.total} total`,
                      to: '/admin/bookings',
                      icon: ClipboardList,
                    },
                    {
                      label: 'Manage users',
                      hint: `${data.users.total} accounts`,
                      to: '/admin/users',
                      icon: Users,
                    },
                  ].map((action, index) => (
                    <li key={action.to}>
                      <Link
                        to={action.to}
                        className="group -mx-2 flex items-center gap-3.5 rounded-xl px-2 py-3.5 transition-colors hover:bg-sand/50"
                      >
                        <span
                          className={cn(
                            'grid size-10 shrink-0 place-items-center rounded-xl transition-transform duration-300 group-hover:-translate-y-0.5',
                            quickActionTone[index % quickActionTone.length],
                          )}
                        >
                          <action.icon className="size-4.5" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold transition-colors group-hover:text-primary">
                            {action.label}
                          </span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">
                            {action.hint}
                          </span>
                        </span>
                        <ArrowRight
                          className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            </Reveal>
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <Reveal delay={420}>
              <MonthlyChart
                points={data.monthlyBookings}
                title="Monthly booking activity"
                description="Requests created per month over the last six months."
                tone="bg-primary"
                unitLabel="requests"
              />
            </Reveal>
            <Reveal delay={480}>
              <MonthlyChart
                points={data.monthlyRegistrations}
                title="New account registrations"
                description="Profiles created per month over the last six months."
                tone="bg-violet-500"
                unitLabel="accounts"
              />
            </Reveal>
          </div>

          <Reveal delay={540}>
            <div className="mt-5">
              <ActivityCard items={data.recentActivity} />
            </div>
          </Reveal>

          <Reveal delay={600}>
            <InfoNote className="mt-6">
              Every number and activity entry above comes from live records. Review entries show
              when a record was last reviewed and its current status.
            </InfoNote>
          </Reveal>
        </>
      )}
    </div>
  )
}
