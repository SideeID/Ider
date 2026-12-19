import type { RouteOption } from '@ider/shared'
import { OPTION_COLORS } from '@/components/map/map-style'
import { formatDuration, formatKm } from '@/lib/format'
import { cn } from '@/lib/utils'
import { optionLabel } from './OptionCards'

const ROWS: [string, (o: RouteOption) => string][] = [
  ['Jarak', (o) => formatKm(o.stats.distanceM)],
  ['Waktu', (o) => formatDuration(o.stats.durationMin)],
  ['Tanjakan', (o) => `${o.stats.ascentM} m`],
  ['Tanah/setapak', (o) => `${o.stats.unpavedPct}%`],
  ['Jalan kecil', (o) => `${o.stats.smallRoadPct}%`],
  ['Jalan raya', (o) => `${o.stats.mainRoadPct}%`],
]

export function OptionTable({ options, selectedId, onSelect, onHover }: {
  options: RouteOption[]
  selectedId: string | null
  onSelect: (id: string) => void
  onHover: (id: string | null) => void
}) {
  const rows = options.some((o) => o.stats.overlapPct !== undefined)
    ? [...ROWS, ['Ruas berulang', (o: RouteOption) => `${o.stats.overlapPct ?? 0}%`] as const]
    : ROWS
  const col = (id: string) => cn(id === selectedId && 'bg-tint-sand')
  return (
    <table className="hidden w-full border-separate border-spacing-0 text-sm lg:table" onMouseLeave={() => onHover(null)}>
      <thead>
        <tr>
          <th scope="col" className="sr-only">Statistik</th>
          {options.map((o, i) => (
            <th key={o.id} scope="col" className={cn('rounded-t-xl p-1.5', col(o.id))} onMouseEnter={() => onHover(o.id)}>
              <button
                type="button"
                aria-pressed={o.id === selectedId}
                onClick={() => onSelect(o.id)}
                onFocus={() => onHover(o.id)}
                onBlur={() => onHover(null)}
                className={cn(
                  'flex w-full items-center justify-center gap-1.5 rounded-lg border border-transparent py-1.5 font-semibold transition',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta',
                  o.id === selectedId ? 'border-brand-deep bg-card' : 'hover:bg-paper-alt',
                )}
              >
                <span className="size-3 rounded-full" style={{ background: OPTION_COLORS[i] }} aria-hidden />
                {optionLabel(o, i)}
                {o.outOfTolerance && <span className="sr-only">(di luar ±10%)</span>}
              </button>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, get], r) => (
          <tr key={label}>
            <th scope="row" className="py-1.5 pe-2 text-start font-normal text-muted">{label}</th>
            {options.map((o) => (
              <td key={o.id} onMouseEnter={() => onHover(o.id)}
                className={cn('py-1.5 text-center tabular-nums', r === 0 && 'font-geist text-base font-bold', col(o.id), r === rows.length - 1 && 'rounded-b-xl')}>
                {get(o)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
