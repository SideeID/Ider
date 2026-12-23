import type { Intent, LngLat, RouteOption, SavedRoute } from '@ider/shared'
import { Shuffle } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { Segmented } from '@/components/ui/segmented'
import { formatDuration, formatKm } from '@/lib/format'
import { reverseOption } from '@/lib/route-geo'
import { AppHeader } from '@/components/layout/AppHeader'
import { Sheet, type SheetSnap } from '@/components/layout/Sheet'
import { MapView } from '@/components/map/MapView'
import { useGeolocation } from '@/components/map/useGeolocation'
import { IntentBox } from '@/components/route/IntentBox'
import { OptionCards, optionLabel } from '@/components/route/OptionCards'
import { OptionTable } from '@/components/route/OptionTable'
import { PlannerForm, type PlaceSeed, type PlannerState } from '@/components/route/PlannerForm'
import { RideBar } from '@/components/route/RideBar'
import { SelectedActions } from '@/components/route/SelectedActions'
import { FormError } from '@/components/ui/field'
import { api, ApiError } from '@/lib/api'
import { useAuth } from '@/lib/auth'

const DESKTOP_MQ = '(min-width: 1024px)'

function useIsDesktop(): boolean {
  const [desktop, setDesktop] = useState(() => window.matchMedia(DESKTOP_MQ).matches)
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_MQ)
    const onChange = () => setDesktop(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return desktop
}

const fitPadding = (desktop: boolean, hasOptions: boolean) => desktop
  ? { top: 96, right: 84, bottom: hasOptions ? 328 : 48, left: 400 }
  : { top: 80, right: 64, bottom: Math.round(window.innerHeight * 0.5) + 16, left: 24 }

// Arah loop dibaca dari id "loop-<derajat>"; server menerima paling banyak 36.
const loopBearings = (opts: RouteOption[]) =>
  opts.flatMap((o) => {
    const m = /^loop-(\d+)/.exec(o.id)
    return m ? [Number(m[1])] : []
  }).slice(-36)

export function MapPage() {
  const { me } = useAuth()
  const geo = useGeolocation()
  const location = useLocation()
  const navigate = useNavigate()
  const desktop = useIsDesktop()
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
  const [randomError, setRandomError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [randomizing, setRandomizing] = useState(false)
  const userPicked = useRef(false)
  const savedOpenRef = useRef(false)
  const ridingRef = useRef(false)
  // Naik tiap daftar rute diganti, supaya hasil acak yang telat datang diabaikan.
  const genRef = useRef(0)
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
    genRef.current++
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
    setRandomError(null)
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
      genRef.current++
      setOptions([])
      setSavedName(null)
      setRandomError(null)
    }
    if (v.mode !== planner.mode) setPlaceSeed(null)
    setPlanner(v)
  }

  const applyIntent = (intent: Intent) => {
    const mode = intent.destinationQuery ? 'to_destination' : intent.mode
    const bike = intent.bike ?? planner.bike
    const preference = intent.avoidClimbs ? 'easy' : intent.preference
    if (mode !== planner.mode || bike !== planner.bike) {
      genRef.current++
      setOptions([])
      setSavedName(null)
      setRandomError(null)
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
    genRef.current++
    setOptions(opts)
    setSelectedId(opts[0]?.id ?? null)
    setSavedName(null)
    setRiding(false)
    setRandomError(null)
    setNotice(partial ? `Baru ketemu ${opts.length} opsi. Coba lagi buat variasi lain.` : null)
    setSnap('half')
  }

  const submit = async () => {
    if (!start) return
    setLoading(true)
    setError(null)
    setRandomError(null)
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

  const randomize = async () => {
    if (!start || loading || randomizing) return
    if (isDest && !destination) return
    const gen = genRef.current
    setRandomizing(true)
    setRandomError(null)
    try {
      const next = isDest
        ? (await api.route({ from: start, to: destination!, bike: planner.bike, randomize: true })).options
        : (await api.loop({
            start,
            distanceKm: planner.distanceKm,
            bike: planner.bike,
            preference: planner.preference,
            randomize: true,
            excludeBearings: loopBearings(options),
          })).options
      if (gen !== genRef.current) return
      const seen = new Set(options.map((o) => o.id))
      const fresh = next.filter((o) => !seen.has(o.id))
      if (!fresh.length) return setRandomError('Belum ketemu rute lain. Coba lagi ya.')
      setOptions((prev) => [...prev, ...fresh])
      setSelectedId(fresh[0]!.id)
    } catch (e) {
      if (gen === genRef.current) setRandomError(e instanceof ApiError ? e.message : 'Gagal ngacak rute. Coba lagi ya.')
    } finally {
      setRandomizing(false)
    }
  }

  const selectedIndex = options.findIndex((o) => o.id === selectedId)

  const plannerContent = (
    <div className="flex flex-col gap-4">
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
      <div className="border-t border-ink/10 pt-3.5">
        <IntentBox onApply={applyIntent} />
      </div>
    </div>
  )

  const returnSummary = activeReturn && selected && (
    <p className="text-xs text-muted tabular-nums">
      PP <b className="font-semibold text-ink whitespace-nowrap">{formatKm(selected.stats.distanceM + activeReturn.stats.distanceM)}</b>
      {' · '}
      <span className="whitespace-nowrap">{formatDuration(selected.stats.durationMin + activeReturn.stats.durationMin)}</span>
      {' · '}
      <span className="whitespace-nowrap">tanjakan {selected.stats.ascentM + activeReturn.stats.ascentM} m</span>
    </p>
  )

  const canRandomize = !savedName && !!start && (!isDest || !!destination)

  const resultsHeader = (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="truncate font-mono-accent text-xs font-semibold uppercase tracking-[0.12em] text-muted">
          {savedName ?? `Opsi rute · ${options.length}${isDest && destinationLabel ? ` ke ${destinationLabel}` : ''}`}
        </p>
      </div>
      {canRandomize && (
        <Button type="button" size="sm" variant="secondary" className="shrink-0" disabled={loading || randomizing} onClick={randomize}>
          <Shuffle className="size-4" aria-hidden />
          {randomizing ? 'Ngacak…' : 'Acak rute lain'}
        </Button>
      )}
    </div>
  )

  const resultsContent = options.length > 0 && (
    <section aria-label="Pilihan rute" className={desktop ? 'flex flex-col gap-2.5' : 'flex flex-col gap-3'}>
      {resultsHeader}
      <FormError message={randomError} />
      {desktop ? (
        <OptionTable options={options} selectedId={selectedId} onSelect={setSelectedId} onHover={setHoverId} />
      ) : (
        <OptionCards options={options} selectedId={selectedId} onSelect={setSelectedId} />
      )}
      {notice && <p role="status" className="rounded-xl bg-tint-peach px-3 py-2 text-xs font-medium text-ink">{notice}</p>}
      {selected && (
        <div className={desktop ? 'flex flex-wrap items-center justify-between gap-3 border-t border-ink/10 pt-2.5' : 'flex flex-col gap-3'}>
          {isDest && !savedName ? (
            <div className={desktop ? 'flex flex-wrap items-center gap-3' : 'flex flex-col gap-2'}>
              <div className={desktop ? 'flex items-center gap-2' : 'flex flex-col gap-1'}>
                {desktop && <span className="text-xs font-medium text-muted">Pulang</span>}
                <Segmented label="Pulang" value={returnMode} onChange={setReturnMode} className={desktop ? undefined : 'w-full'}
                  options={desktop
                    ? [{ value: 'same', label: 'Sama' }, { value: 'other', label: 'Rute lain' }]
                    : [{ value: 'same', label: 'Pulang: rute sama' }, { value: 'other', label: 'Pulang: rute lain' }]} />
              </div>
              {returnSummary}
              {returnMode === 'other' && !activeReturn && !returnError && (
                <p className="text-xs text-muted">Lagi nyari rute pulang…</p>
              )}
              <FormError message={returnError} />
            </div>
          ) : desktop ? (
            <p className="text-xs text-muted tabular-nums">
              Dipilih: <b className="font-semibold text-ink">{optionLabel(selected, selectedIndex)}</b>
              {' · '}
              <span className="whitespace-nowrap">{formatKm(selected.stats.distanceM)}</span>
            </p>
          ) : null}
          <SelectedActions
            key={selected.id}
            option={selected}
            returnOption={activeReturn}
            kind={planner.mode}
            bike={planner.bike}
            defaultName={defaultName}
            compact={desktop}
            onRide={() => {
              setRiding(true)
              if (geo.position) setFocus([...geo.position] as LngLat)
            }}
          />
        </div>
      )}
    </section>
  )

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
        fitPadding={fitPadding(desktop, options.length > 0)}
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
        <p role="status" className="material-chrome fixed inset-x-3 top-[76px] z-30 mx-auto max-w-md rounded-xl border border-ink/12 px-4 py-2 text-sm shadow-card sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2">
          Izin lokasi ditolak. Tap peta untuk pilih titik mulai.
        </p>
      )}
      {riding && selected ? (
        <RideBar option={selected} onStop={() => setRiding(false)} />
      ) : desktop ? (
        <>
          <aside
            aria-label="Panel rencana"
            className="material-chrome fixed left-4 top-20 z-40 max-h-[calc(100dvh-6rem)] w-[348px] overflow-y-auto overscroll-contain rounded-2xl border border-ink/12 p-4 shadow-float"
          >
            {plannerContent}
          </aside>
          {resultsContent && (
            <div className="material-chrome fixed bottom-9 left-[376px] right-4 z-40 rounded-2xl border border-ink/12 p-3 shadow-float">
              {resultsContent}
            </div>
          )}
        </>
      ) : (
        <Sheet snap={snap} onSnapChange={setSnap}>
          <div className="flex flex-col gap-4">
            {resultsContent}
            {plannerContent}
          </div>
        </Sheet>
      )}
    </div>
  )
}
