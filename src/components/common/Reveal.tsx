import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

interface RevealProps extends ComponentProps<'div'> {
  delay?: number
}

export function Reveal({ delay = 0, className, style, ...props }: RevealProps) {
  return (
    <div
      className={cn('animate-fade-up', className)}
      style={{ animationDelay: `${delay}ms`, ...style }}
      {...props}
    />
  )
}
