import type { RouteOption } from '@ider/shared'
import { OPTION_COLORS } from '@/components/map/map-style'
import { formatDuration, formatKm } from '@/lib/format'
import { cn } from '@/lib/utils'

export const LETTERS = ['A', 'B', 'C']

export function optionLabel(o: RouteOption, i: number): string {
  if (o.id.startsWith('loop')) return `Opsi ${LETTERS[i]}`
  if (o.preference === 'short') return 'Terpendek'
  if (o.preference === 'easy') return 'Santai'
  return o.profile.startsWith('road') ? 'Paling mulus' : 'Jalan kecil'
}

function Tile({ label, value, tint }: { label: string; value: string; tint: string }) {
  return (
    <div className={cn('rounded-xl px-2.5 py-1.5', tint)}>
      <p className="text-[11px] text-muted">{label}</p>
      <p className="text-sm font-semibold">{value}</p>
    </div>
  )
}

export function OptionCards({ options, selectedId, onSelect }: {
  options: RouteOption[]
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  return (
    <div className="snap-x-mandatory scrollbar-hide -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 lg:hidden">
      {options.map((o, i) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={o.id === selectedId}
          aria-label={`${optionLabel(o, i)}, ${formatKm(o.stats.distanceM)}`}
          onClick={() => onSelect(o.id)}
          className={cn(
            'snap-center flex w-[78%] shrink-0 flex-col gap-2 rounded-2xl border border-border bg-card p-3 text-start shadow-sm transition',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta',
            o.id === selectedId && 'border-brand-deep shadow-[0_0_0_3px_var(--color-tint-sand)]',
          )}
        >
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-full text-sm font-bold text-white" style={{ background: OPTION_COLORS[i] }}>
              {LETTERS[i]}
            </span>
            <span className="font-geist text-2xl font-bold tracking-tight">{formatKm(o.stats.distanceM)}</span>
            {!o.id.startsWith('loop') && <span className="text-sm font-medium text-muted">{optionLabel(o, i)}</span>}
            {o.outOfTolerance && <span className="ms-auto rounded-full bg-tint-peach px-2 py-0.5 text-[11px] font-semibold">di luar ±10%</span>}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <Tile label="Tanah" value={`${o.stats.unpavedPct}%`} tint="bg-tint-sage" />
            <Tile label="Jalan raya" value={`${o.stats.mainRoadPct}%`} tint="bg-tint-rose" />
            <Tile label="Tanjakan" value={`${o.stats.ascentM} m`} tint="bg-tint-sand" />
            <Tile label="Waktu" value={formatDuration(o.stats.durationMin)} tint="bg-tint-sky" />
          </div>
        </button>
      ))}
    </div>
  )
}
