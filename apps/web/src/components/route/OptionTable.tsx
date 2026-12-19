import type { RouteOption } from '@ider/shared'
import { OPTION_COLORS } from '@/components/map/map-style'
import { formatDuration, formatKm } from '@/lib/format'
import { cn } from '@/lib/utils'
import { optionBadge, optionLabel, SurfaceBar } from './OptionCards'

export function OptionTable({ options, selectedId, onSelect, onHover }: {
  options: RouteOption[]
  selectedId: string | null
  onSelect: (id: string) => void
  onHover: (id: string | null) => void
}) {
  return (
    <div
      role="group"
      aria-label="Perbandingan opsi rute"
      onMouseLeave={() => onHover(null)}
      className="flex gap-2.5 overflow-x-auto p-1"
    >
      {options.map((o, i) => {
        const selected = o.id === selectedId
        const color = OPTION_COLORS[i % OPTION_COLORS.length]
        return (
          <button
            key={o.id}
            type="button"
            aria-pressed={selected}
            aria-label={`${optionLabel(o, i)}, ${formatKm(o.stats.distanceM)}, ${formatDuration(o.stats.durationMin)}, tanjakan ${o.stats.ascentM} m`}
            onClick={() => onSelect(o.id)}
            onMouseEnter={() => onHover(o.id)}
            onFocus={() => onHover(o.id)}
            onBlur={() => onHover(null)}
            className={cn(
              'flex min-w-[260px] flex-1 flex-col gap-2 rounded-xl border bg-card p-3 text-start transition duration-150',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta',
              selected
                ? 'border-ink bg-tint-sand/45 ring-2 ring-brand'
                : 'border-ink/12 hover:border-ink/30 hover:bg-paper-alt',
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex min-w-0 items-center gap-2">
                <span
                  className="flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                  style={{ background: color }}
                >
                  {optionBadge(i)}
                </span>
                <span className="truncate text-sm font-semibold text-ink">{optionLabel(o, i)}</span>
              </span>
              {o.outOfTolerance && (
                <span className="shrink-0 whitespace-nowrap rounded-md bg-tint-peach px-1.5 py-0.5 text-[11px] font-semibold text-ink">
                  di luar ±10%
                </span>
              )}
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-geist text-[24px] font-bold leading-none tracking-tight text-ink tabular-nums whitespace-nowrap">
                {formatKm(o.stats.distanceM)}
              </span>
              <span className="text-xs text-muted tabular-nums whitespace-nowrap">
                {formatDuration(o.stats.durationMin)} · {o.stats.ascentM} m
              </span>
            </div>
            <SurfaceBar option={o} />
            {o.stats.overlapPct !== undefined && (
              <p className="text-[11px] text-muted tabular-nums whitespace-nowrap">
                Ruas berulang <b className="font-semibold text-ink">{o.stats.overlapPct}%</b>
              </p>
            )}
          </button>
        )
      })}
    </div>
  )
}
