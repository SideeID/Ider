import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const BASE = 'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97] active:duration-75 motion-reduce:active:scale-100'
const VARIANTS = {
  default: 'bg-brand text-ink shadow-sm hover:bg-brand-deep',
  secondary: 'bg-card text-ink border border-ink/15 shadow-sm hover:bg-paper-alt hover:border-ink/25',
  ghost: 'text-[var(--color-ink)] hover:bg-[var(--color-paper-alt)]',
}
const SIZES = {
  default: 'h-11 px-5 py-2',
  sm: 'h-9 px-4 text-sm',
  lg: 'h-12 px-8 text-base',
  icon: 'h-11 w-11',
}

type ButtonProps = ComponentProps<'button'> & { variant?: keyof typeof VARIANTS; size?: keyof typeof SIZES }

export const Button = ({ className, variant = 'default', size = 'default', ...props }: ButtonProps) => (
  <button className={cn(BASE, VARIANTS[variant], SIZES[size], className)} {...props} />
)
