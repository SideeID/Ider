import { forwardRef, type InputHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input
    className={cn(
      'flex h-11 w-full rounded-xl border border-ink/15 bg-card px-4 py-2 text-base text-ink placeholder:text-muted transition duration-150 sm:text-sm',
      'focus:outline-none focus:ring-1 focus:ring-[var(--color-terracotta)] focus:border-[var(--color-terracotta)]',
      'disabled:cursor-not-allowed disabled:opacity-50',
      className,
    )}
    ref={ref}
    {...props}
  />
))
Input.displayName = 'Input'
