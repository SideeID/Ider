import { useRef, type KeyboardEvent } from 'react'
import { cn } from '@/lib/utils'

export function Segmented<T extends string>({ value, options, onChange, label, className }: {
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
  label: string
  className?: string
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const index = options.findIndex((o) => o.value === value)

  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = (index + step + options.length) % options.length
    onChange(options[next]!.value)
    refs.current[next]?.focus()
  }

  return (
    <div role="radiogroup" aria-label={label} onKeyDown={onKeyDown}
      className={cn('inline-flex rounded-full bg-white/50 p-0.5 text-sm font-medium', className)}>
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => { refs.current[i] = el }}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          onClick={() => onChange(o.value)}
          className={cn(
            'min-h-11 flex-1 rounded-full px-4 transition duration-200',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta',
            o.value === value ? 'bg-card shadow-sm' : 'text-ink/60 hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
