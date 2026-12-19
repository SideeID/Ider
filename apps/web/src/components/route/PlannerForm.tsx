import { LOOP_KM, type Bike, type Preference, type RouteKind } from '@ider/shared'
import type { FormEvent, ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Chip } from '@/components/ui/chip'
import { Input } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import type { Place } from '@/lib/photon'
import { PlaceSearch } from './PlaceSearch'

export interface PlannerState { mode: RouteKind; bike: Bike; distanceKm: number; preference?: Preference }

const DISTANCES = [10, 20, 30, 50]

export interface PlaceSeed { text: string; id: number }

const PREF_LABELS: Record<Preference, (bike: Bike) => string> = {
  short: () => 'Terpendek',
  trail_or_main: (bike) => (bike === 'road' ? 'Paling mulus' : 'Jalan kecil'),
  easy: () => 'Santai',
}

export function PlannerForm({ value, onChange, onSubmit, onPickPlace, placeSeed, loading, canSubmit, hint, children }: {
  value: PlannerState
  onChange: (v: PlannerState) => void
  onSubmit: () => void
  onPickPlace: (place: Place) => void
  placeSeed?: PlaceSeed | null
  loading: boolean
  canSubmit: boolean
  hint?: string
  children?: ReactNode
}) {
  const set = (patch: Partial<PlannerState>) => onChange({ ...value, ...patch })
  const validKm = value.distanceKm >= LOOP_KM.min && value.distanceKm <= LOOP_KM.max
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (canSubmit && !loading && (value.mode !== 'loop' || validKm)) onSubmit()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3.5">
      <div className="flex flex-col gap-2.5">
        <p className="font-mono-accent text-xs font-semibold uppercase tracking-[0.12em] text-muted">Rencana gowes</p>
        <Segmented label="Jenis rute" value={value.mode} onChange={(mode) => set({ mode })} className="w-full"
          options={[{ value: 'loop', label: 'Loop' }, { value: 'to_destination', label: 'Ke tujuan' }]} />
        <div role="group" aria-label="Jenis sepeda" className="grid grid-cols-2 gap-2">
          <Chip pressed={value.bike === 'mtb'} onPressedChange={() => set({ bike: 'mtb' })} className="w-full">MTB</Chip>
          <Chip pressed={value.bike === 'road'} onPressedChange={() => set({ bike: 'road' })} className="w-full">Roadbike</Chip>
        </div>
      </div>
      {value.mode === 'loop' && (
        <div className="flex flex-col gap-2">
          <label htmlFor="jarak" className="text-sm font-medium text-ink">Jarak (km)</label>
          <div className="grid grid-cols-[repeat(4,1fr)_5rem] gap-1.5">
            {DISTANCES.map((d) => (
              <Chip key={d} pressed={value.distanceKm === d} onPressedChange={() => set({ distanceKm: d })} className="px-2 tabular-nums">
                {d}
              </Chip>
            ))}
            <Input id="jarak" type="number" inputMode="decimal" min={LOOP_KM.min} max={LOOP_KM.max} step="any" required
              className="px-2 text-center tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none" aria-invalid={!validKm}
              value={Number.isFinite(value.distanceKm) ? value.distanceKm : ''}
              onChange={(e) => set({ distanceKm: e.currentTarget.valueAsNumber })} />
          </div>
          {!validKm && <p className="text-xs text-[#c13c3b]">Jarak {LOOP_KM.min}–{LOOP_KM.max} km.</p>}
        </div>
      )}
      {value.mode === 'to_destination' && (
        <div className="flex flex-col gap-1.5">
          <PlaceSearch key={placeSeed?.id ?? 0} initialQuery={placeSeed?.text} onPick={onPickPlace} />
          <p className="text-xs text-muted">atau tap peta untuk pilih tujuan</p>
        </div>
      )}
      {value.preference && (
        <div className="flex items-center justify-between gap-2 rounded-xl bg-tint-sand px-3 py-2 text-xs">
          <span className="font-medium text-ink">
            Preferensi: <b>{PREF_LABELS[value.preference](value.bike)}</b>
          </span>
          <button type="button" onClick={() => set({ preference: undefined })} className="font-medium text-ink underline hover:text-terracotta">
            Hapus
          </button>
        </div>
      )}
      {children}
      <Button type="submit" size="lg" className="w-full" disabled={loading || !canSubmit || (value.mode === 'loop' && !validKm)}>
        {loading ? 'Lagi nyari rute…' : 'Buat rute'}
      </Button>
      {hint && <p className="-mt-1.5 text-center text-xs text-muted">{hint}</p>}
    </form>
  )
}
