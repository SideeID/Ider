import { isInSupportedRegion, PLACE_SEARCH_BBOXES, type LngLat, type RegionBbox } from '@ider/shared'

export interface Place { label: string; point: LngLat }

export function photonUrl(q: string, bbox: RegionBbox = PLACE_SEARCH_BBOXES[0]!): string {
  const bounds = [bbox.minLon, bbox.minLat, bbox.maxLon, bbox.maxLat].join(',')
  return `https://photon.komoot.io/api/?${new URLSearchParams({ q, limit: '5', bbox: bounds })}`
}

export const photonUrls = (q: string) => PLACE_SEARCH_BBOXES.map((bbox) => photonUrl(q, bbox))

interface PhotonFeature { geometry?: { coordinates?: unknown }; properties?: Record<string, unknown> }

export function combinePhotonResults(results: PromiseSettledResult<Place[]>[]) {
  const successful = results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : [])
  const places = successful.flat()
  const unique = new Map(places.map((place) => [`${place.label}:${place.point.join(',')}`, place]))
  return { places: [...unique.values()], failed: successful.length === 0 }
}

export function parsePhoton(json: unknown): Place[] {
  const features = (json as { features?: PhotonFeature[] } | null)?.features
  if (!Array.isArray(features)) return []
  return features.flatMap((f) => {
    const c = f.geometry?.coordinates
    if (!Array.isArray(c) || typeof c[0] !== 'number' || typeof c[1] !== 'number'
      || !Number.isFinite(c[0]) || !Number.isFinite(c[1])) return []
    const point: LngLat = [c[0], c[1]]
    if (!isInSupportedRegion(point)) return []
    const p = f.properties ?? {}
    const parts = [p.name, p.city ?? p.county ?? p.state].filter((x): x is string => typeof x === 'string' && x !== '')
    return parts.length ? [{ label: [...new Set(parts)].join(', '), point }] : []
  })
}
