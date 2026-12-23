import { useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

export type SheetSnap = 'peek' | 'half' | 'full'
const ORDER: SheetSnap[] = ['peek', 'half', 'full']
const heightOf = (snap: SheetSnap) =>
  snap === 'peek' ? 132 : Math.round(window.innerHeight * (snap === 'half' ? 0.5 : 0.88))

export function Sheet({ children, label = 'Panel rute', snap: controlled, onSnapChange }: {
  children: ReactNode
  label?: string
  snap?: SheetSnap
  onSnapChange?: (snap: SheetSnap) => void
}) {
  const [own, setOwn] = useState<SheetSnap>('peek')
  const snap = controlled ?? own
  const setSnap = (s: SheetSnap) => { setOwn(s); onSnapChange?.(s) }
  const [dragH, setDragH] = useState<number | null>(null)
  const drag = useRef<{ y: number; h: number; moved: boolean } | null>(null)

  const down = (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { y: e.clientY, h: heightOf(snap), moved: false }
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (!d) return
    const dy = e.clientY - d.y
    if (Math.abs(dy) > 5) d.moved = true
    if (d.moved) setDragH(Math.min(heightOf('full'), Math.max(heightOf('peek'), d.h - dy)))
  }
  // Tap pindah ke ukuran berikutnya, geser memilih ukuran terdekat.
  const up = () => {
    const d = drag.current
    drag.current = null
    if (!d) return
    if (!d.moved) setSnap(ORDER[(ORDER.indexOf(snap) + 1) % ORDER.length]!)
    else if (dragH !== null) setSnap(ORDER.reduce((a, b) => (Math.abs(heightOf(b) - dragH) < Math.abs(heightOf(a) - dragH) ? b : a)))
    setDragH(null)
  }

  return (
    <section
      aria-label={label}
      style={{ '--sheet-h': `${dragH ?? heightOf(snap)}px` } as CSSProperties}
      className={cn(
        'material-chrome fixed inset-x-0 bottom-0 z-40 flex h-[var(--sheet-h)] flex-col rounded-t-[22px] border border-white/60 shadow-float',
        dragH === null && 'transition-[height] duration-300 [transition-timing-function:var(--ease-out-expo)]',
        'lg:bottom-auto lg:left-4 lg:right-auto lg:top-20 lg:h-auto lg:max-h-[calc(100dvh-6rem)] lg:w-[400px] lg:rounded-[22px]',
      )}
    >
      <button
        type="button"
        aria-label={`Geser panel (sekarang ${snap === 'peek' ? 'kecil' : snap === 'half' ? 'setengah' : 'penuh'})`}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' && e.key !== ' ') return
          e.preventDefault()
          setSnap(ORDER[(ORDER.indexOf(snap) + 1) % ORDER.length]!)
        }}
        className="flex h-7 w-full shrink-0 touch-none items-center justify-center lg:hidden"
      >
        <span className="h-1.5 w-10 rounded-full bg-ink/20" />
      </button>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom))] lg:p-5">
        {children}
      </div>
    </section>
  )
}
