import { cva, type VariantProps } from 'class-variance-authority'
import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.97] active:duration-75 motion-reduce:active:scale-100',
  {
    variants: {
      variant: {
        default: 'bg-brand text-ink shadow-sm hover:bg-brand-deep',
        secondary:
          'bg-[var(--color-paper-alt)] text-[var(--color-ink)] border border-[var(--color-border)] shadow-sm hover:bg-[var(--color-border)]',
        ghost: 'text-[var(--color-ink)] hover:bg-[var(--color-paper-alt)]',
        link: 'text-[var(--color-terracotta)] underline-offset-4 hover:underline',
        outline:
          'border border-[var(--color-border)] bg-transparent text-[var(--color-ink)] hover:bg-[var(--color-paper-alt)]',
      },
      size: {
        default: 'h-11 px-5 py-2',
        sm: 'h-9 px-4 text-sm',
        lg: 'h-12 px-8 text-base',
        icon: 'h-11 w-11',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, ...props }, ref) => (
  <button className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
))
Button.displayName = 'Button'
