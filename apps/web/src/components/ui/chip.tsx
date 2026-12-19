import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function Chip({ pressed, onPressedChange, children, icon }: {
  pressed: boolean
  onPressedChange: (pressed: boolean) => void
  children: ReactNode
  icon?: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={() => onPressedChange(!pressed)}
      className={cn(
        'inline-flex min-h-11 items-center gap-2 rounded-2xl border border-border bg-card px-4 text-sm font-medium shadow-sm transition duration-200',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta focus-visible:ring-offset-2',
        'active:scale-[0.97] active:duration-75 motion-reduce:active:scale-100',
        pressed && 'border-brand-deep bg-brand text-ink',
      )}
    >
      {icon}
      {children}
    </button>
  )
}
