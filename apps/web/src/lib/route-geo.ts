import type { LngLat, RoadClass, RouteOption } from '@ider/shared'
import type { FeatureCollection, LineString } from 'geojson'

export type ClassFeatures = FeatureCollection<LineString, { roadClass: RoadClass }>

// Ruas berurutan yang kelas jalannya sama digabung jadi satu garis.
export function routeToFeatures(option: Pick<RouteOption, 'coords' | 'classes'>): ClassFeatures {
  const fc: ClassFeatures = { type: 'FeatureCollection', features: [] }
  option.classes.forEach((roadClass, i) => {
    const a = option.coords[i]!
    const b = option.coords[i + 1]!
    const last = fc.features.at(-1)
    if (last?.properties.roadClass === roadClass) last.geometry.coordinates.push(b)
    else fc.features.push({ type: 'Feature', properties: { roadClass }, geometry: { type: 'LineString', coordinates: [a, b] } })
  })
  return fc
}

export function boundsOf(coords: LngLat[]): [LngLat, LngLat] {
  let [w, s, e, n] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const [lon, lat] of coords) {
    w = Math.min(w, lon); e = Math.max(e, lon)
    s = Math.min(s, lat); n = Math.max(n, lat)
  }
  return [[w, s], [e, n]]
}

export function reverseOption(o: RouteOption): RouteOption {
  return { ...o, coords: [...o.coords].reverse(), classes: [...o.classes].reverse() }
}
