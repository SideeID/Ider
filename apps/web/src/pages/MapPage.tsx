import type { Intent, LngLat, RouteOption, SavedRoute } from '@ider/shared'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Segmented } from '@/components/ui/segmented'
import { formatDuration, formatKm } from '@/lib/format'
import { reverseOption } from '@/lib/route-geo'
import { AppHeader } from '@/components/layout/AppHeader'
import { Sheet, type SheetSnap } from '@/components/layout/Sheet'
import { MapView } from '@/components/map/MapView'
import { useGeolocation } from '@/components/map/useGeolocation'
import { IntentBox } from '@/components/route/IntentBox'
import { OptionCards } from '@/components/route/OptionCards'
import { OptionTable } from '@/components/route/OptionTable'
import { PlannerForm, type PlaceSeed, type PlannerState } from '@/components/route/PlannerForm'
import { RideBar } from '@/components/route/RideBar'
import { SelectedActions } from '@/components/route/SelectedActions'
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
  const location = useLocation()
  const navigate = useNavigate()
  const [start, setStart] = useState<LngLat | null>(null)
  const [destination, setDestination] = useState<LngLat | null>(null)
  const [destinationLabel, setDestinationLabel] = useState<string | null>(null)
  const [returnMode, setReturnMode] = useState<'same' | 'other'>('same')
  const [returnOption, setReturnOption] = useState<RouteOption | null>(null)
  const [returnError, setReturnError] = useState<string | null>(null)
  const [focus, setFocus] = useState<LngLat | null>(null)
  const [satellite, setSatellite] = useState(false)
  const [snap, setSnap] = useState<SheetSnap>('peek')
  const [planner, setPlanner] = useState<PlannerState>({ mode: 'loop', bike: me?.bikeDefault ?? 'mtb', distanceKm: 20 })
  const [placeSeed, setPlaceSeed] = useState<PlaceSeed | null>(null)
  const [options, setOptions] = useState<RouteOption[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [hoverId, setHoverId] = useState<string | null>(null)
  const [savedName, setSavedName] = useState<string | null>(null)
  const [riding, setRiding] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const userPicked = useRef(false)
  const savedOpenRef = useRef(false)
  const ridingRef = useRef(false)
  savedOpenRef.current = savedName !== null
  ridingRef.current = riding

  useEffect(() => { geo.request() }, [geo.request])

  useEffect(() => {
    geo.watch(riding)
    return () => geo.watch(false)
  }, [riding, geo.watch])

  useEffect(() => {
    if (geo.status !== 'ok' || !geo.position) return
    if (!savedOpenRef.current || ridingRef.current) setFocus(geo.position)
    if (!userPicked.current) setStart(geo.position)
  }, [geo.status, geo.position])

  useEffect(() => {
    const saved = (location.state as { saved?: SavedRoute } | null)?.saved
    if (!saved) return
    userPicked.current = true
    setPlanner({ mode: saved.kind, bike: saved.bike, distanceKm: Math.max(1, Math.round(saved.option.stats.distanceM / 1000)) })
    setStart(saved.option.coords[0] ?? null)
    setDestination(saved.kind === 'to_destination' ? saved.option.coords.at(-1) ?? null : null)
    setDestinationLabel(null)
    setOptions([saved.option])
    setSelectedId(saved.option.id)
    setSavedName(saved.name)
    setReturnOption(null)
    setRiding(false)
    setNotice(null)
    setError(null)
    setSnap('half')
    navigate('/', { replace: true, state: null })
  }, [location.state, navigate])

  const pick = (p: LngLat) => {
    userPicked.current = true
    setStart(p)
  }
  const tapMap = (p: LngLat) => {
    if (riding) return
    if (planner.mode === 'to_destination' && start) {
      setDestination(p)
      setDestinationLabel(null)
    } else pick(p)
  }
  const changePlanner = (v: PlannerState) => {
    if (v.mode !== planner.mode || v.bike !== planner.bike) {
      setOptions([])
      setSavedName(null)
    }
    if (v.mode !== planner.mode) setPlaceSeed(null)
    setPlanner(v)
  }

  const applyIntent = (intent: Intent) => {
    const mode = intent.destinationQuery ? 'to_destination' : intent.mode
    const bike = intent.bike ?? planner.bike
    const preference = intent.avoidClimbs ? 'easy' : intent.preference
    if (mode !== planner.mode || bike !== planner.bike) {
      setOptions([])
      setSavedName(null)
    }
    setPlanner({ mode, bike, distanceKm: intent.distanceKm ?? planner.distanceKm, preference })
    if (intent.destinationQuery) {
      setDestination(null)
      setDestinationLabel(null)
      setPlaceSeed((s) => ({ text: intent.destinationQuery!, id: (s?.id ?? 0) + 1 }))
    }
  }

  const isDest = planner.mode === 'to_destination'
  const selected = options.find((o) => o.id === selectedId) ?? null
  const activeReturn = isDest && !savedName ? returnOption : null
  const defaultName = savedName ?? (isDest ? (destinationLabel ? `Ke ${destinationLabel}` : 'Rute tujuan') : `Loop ${planner.distanceKm} km`)

  useEffect(() => {
    setReturnError(null)
    if (!isDest || savedName || !selected || !start || !destination) return setReturnOption(null)
    if (returnMode === 'same') return setReturnOption(reverseOption(selected))
    let stale = false
    setReturnOption(null)
    api.routeReturn({ from: destination, to: start, bike: planner.bike, profile: selected.profile, outbound: selected.coords })
      .then((r) => { if (!stale) setReturnOption(r.option) })
      .catch((e) => { if (!stale) setReturnError(e instanceof ApiError ? e.message : 'Rute pulang gagal dibuat.') })
    return () => { stale = true }
  }, [isDest, savedName, selected, returnMode])

  const showOptions = (opts: RouteOption[], partial = false) => {
    setOptions(opts)
    setSelectedId(opts[0]?.id ?? null)
    setSavedName(null)
    setRiding(false)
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
        userPos={riding ? geo.position : null}
        options={options}
        returnOption={returnMode === 'other' ? activeReturn : null}
        colorByClass={savedName !== null}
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
      {geo.status === 'denied' && !riding && (
        <p role="status" className="material-chrome fixed inset-x-3 top-[76px] z-30 mx-auto max-w-md rounded-xl border border-white/60 px-4 py-2 text-sm shadow-card sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2">
          Izin lokasi ditolak. Tap peta untuk pilih titik mulai.
        </p>
      )}
      {riding && selected ? (
        <RideBar option={selected} onStop={() => setRiding(false)} />
      ) : (
        <Sheet snap={snap} onSnapChange={setSnap}>
          <div className="flex flex-col gap-4">
            {options.length > 0 && (
              <section aria-label="Pilihan rute" className="flex flex-col gap-3">
                {savedName && <p className="text-sm font-semibold">{savedName}</p>}
                <OptionCards options={options} selectedId={selectedId} onSelect={setSelectedId} />
                <OptionTable options={options} selectedId={selectedId} onSelect={setSelectedId} onHover={setHoverId} />
                {notice && <p role="status" className="rounded-lg bg-tint-peach px-3 py-2 text-sm">{notice}</p>}
                {isDest && !savedName && selected && (
                  <div className="flex flex-col gap-2">
                    <Segmented label="Pulang" value={returnMode} onChange={setReturnMode} className="w-full"
                      options={[{ value: 'same', label: 'Pulang: rute sama' }, { value: 'other', label: 'Pulang: rute lain' }]} />
                    {activeReturn && (
                      <p className="text-sm">
                        Total pulang-pergi <b>{formatKm(selected.stats.distanceM + activeReturn.stats.distanceM)}</b>
                        {' · '}{formatDuration(selected.stats.durationMin + activeReturn.stats.durationMin)}
                        {' · '}tanjakan {selected.stats.ascentM + activeReturn.stats.ascentM} m
                      </p>
                    )}
                    {returnMode === 'other' && !activeReturn && !returnError && <p className="text-sm text-muted">Lagi nyari rute pulang…</p>}
                    <FormError message={returnError} />
                  </div>
                )}
                {selected && (
                  <SelectedActions
                    key={selected.id}
                    option={selected}
                    returnOption={activeReturn}
                    kind={planner.mode}
                    bike={planner.bike}
                    defaultName={defaultName}
                    onRide={() => {
                      setRiding(true)
                      if (geo.position) setFocus([...geo.position] as LngLat)
                    }}
                  />
                )}
              </section>
            )}
            <IntentBox onApply={applyIntent} />
            <PlannerForm
              value={planner}
              onChange={changePlanner}
              onSubmit={submit}
              onPickPlace={(p) => { setDestination(p.point); setDestinationLabel(p.label.split(',')[0] ?? p.label); setFocus(p.point) }}
              placeSeed={placeSeed}
              loading={loading}
              canSubmit={!!start && (!isDest || !!destination)}
              hint={!start ? 'Pilih titik mulai dulu' : isDest && !destination ? 'Pilih tujuan dulu' : undefined}
            >
              <FormError message={error} />
            </PlannerForm>
          </div>
        </Sheet>
      )}
    </div>
  )
}
