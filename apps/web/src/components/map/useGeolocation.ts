import type { LngLat } from '@ider/shared'
import { useCallback, useEffect, useRef, useState } from 'react'

export type GeoStatus = 'idle' | 'asking' | 'ok' | 'denied' | 'unavailable'

export function useGeolocation() {
  const [position, setPosition] = useState<LngLat | null>(null)
  const [status, setStatus] = useState<GeoStatus>('idle')
  const watchId = useRef<number | null>(null)

  const onPos = useCallback((p: GeolocationPosition) => {
    setPosition([p.coords.longitude, p.coords.latitude])
    setStatus('ok')
  }, [])
  const onErr = useCallback((e: GeolocationPositionError) => {
    setStatus(e.code === e.PERMISSION_DENIED ? 'denied' : 'unavailable')
  }, [])

  const request = useCallback(() => {
    if (!('geolocation' in navigator)) return setStatus('unavailable')
    setStatus((s) => (s === 'ok' ? s : 'asking'))
    navigator.geolocation.getCurrentPosition(onPos, onErr, { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 })
  }, [onPos, onErr])

  const watch = useCallback((on: boolean) => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current)
    watchId.current = on && 'geolocation' in navigator
      ? navigator.geolocation.watchPosition(onPos, onErr, { enableHighAccuracy: true, maximumAge: 5_000 })
      : null
  }, [onPos, onErr])

  useEffect(() => () => { if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current) }, [])

  return { position, status, request, watch }
}
