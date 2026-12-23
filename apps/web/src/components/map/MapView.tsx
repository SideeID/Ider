import type { LngLat, RouteOption } from '@ider/shared'
import { DEFAULT_CENTER } from '@ider/shared'
import { Layers, LocateFixed, Minus, Plus } from 'lucide-react'
import { Map as MlMap, Marker, setWorkerUrl, type GeoJSONSource, type MapMouseEvent, type PaddingOptions } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs' with { type: 'file' }
import 'maplibre-gl/dist/maplibre-gl.css'
import type { FeatureCollection } from 'geojson'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { boundsOf, routeToFeatures } from '@/lib/route-geo'
import { cn } from '@/lib/utils'
import { BASE_STYLE_URL, CLASS_COLORS, ESRI_KEY, OPTION_COLORS, satelliteSource } from './map-style'

export interface MapViewProps {
  start: LngLat | null
  destination?: LngLat | null
  userPos?: LngLat | null
  options?: RouteOption[]
  selectedId?: string | null
  returnOption?: RouteOption | null
  colorByClass?: boolean
  satellite?: boolean
  focus?: LngLat | null
  fitPadding?: PaddingOptions
  onMapClick?: (p: LngLat) => void
  onStartDrag?: (p: LngLat) => void
  onLocate?: () => void
  onSatelliteChange?: (on: boolean) => void
}

setWorkerUrl(new URL(workerUrl, location.href).href)

const EMPTY: FeatureCollection = { type: 'FeatureCollection', features: [] }

function markerEl(kind: 'start' | 'dest' | 'user') {
  const el = document.createElement('div')
  if (kind === 'user') {
    el.className = 'size-4 rounded-full border-[3px] border-white bg-[#007bb2] shadow-elevated'
    el.setAttribute('aria-label', 'Posisi saya')
    return el
  }
  el.className = cn(
    'size-6 rounded-full border-[3px] border-white shadow-elevated',
    kind === 'start' ? 'bg-ink' : 'bg-[#c13c3b]',
  )
  el.setAttribute('aria-label', kind === 'start' ? 'Titik mulai' : 'Tujuan')
  return el
}

function MapButton({ label, onClick, pressed, children }: { label: string; onClick: () => void; pressed?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        'material-chrome flex size-11 items-center justify-center rounded-full border border-white/70 text-ink shadow-card transition',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-terracotta active:scale-95 motion-reduce:active:scale-100',
        pressed && 'bg-brand',
      )}
    >
      {children}
    </button>
  )
}

export function MapView(props: MapViewProps) {
  const { start, destination, userPos, options = [], selectedId, returnOption, colorByClass, satellite, focus, fitPadding } = props
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<MlMap | null>(null)
  const markers = useRef<{ start?: Marker; dest?: Marker; user?: Marker }>({})
  // Listener peta dipasang sekali saja, jadi handler terbaru dibaca lewat ref.
  const handlers = useRef(props)
  handlers.current = props
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const m = new MlMap({
      container: container.current!,
      style: BASE_STYLE_URL,
      center: start ?? DEFAULT_CENTER,
      zoom: 13,
      attributionControl: { compact: true },
    })
    map.current = m
    m.on('load', () => {
      if (ESRI_KEY) {
        m.addSource('satellite', satelliteSource(ESRI_KEY))
        m.addLayer({ id: 'satellite', type: 'raster', source: 'satellite', layout: { visibility: 'none' } })
      }
      m.addSource('routes', { type: 'geojson', data: EMPTY })
      m.addSource('classes', { type: 'geojson', data: EMPTY })
      m.addSource('return', { type: 'geojson', data: EMPTY })
      m.addLayer({
        id: 'return-casing', type: 'line', source: 'return',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': 7 },
      })
      m.addLayer({
        id: 'return-line', type: 'line', source: 'return',
        layout: { 'line-join': 'round' },
        paint: { 'line-color': '#3a2f2a', 'line-width': 4, 'line-dasharray': [1.5, 1.5] },
      })
      m.addLayer({
        id: 'routes-casing', type: 'line', source: 'routes',
        layout: { 'line-join': 'round', 'line-cap': 'round', 'line-sort-key': ['get', 'order'] },
        paint: { 'line-color': '#ffffff', 'line-width': 8, 'line-opacity': ['get', 'opacity'] },
      })
      m.addLayer({
        id: 'routes-line', type: 'line', source: 'routes',
        layout: { 'line-join': 'round', 'line-cap': 'round', 'line-sort-key': ['get', 'order'] },
        paint: { 'line-color': ['get', 'color'], 'line-width': 5, 'line-opacity': ['get', 'opacity'] },
      })
      m.addLayer({
        id: 'classes-line', type: 'line', source: 'classes',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-width': 5,
          'line-color': ['match', ['get', 'roadClass'],
            'main', CLASS_COLORS.main, 'small', CLASS_COLORS.small, 'unpaved', CLASS_COLORS.unpaved, CLASS_COLORS.other],
        },
      })
      setReady(true)
    })
    m.on('click', (e: MapMouseEvent) => handlers.current.onMapClick?.([e.lngLat.lng, e.lngLat.lat]))
    return () => m.remove()
  }, [])

  useEffect(() => {
    const m = map.current
    if (!m) return
    const sync = (key: 'start' | 'dest' | 'user', p: LngLat | null | undefined) => {
      if (!p) {
        markers.current[key]?.remove()
        markers.current[key] = undefined
        return
      }
      if (!markers.current[key]) {
        const mk = new Marker({ element: markerEl(key), draggable: key === 'start' })
        if (key === 'start') mk.on('dragend', () => {
          const { lng, lat } = mk.getLngLat()
          handlers.current.onStartDrag?.([lng, lat])
        })
        markers.current[key] = mk.setLngLat(p).addTo(m)
      } else markers.current[key]!.setLngLat(p)
    }
    sync('start', start)
    sync('dest', destination)
    sync('user', userPos)
  }, [start, destination, userPos])

  useEffect(() => {
    if (!ready) return
    const m = map.current!
    const anySelected = options.some((o) => o.id === selectedId)
    const selected = options.find((o) => o.id === selectedId)
    ;(m.getSource('routes') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: options
        .filter((o) => !(colorByClass && o.id === selectedId))
        .map((o, i) => ({
          type: 'Feature',
          properties: {
            color: OPTION_COLORS[i % OPTION_COLORS.length],
            opacity: !anySelected || o.id === selectedId ? 1 : 0.35,
            order: o.id === selectedId ? 1 : 0,
          },
          geometry: { type: 'LineString', coordinates: o.coords },
        })),
    })
    ;(m.getSource('classes') as GeoJSONSource).setData(colorByClass && selected ? routeToFeatures(selected) : EMPTY)
  }, [ready, options, selectedId, colorByClass])

  useEffect(() => {
    if (!ready) return
    ;(map.current!.getSource('return') as GeoJSONSource).setData(returnOption
      ? { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: returnOption.coords } }] }
      : EMPTY)
  }, [ready, returnOption])

  useEffect(() => {
    const coords = options.flatMap((o) => o.coords)
    if (!map.current || coords.length < 2) return
    map.current.fitBounds(boundsOf(coords), { padding: fitPadding ?? 48, maxZoom: 16, duration: 600 })
  }, [options])

  useEffect(() => {
    if (ready && ESRI_KEY) map.current!.setLayoutProperty('satellite', 'visibility', satellite ? 'visible' : 'none')
  }, [ready, satellite])

  useEffect(() => {
    if (focus) map.current?.flyTo({ center: focus, zoom: Math.max(map.current.getZoom(), 14), duration: 800 })
  }, [focus])

  return (
    <div className="absolute inset-0">
      <div ref={container} className="h-full w-full" />
      <div className="absolute right-3 top-[140px] z-10 flex flex-col gap-2 sm:right-6 lg:top-20">
        <MapButton label="Perbesar" onClick={() => map.current?.zoomIn()}><Plus className="size-5" /></MapButton>
        <MapButton label="Perkecil" onClick={() => map.current?.zoomOut()}><Minus className="size-5" /></MapButton>
        <MapButton label="Lokasi saya" onClick={() => props.onLocate?.()}><LocateFixed className="size-5" /></MapButton>
        {ESRI_KEY && (
          <MapButton label="Satelit" pressed={!!satellite} onClick={() => props.onSatelliteChange?.(!satellite)}>
            <Layers className="size-5" />
          </MapButton>
        )}
      </div>
    </div>
  )
}
