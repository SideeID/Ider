import type { LngLat } from '@ider/shared'
import { DEFAULT_CENTER } from '@ider/shared'
import { useEffect, useRef, useState } from 'react'
import { AppHeader } from '@/components/layout/AppHeader'
import { Sheet } from '@/components/layout/Sheet'
import { MapView } from '@/components/map/MapView'
import { useGeolocation } from '@/components/map/useGeolocation'

export function MapPage() {
  const geo = useGeolocation()
  const [start, setStart] = useState<LngLat | null>(null)
  const [focus, setFocus] = useState<LngLat | null>(null)
  const [satellite, setSatellite] = useState(false)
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

  return (
    <div className="fixed inset-0 overflow-hidden">
      <MapView
        start={start}
        satellite={satellite}
        focus={focus}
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
      <Sheet>
        <p className="text-sm text-muted">
          {start ? `Mulai: ${start[1].toFixed(5)}, ${start[0].toFixed(5)}` : `Tap peta untuk pilih titik mulai (default ${DEFAULT_CENTER[1]}, ${DEFAULT_CENTER[0]}).`}
        </p>
      </Sheet>
    </div>
  )
}
