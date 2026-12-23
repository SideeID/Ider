import type { RouteOption } from '@ider/shared'
import { CLASS_COLORS, OPTION_COLORS } from '@/components/map/map-style'
import { formatDuration, formatKm } from '@/lib/format'
import { cn } from '@/lib/utils'

export function optionBadge(i: number): string {
  return i < 26 ? String.fromCharCode(65 + i) : String(i + 1)
}

export function optionLabel(o: RouteOption, i: number): string {
  if (o.id.startsWith('loop')) return `Opsi ${optionBadge(i)}`
  if (o.id.includes('-rand-')) return `Acak ${optionBadge(i)}`
  if (o.preference === 'short') return 'Terpendek'
  if (o.preference === 'easy') return 'Santai'
  return o.profile.startsWith('road') ? 'Paling mulus' : 'Jalan kecil'
}

export function SurfaceBar({ option }: { option: RouteOption }) {
  const { unpavedPct, smallRoadPct, mainRoadPct } = option.stats
  const otherPct = Math.max(0, 100 - unpavedPct - smallRoadPct - mainRoadPct)
  const segments = [
    { key: 'unpaved', label: 'Tanah', pct: unpavedPct, color: CLASS_COLORS.unpaved },
    { key: 'small', label: 'Kecil', pct: smallRoadPct, color: CLASS_COLORS.small },
    { key: 'main', label: 'Raya', pct: mainRoadPct, color: CLASS_COLORS.main },
    { key: 'other', label: 'Lain', pct: otherPct, color: CLASS_COLORS.other },
  ]
  return (
    <div className="flex flex-col gap-1.5">
      <div
        role="img"
        aria-label={`Permukaan: tanah ${unpavedPct}%, jalan kecil ${smallRoadPct}%, jalan raya ${mainRoadPct}%`}
        className="flex h-2 w-full overflow-hidden rounded-full bg-paper-deep"
      >
        {segments.filter((s) => s.pct > 0).map((s) => (
          <span key={s.key} style={{ width: `${s.pct}%`, background: s.color }} />
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[11px] tabular-nums text-muted">
        {segments.slice(0, 3).map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1 whitespace-nowrap">
            <span className="size-2 shrink-0 rounded-full" style={{ background: s.color }} aria-hidden />
            {s.label} <b className="font-semibold text-ink">{s.pct}%</b>
          </span>
        ))}
      </div>
    </div>
  )
}

export function OptionCards({ options, selectedId, onSelect }: {
  options: RouteOption[]
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  return (
    <div className="snap-x snap-mandatory scrollbar-hide -mx-4 flex gap-3 overflow-x-auto px-4 py-1 lg:hidden">
      {options.map((o, i) => {
        const selected = o.id === selectedId
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={selected}
            aria-label={`${optionLabel(o, i)}, ${formatKm(o.stats.distanceM)}`}
            onClick={() => onSelect(o.id)}
            className={cn(
              'snap-center flex w-[80%] shrink-0 flex-col gap-2.5 rounded-2xl border bg-card p-3.5 text-start transition',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta',
              selected ? 'border-ink ring-2 ring-brand' : 'border-ink/12 hover:border-ink/25',
            )}
          >
            <div className="flex items-center gap-2">
              <span
                className="flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                style={{ background: OPTION_COLORS[i % OPTION_COLORS.length] }}
              >
                {optionBadge(i)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-muted">{optionLabel(o, i)}</p>
                <p className="font-geist text-2xl font-bold leading-tight tracking-tight tabular-nums whitespace-nowrap">
                  {formatKm(o.stats.distanceM)}
                </p>
              </div>
              {o.outOfTolerance && (
                <span className="shrink-0 whitespace-nowrap rounded-lg bg-tint-peach px-2 py-0.5 text-[11px] font-semibold text-ink">
                  di luar ±10%
                </span>
              )}
            </div>
            <p className="text-xs text-muted tabular-nums">
              <span className="whitespace-nowrap">{formatDuration(o.stats.durationMin)}</span>
              {' · '}
              <span className="whitespace-nowrap">tanjakan {o.stats.ascentM} m</span>
              {o.stats.overlapPct !== undefined && (
                <>
                  {' · '}
                  <span className="whitespace-nowrap">berulang {o.stats.overlapPct}%</span>
                </>
              )}
            </p>
            <SurfaceBar option={o} />
          </button>
        )
      })}
    </div>
  )
}
