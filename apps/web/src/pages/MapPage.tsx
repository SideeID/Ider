import type { LngLat, RouteOption } from '@ider/shared'
import { useEffect, useRef, useState } from 'react'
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
      const res = await api.loop({ start, distanceKm: planner.distanceKm, bike: planner.bike, preference: planner.preference })
      showOptions(res.options, res.partial)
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
        options={options}
        selectedId={hoverId ?? selectedId}
        satellite={satellite}
        focus={focus}
        fitPadding={fitPadding()}
        onMapClick={pick}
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
            </section>
          )}
          <PlannerForm
            value={planner}
            onChange={setPlanner}
            onSubmit={submit}
            loading={loading}
            canSubmit={!!start}
            hint={start ? undefined : 'Pilih titik mulai dulu'}
          >
            <FormError message={error} />
          </PlannerForm>
        </div>
      </Sheet>
    </div>
  )
}
