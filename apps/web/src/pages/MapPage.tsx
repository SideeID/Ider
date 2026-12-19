import type { LngLat, RouteOption } from '@ider/shared'
import { useEffect, useRef, useState } from 'react'
import { Segmented } from '@/components/ui/segmented'
import { formatDuration, formatKm } from '@/lib/format'
import { reverseOption } from '@/lib/route-geo'
import { AppHeader } from '@/components/layout/AppHeader'
import { Sheet, type SheetSnap } from '@/components/layout/Sheet'
import { MapView } from '@/components/map/MapView'
import { useGeolocation } from '@/components/map/useGeolocation'
import { OptionCards } from '@/components/route/OptionCards'
import { OptionTable } from '@/components/route/OptionTable'
import { PlannerForm, type PlannerState } from '@/components/route/PlannerForm'
import { FormError } from '@/components/ui/field'
import { api, ApiError } from '@/lib/api'
import { useAuth } from '@/lib/auth'

const isDesktop = () => window.matchMedia('(min-width: 1024px)').matches
const fitPadding = () => isDesktop()
  ? { top: 90, right: 80, bottom: 40, left: 440 }
  : { top: 80, right: 64, bottom: Math.round(window.innerHeight * 0.5) + 16, left: 24 }

export function MapPage() {
  const { me } = useAuth()
  const geo = useGeolocation()
  const [start, setStart] = useState<LngLat | null>(null)
  const [destination, setDestination] = useState<LngLat | null>(null)
  const [returnMode, setReturnMode] = useState<'same' | 'other'>('same')
  const [returnOption, setReturnOption] = useState<RouteOption | null>(null)
  const [returnError, setReturnError] = useState<string | null>(null)
  const [focus, setFocus] = useState<LngLat | null>(null)
  const [satellite, setSatellite] = useState(false)
  const [snap, setSnap] = useState<SheetSnap>('peek')
  const [planner, setPlanner] = useState<PlannerState>({ mode: 'loop', bike: me?.bikeDefault ?? 'mtb', distanceKm: 20 })
  const [options, setOptions] = useState<RouteOption[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const userPicked = useRef(false)

  useEffect(() => { geo.request() }, [geo.request])

  useEffect(() => {
    if (geo.status !== 'ok' || !geo.position) return
    setFocus(geo.position)
    if (!userPicked.current) setStart(geo.position)
  }, [geo.status, geo.position])

  const pick = (p: LngLat) => {
    userPicked.current = true
    setStart(p)
  }
  const tapMap = (p: LngLat) => {
    if (planner.mode === 'to_destination' && start) setDestination(p)
    else pick(p)
  }
  const changePlanner = (v: PlannerState) => {
    if (v.mode !== planner.mode || v.bike !== planner.bike) setOptions([])
    setPlanner(v)
  }

  const isDest = planner.mode === 'to_destination'
  const selected = options.find((o) => o.id === selectedId) ?? null

  useEffect(() => {
    setReturnError(null)
    if (!isDest || !selected || !start || !destination) return setReturnOption(null)
    if (returnMode === 'same') return setReturnOption(reverseOption(selected))
    let stale = false
    setReturnOption(null)
    api.routeReturn({ from: destination, to: start, bike: planner.bike, profile: selected.profile, outbound: selected.coords })
      .then((r) => { if (!stale) setReturnOption(r.option) })
      .catch((e) => { if (!stale) setReturnError(e instanceof ApiError ? e.message : 'Rute pulang gagal dibuat.') })
    return () => { stale = true }
  }, [isDest, selected, returnMode])

  const showOptions = (opts: RouteOption[], partial = false) => {
    setOptions(opts)
    setSelectedId(opts[0]?.id ?? null)
    setNotice(partial ? `Baru ketemu ${opts.length} opsi. Coba lagi buat variasi lain.` : null)
    setSnap('half')
  }

  const submit = async () => {
    if (!start) return
    setLoading(true)
    setError(null)
    setNotice(null)
    try {
      if (isDest) {
        if (!destination) return
        showOptions((await api.route({ from: start, to: destination, bike: planner.bike })).options)
      } else {
        const res = await api.loop({ start, distanceKm: planner.distanceKm, bike: planner.bike, preference: planner.preference })
        showOptions(res.options, res.partial)
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Ada yang error. Coba lagi ya.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 overflow-hidden">
      <MapView
        start={start}
        destination={isDest ? destination : null}
        options={options}
        returnOption={returnMode === 'other' ? returnOption : null}
        selectedId={hoverId ?? selectedId}
        satellite={satellite}
        focus={focus}
        fitPadding={fitPadding()}
        onMapClick={tapMap}
        onStartDrag={pick}
        onLocate={() => {
          userPicked.current = false
          geo.request()
          if (geo.position) setFocus([...geo.position] as LngLat)
        }}
        onSatelliteChange={setSatellite}
      />
      <AppHeader />
      {geo.status === 'denied' && (
        <p role="status" className="material-chrome fixed inset-x-3 top-[76px] z-30 mx-auto max-w-md rounded-xl border border-white/60 px-4 py-2 text-sm shadow-card sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2">
          Izin lokasi ditolak. Tap peta untuk pilih titik mulai.
        </p>
      )}
      <Sheet snap={snap} onSnapChange={setSnap}>
        <div className="flex flex-col gap-4">
          {options.length > 0 && (
            <section aria-label="Pilihan rute" className="flex flex-col gap-3">
              <OptionCards options={options} selectedId={selectedId} onSelect={setSelectedId} />
              <OptionTable options={options} selectedId={selectedId} onSelect={setSelectedId} onHover={setHoverId} />
              {notice && <p role="status" className="rounded-lg bg-tint-peach px-3 py-2 text-sm">{notice}</p>}
              {isDest && selected && (
                <div className="flex flex-col gap-2">
                  <Segmented label="Pulang" value={returnMode} onChange={setReturnMode} className="w-full"
                    options={[{ value: 'same', label: 'Pulang: rute sama' }, { value: 'other', label: 'Pulang: rute lain' }]} />
                  {returnOption && (
                    <p className="text-sm">
                      Total pulang-pergi <b>{formatKm(selected.stats.distanceM + returnOption.stats.distanceM)}</b>
                      {' · '}{formatDuration(selected.stats.durationMin + returnOption.stats.durationMin)}
                      {' · '}tanjakan {selected.stats.ascentM + returnOption.stats.ascentM} m
                    </p>
                  )}
                  {returnMode === 'other' && !returnOption && !returnError && <p className="text-sm text-muted">Lagi nyari rute pulang…</p>}
                  <FormError message={returnError} />
                </div>
              )}
            </section>
          )}
          <PlannerForm
            value={planner}
            onChange={changePlanner}
            onSubmit={submit}
            onPickPlace={(p) => { setDestination(p.point); setFocus(p.point) }}
            loading={loading}
            canSubmit={!!start && (!isDest || !!destination)}
            hint={!start ? 'Pilih titik mulai dulu' : isDest && !destination ? 'Pilih tujuan dulu' : undefined}
          >
            <FormError message={error} />
          </PlannerForm>
        </div>
      </Sheet>
    </div>
  )
}
