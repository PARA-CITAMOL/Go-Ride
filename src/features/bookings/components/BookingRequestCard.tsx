import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CalendarDays, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { useToast } from '@/components/ui/toast'
import { AuthField } from '@/features/auth/components/AuthField'
import { FormAlert } from '@/features/auth/components/FormAlert'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { BookingPriceBreakdown } from '@/features/finance/components/BookingPriceBreakdown'
import { PaymentStatusBadge } from '@/features/finance/components/PaymentStatusBadge'
import { computeBookingFinancials } from '@/features/finance/lib/money'
import type { VehicleWithShop } from '@/features/vehicles/types'
import { BookingStatusBadge } from './BookingStatusBadge'
import { getBookingErrorMessage } from '../lib/bookingErrors'
import {
  estimateRentalPrice,
  formatBookingDate,
  formatBookingTime,
  formatMoney,
  todayInDhaka,
} from '../lib/bookingMath'
import { bookingRequestSchema } from '../schemas/bookingSchemas'
import type { BookingRequestValues } from '../schemas/bookingSchemas'
import { createBookingRequest } from '../services/bookingService'
import type { Booking } from '../types'

const textareaClass =
  'mt-2 min-h-24 w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-sm text-foreground transition-colors placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/25 aria-[invalid=true]:border-red-400'

function BookingSuccess({
  booking,
  onRequestAnother,
}: {
  booking: Booking
  onRequestAnother: () => void
}) {
  return (
    <div className="animate-scale-in rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-950">
      <p className="text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-emerald-700">
        Request sent
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <p className="text-2xl font-bold tracking-tight">{booking.bookingReference}</p>
        <BookingStatusBadge status={booking.status} className="bg-white/70" />
      </div>
      <p className="mt-3 text-sm leading-relaxed text-emerald-900">
        {booking.shopName} will review your request and confirm availability. Nothing is
        reserved until the shop confirms.
      </p>
      <dl className="mt-4 grid gap-2 text-xs sm:grid-cols-2">
        <div>
          <dt className="font-semibold uppercase tracking-[0.12em] text-emerald-700">
            Pickup
          </dt>
          <dd className="mt-0.5">
            {formatBookingDate(booking.pickupDate)} · {formatBookingTime(booking.pickupTime)}
          </dd>
        </div>
        <div>
          <dt className="font-semibold uppercase tracking-[0.12em] text-emerald-700">
            Return
          </dt>
          <dd className="mt-0.5">
            {formatBookingDate(booking.returnDate)}
            {booking.returnTime ? ` · ${formatBookingTime(booking.returnTime)}` : ''}
          </dd>
        </div>
        <div>
          <dt className="font-semibold uppercase tracking-[0.12em] text-emerald-700">
            Rental days
          </dt>
          <dd className="mt-0.5">{booking.rentalDuration}</dd>
        </div>
        <div>
          <dt className="font-semibold uppercase tracking-[0.12em] text-emerald-700">
            Estimated rent
          </dt>
          <dd className="mt-0.5">{formatMoney(booking.estimatedRentalPrice)}</dd>
        </div>
      </dl>
      <div className="mt-4">
        <PaymentStatusBadge status={booking.paymentStatus} className="bg-white/70" />
      </div>
      <BookingPriceBreakdown
        breakdown={booking}
        audience="customer"
        className="mt-3 border-emerald-200 bg-white/70"
      />
      <div className="mt-5 flex flex-wrap gap-2">
        <Link
          to={`/dashboard/bookings/${booking.id}`}
          className="inline-flex h-9 items-center justify-center rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-navy-soft"
        >
          View booking details
        </Link>
        <Button variant="outline" size="sm" onClick={onRequestAnother}>
          Request other dates
        </Button>
      </div>
    </div>
  )
}

export function BookingRequestCard({ vehicle }: { vehicle: VehicleWithShop }) {
  const { user, profile, isConfigured } = useAuth()
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [created, setCreated] = useState<Booking | null>(null)
  const today = todayInDhaka()

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<BookingRequestValues>({
    resolver: zodResolver(bookingRequestSchema),
    defaultValues: {
      pickupDate: '',
      returnDate: '',
      pickupTime: '09:00',
      returnTime: '18:00',
      customerName: profile?.fullName ?? '',
      customerPhone: profile?.phone ?? '',
      customerEmail: profile?.email ?? '',
      customerNotes: '',
    },
  })

  const pickupDate = watch('pickupDate')
  const returnDate = watch('returnDate')
  const estimate =
    pickupDate && returnDate
      ? estimateRentalPrice(vehicle.dailyPrice, pickupDate, returnDate)
      : null
  const advancePercentage = vehicle.shop?.advancePercentage ?? 0
  const preview = estimate
    ? computeBookingFinancials({
        rentalSubtotal: estimate.total,
        advancePercentage,
      })
    : null

  const createMutation = useMutation({
    mutationFn: (values: BookingRequestValues) =>
      createBookingRequest({
        vehicleId: vehicle.id,
        pickupDate: values.pickupDate,
        returnDate: values.returnDate,
        pickupTime: values.pickupTime,
        returnTime: values.returnTime.trim() ? values.returnTime : null,
        customerName: values.customerName,
        customerPhone: values.customerPhone,
        customerEmail: values.customerEmail,
        customerNotes: values.customerNotes.trim() ? values.customerNotes : null,
      }),
    onSuccess: (booking) => {
      setCreated(booking)
      queryClient.invalidateQueries({ queryKey: ['customer-bookings'] })
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
      toast('Booking request sent', {
        tone: 'success',
        description: `Reference ${booking.bookingReference}. The shop will respond soon.`,
      })
    },
  })

  const heading = (
    <CardHeader>
      <CardTitle className="flex items-center gap-2.5">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-secondary text-primary">
          <CalendarDays className="size-4" aria-hidden="true" />
        </span>
        Request this ride
      </CardTitle>
      <CardDescription>
        Send a rental request to {vehicle.shop?.name ?? 'the shop'}. They review availability
        and eligibility before confirming. Nothing is reserved yet.
      </CardDescription>
    </CardHeader>
  )

  if (!user) {
    return (
      <Card id="request">
        {heading}
        <CardContent className="space-y-4">
          <FormAlert tone="info" title="Sign in to request this ride">
            Booking requests are tied to your RideLocal account so you and the shop can track
            them. Sign in, then come back to this page.
          </FormAlert>
          <div className="flex flex-wrap gap-2">
            <Link
              to={`/login?redirect=${encodeURIComponent(`/vehicles/${vehicle.id}`)}`}
              className="inline-flex h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-navy-soft"
            >
              Log in to request
            </Link>
            <Link
              to="/register"
              className="inline-flex h-11 items-center justify-center rounded-full border border-border px-5 text-sm font-semibold text-foreground transition-colors hover:bg-muted"
            >
              Create an account
            </Link>
          </div>
        </CardContent>
      </Card>
    )
  }

  if (created) {
    return (
      <Card id="request" className="border-emerald-200 shadow-soft">
        <CardHeader>
          <CardTitle>Your request is with the shop</CardTitle>
          <CardDescription>
            You will get an in-app notification when {created.shopName} responds.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <BookingSuccess booking={created} onRequestAnother={() => setCreated(null)} />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card id="request">
      {heading}
      <CardContent>
        {createMutation.isError && (
          <FormAlert tone="error" className="mb-5">
            {getBookingErrorMessage(createMutation.error)}
          </FormAlert>
        )}

        <form
          noValidate
          className="space-y-5"
          onSubmit={handleSubmit((values) => createMutation.mutate(values))}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <AuthField
              label="Pickup date"
              type="date"
              min={today}
              error={errors.pickupDate?.message}
              {...register('pickupDate')}
            />
            <AuthField
              label="Return date"
              type="date"
              min={pickupDate || today}
              error={errors.returnDate?.message}
              {...register('returnDate')}
            />
            <AuthField
              label="Pickup time"
              type="time"
              error={errors.pickupTime?.message}
              {...register('pickupTime')}
            />
            <AuthField
              label="Return time"
              type="time"
              hint="Optional — the shop can agree a time with you."
              error={errors.returnTime?.message}
              {...register('returnTime')}
            />
          </div>

          <p className="-mt-1 text-xs text-muted-foreground">
            Rental days are counted by calendar day: pickup on the 1st and return on the 3rd
            is 2 days.
          </p>

          <div className="rounded-xl border border-primary/10 bg-secondary/50 px-4 py-3 text-sm">
            {estimate && preview ? (
              <>
                <p className="font-medium text-foreground">
                  Estimated rental: {estimate.days} {estimate.days === 1 ? 'day' : 'days'} ×{' '}
                  {formatMoney(vehicle.dailyPrice)} ={' '}
                  <span className="font-bold">{formatMoney(estimate.total)}</span>
                </p>
                {vehicle.securityDeposit != null && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Refundable security deposit set by the shop:{' '}
                    {formatMoney(vehicle.securityDeposit)}. Paid directly to the shop.
                  </p>
                )}
                <p className="mt-1 text-xs text-muted-foreground">
                  This is an estimate. The shop confirms the final price and deposit when it
                  responds.
                </p>
                <BookingPriceBreakdown
                  breakdown={preview}
                  audience="customer"
                  className="mt-3 bg-card/80"
                />
              </>
            ) : (
              <p className="text-xs text-muted-foreground">
                Choose a pickup and return date to see your estimated rental price and advance.
              </p>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <AuthField
              label="Your name"
              autoComplete="name"
              error={errors.customerName?.message}
              {...register('customerName')}
            />
            <AuthField
              label="Phone number"
              type="tel"
              autoComplete="tel"
              placeholder="01XXXXXXXXX"
              error={errors.customerPhone?.message}
              {...register('customerPhone')}
            />
          </div>
          <AuthField
            label="Email address"
            type="email"
            autoComplete="email"
            error={errors.customerEmail?.message}
            {...register('customerEmail')}
          />

          <div>
            <Label htmlFor="booking-notes">Message to the shop (optional)</Label>
            <textarea
              id="booking-notes"
              placeholder="Anything the shop should know — riding experience, preferred handover time, gear questions."
              className={textareaClass}
              aria-invalid={Boolean(errors.customerNotes)}
              aria-describedby={errors.customerNotes ? 'booking-notes-error' : undefined}
              {...register('customerNotes')}
            />
            {errors.customerNotes && (
              <p id="booking-notes-error" role="alert" className="mt-1.5 text-xs font-medium text-red-600">
                {errors.customerNotes.message}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-border bg-card px-4 py-3">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              <ShieldCheck className="size-3.5 text-primary" aria-hidden="true" />
              Before you request
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs leading-relaxed text-muted-foreground">
              <li>You must be 18+ with a valid motorcycle licence, checked in person at handover.</li>
              <li>The shop may decline if the ride is unavailable or you do not meet its rental rules.</li>
              <li>A request is not a confirmation and does not reserve the ride.</li>
              <li>Never send licence or ID documents through RideLocal — the shop checks them at pickup.</li>
            </ul>
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={!isConfigured}
            loading={createMutation.isPending}
          >
            {createMutation.isPending ? 'Sending request…' : 'Send rental request'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
