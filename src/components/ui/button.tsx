import { cva, type VariantProps } from 'class-variance-authority'
import { Loader2 } from 'lucide-react'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-[transform,background-color,color,box-shadow,border-color] duration-200 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 disabled:shadow-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default:
          'bg-primary text-primary-foreground shadow-[0_10px_24px_-14px_rgba(46,107,255,0.7)] hover:-translate-y-0.5 hover:bg-navy-soft hover:shadow-[0_14px_30px_-14px_rgba(46,107,255,0.75)] active:translate-y-0 active:scale-[0.985]',
        accent:
          'bg-ink text-white shadow-[0_10px_24px_-16px_rgba(20,24,38,0.8)] hover:-translate-y-0.5 hover:bg-[#242a3d] hover:shadow-[0_14px_30px_-16px_rgba(20,24,38,0.85)] active:translate-y-0 active:scale-[0.985]',
        secondary:
          'bg-secondary text-secondary-foreground hover:-translate-y-0.5 hover:bg-sand-deep active:translate-y-0 active:scale-[0.985]',
        outline:
          'border border-border bg-card text-foreground shadow-[0_1px_2px_rgba(20,24,38,0.04)] hover:-translate-y-0.5 hover:border-primary/30 hover:bg-muted active:translate-y-0 active:scale-[0.985]',
        ghost: 'text-foreground/75 hover:bg-muted hover:text-foreground active:scale-[0.985]',
        link: 'rounded-none text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-11 px-5',
        sm: 'h-9 px-4 text-xs',
        lg: 'h-12 px-7 text-[0.95rem]',
        icon: 'size-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

type ButtonProps = ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    loading?: boolean
  }

function Button({
  className,
  variant,
  size,
  type = 'button',
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    >
      {loading && <Loader2 className="animate-spin" aria-hidden="true" />}
      {children}
    </button>
  )
}

export { Button, buttonVariants }
export type { ButtonProps }
