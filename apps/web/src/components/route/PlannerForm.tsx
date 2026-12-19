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

export function PlannerForm({ value, onChange, onSubmit, onPickPlace, loading, canSubmit, hint, children }: {
  value: PlannerState
  onChange: (v: PlannerState) => void
  onSubmit: () => void
  onPickPlace: (place: Place) => void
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
    <form onSubmit={submit} className="flex flex-col gap-4">
      <p className="font-mono-accent text-xs font-semibold uppercase tracking-[0.16em] text-muted">Rencana gowes</p>
      <Segmented label="Jenis rute" value={value.mode} onChange={(mode) => set({ mode })} className="w-full"
        options={[{ value: 'loop', label: 'Loop' }, { value: 'to_destination', label: 'Ke tujuan' }]} />
      <div role="group" aria-label="Jenis sepeda" className="flex gap-2">
        <Chip pressed={value.bike === 'mtb'} onPressedChange={() => set({ bike: 'mtb' })}>MTB</Chip>
        <Chip pressed={value.bike === 'road'} onPressedChange={() => set({ bike: 'road' })}>Roadbike</Chip>
      </div>
      {value.mode === 'loop' && (
        <div className="flex flex-col gap-2">
          <label htmlFor="jarak" className="text-sm font-medium">Jarak (km)</label>
          <div className="flex flex-wrap items-center gap-2">
            {DISTANCES.map((d) => (
              <Chip key={d} pressed={value.distanceKm === d} onPressedChange={() => set({ distanceKm: d })}>{d}</Chip>
            ))}
            <Input id="jarak" type="number" inputMode="decimal" min={LOOP_KM.min} max={LOOP_KM.max} step="any" required
              className="w-24" aria-invalid={!validKm}
              value={Number.isFinite(value.distanceKm) ? value.distanceKm : ''}
              onChange={(e) => set({ distanceKm: e.currentTarget.valueAsNumber })} />
          </div>
          {!validKm && <p className="text-xs text-[#c13c3b]">Jarak {LOOP_KM.min}–{LOOP_KM.max} km.</p>}
        </div>
      )}
      {value.mode === 'to_destination' && (
        <div className="flex flex-col gap-1">
          <PlaceSearch onPick={onPickPlace} />
          <p className="text-xs text-muted">atau tap peta untuk pilih tujuan</p>
        </div>
      )}
      {children}
      <Button type="submit" size="lg" disabled={loading || !canSubmit || (value.mode === 'loop' && !validKm)}>
        {loading ? 'Lagi nyari rute…' : 'Buat rute'}
      </Button>
      {hint && <p className="-mt-2 text-center text-xs text-muted">{hint}</p>}
    </form>
  )
}
