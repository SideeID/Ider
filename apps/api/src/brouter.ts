import type { LngLat, ProfileKey, RoadClass } from '@ider/shared'
import { BROUTER_CONCURRENCY, BROUTER_TIMEOUT_MS } from './config'
import { classifyWay } from './stats'

export interface TrackPoint { p: LngLat; c: RoadClass }
export interface BrouterRoute { points: TrackPoint[]; lengthM: number; ascentM: number }
export type RouteFn = (points: LngLat[], profile: ProfileKey, alternativeIdx?: number) => Promise<BrouterRoute>

export class NoRouteError extends Error {}
export class RoutingUnavailableError extends Error {}

export function parseBrouter(json: unknown): BrouterRoute {
  const f = (json as { features?: { geometry?: { coordinates?: number[][] }; properties?: Record<string, unknown> }[] })?.features?.[0]
  const coords = f?.geometry?.coordinates
  const props = f?.properties
  if (!Array.isArray(coords) || coords.length < 2 || !props) throw new Error('bukan respons rute BRouter')

  const points: TrackPoint[] = coords.map(([lon, lat]) => ({ p: [lon!, lat!], c: 'other' }))
  const messages = (props.messages as string[][] | undefined) ?? []
  const header = messages[0] ?? []
  const [iLon, iLat, iTags] = ['Longitude', 'Latitude', 'WayTags'].map((h) => header.indexOf(h)) as [number, number, number]

  // Tiap baris pesan = titik akhir sebuah way; titik sejak pesan sebelumnya mendapat kelas way itu.
  let from = 0
  for (const row of messages.slice(1)) {
    const lon = Number(row[iLon]) / 1e6
    const lat = Number(row[iLat]) / 1e6
    let to = from
    let best = Infinity
    for (let j = from; j < points.length; j++) {
      const d = Math.abs(points[j]!.p[0] - lon) + Math.abs(points[j]!.p[1] - lat)
      if (d < best) [best, to] = [d, j]
      if (d < 2e-6) break
    }
    const c = classifyWay(row[iTags] ?? '')
    for (let j = from === 0 ? 0 : from + 1; j <= to; j++) points[j]!.c = c
    from = to
  }

  return { points, lengthM: Number(props['track-length']), ascentM: Number(props['filtered ascend'] ?? 0) }
}

export function createLimiter(max: number) {
  let active = 0
  const queue: (() => void)[] = []
  const acquire = () => (active < max ? (active++, Promise.resolve()) : new Promise<void>((r) => queue.push(r)))
  const release = () => {
    const next = queue.shift()
    // Slot langsung diserahkan ke antrean berikutnya, jadi active tidak berubah.
    if (next) next()
    else active--
  }
  return async <T>(fn: () => Promise<T>): Promise<T> => {
    await acquire()
    try {
      return await fn()
    } finally {
      release()
    }
  }
}

export function createBrouterRoute(baseUrl: string): RouteFn {
  const limit = createLimiter(BROUTER_CONCURRENCY)
  return (points, profile, alternativeIdx = 0) =>
    limit(async () => {
      const lonlats = points.map(([lon, lat]) => `${lon.toFixed(6)},${lat.toFixed(6)}`).join('|')
      const url = `${baseUrl}/brouter?lonlats=${lonlats}&profile=${profile}&alternativeidx=${alternativeIdx}&format=geojson`
      let res: Response
      try {
        res = await fetch(url, { signal: AbortSignal.timeout(BROUTER_TIMEOUT_MS) })
      } catch (e) {
        throw new RoutingUnavailableError(String(e))
      }
      if (res.status === 400) throw new NoRouteError(await res.text())
      if (!res.ok) throw new RoutingUnavailableError(`BRouter HTTP ${res.status}`)
      return parseBrouter(await res.json())
    })
}
