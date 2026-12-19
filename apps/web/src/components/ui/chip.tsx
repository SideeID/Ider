import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function Chip({ pressed, onPressedChange, children, icon, className }: {
  pressed: boolean
  onPressedChange: (pressed: boolean) => void
  children: ReactNode
  icon?: ReactNode
  className?: string
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={() => onPressedChange(!pressed)}
      className={cn(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-ink/15 bg-card px-3.5 text-sm font-medium transition duration-150',
        'hover:bg-paper-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2',
        'active:scale-[0.97] active:duration-75 motion-reduce:active:scale-100',
        pressed && 'border-ink bg-brand font-semibold text-ink hover:bg-brand-deep',
        className,
      )}
    >
      {icon}
      {children}
    </button>
  )
}
