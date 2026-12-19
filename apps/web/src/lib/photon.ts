import { JATIM_BBOX, type LngLat } from '@ider/shared'

export interface Place { label: string; point: LngLat }

const BBOX = [JATIM_BBOX.minLon, JATIM_BBOX.minLat, JATIM_BBOX.maxLon, JATIM_BBOX.maxLat].join(',')

export function photonUrl(q: string): string {
  return `https://photon.komoot.io/api/?${new URLSearchParams({ q, limit: '5', bbox: BBOX })}`
}

interface PhotonFeature { geometry?: { coordinates?: unknown }; properties?: Record<string, unknown> }

export function parsePhoton(json: unknown): Place[] {
  const features = (json as { features?: PhotonFeature[] } | null)?.features
  if (!Array.isArray(features)) return []
  return features.flatMap((f) => {
    const c = f.geometry?.coordinates
    if (!Array.isArray(c) || !Number.isFinite(c[0]) || !Number.isFinite(c[1])) return []
    const p = f.properties ?? {}
    const parts = [p.name, p.city ?? p.county ?? p.state].filter((x): x is string => typeof x === 'string' && x !== '')
    return parts.length ? [{ label: [...new Set(parts)].join(', '), point: [c[0], c[1]] as LngLat }] : []
  })
}
