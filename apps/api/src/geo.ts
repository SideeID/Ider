import type { LngLat } from '@ider/shared'

const R = 6_371_000
const rad = (d: number) => (d * Math.PI) / 180
const deg = (r: number) => (r * 180) / Math.PI

export function haversineM([lon1, lat1]: LngLat, [lon2, lat2]: LngLat): number {
  const dLat = rad(lat2 - lat1)
  const dLon = rad(lon2 - lon1)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export function lineLengthM(coords: LngLat[]): number {
  let sum = 0
  for (let i = 1; i < coords.length; i++) sum += haversineM(coords[i - 1]!, coords[i]!)
  return sum
}

export function bearingDeg([lon1, lat1]: LngLat, [lon2, lat2]: LngLat): number {
  const y = Math.sin(rad(lon2 - lon1)) * Math.cos(rad(lat2))
  const x = Math.cos(rad(lat1)) * Math.sin(rad(lat2)) - Math.sin(rad(lat1)) * Math.cos(rad(lat2)) * Math.cos(rad(lon2 - lon1))
  return (deg(Math.atan2(y, x)) + 360) % 360
}

export function destination([lon, lat]: LngLat, bearing: number, distM: number): LngLat {
  const d = distM / R
  const b = rad(bearing)
  const lat1 = rad(lat)
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(b))
  const lon2 = rad(lon) + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(lat1), Math.cos(d) - Math.sin(lat1) * Math.sin(lat2))
  return [deg(lon2), deg(lat2)]
}

export function loopWaypoints(start: LngLat, bearing: number, radiusM: number): LngLat[] {
  const center = destination(start, bearing, radiusM)
  const startAngle = bearing + 180
  return [90, 180, 270].map((a) => destination(center, startAngle + a, radiusM))
}

const pointKey = ([lon, lat]: LngLat) => `${lon.toFixed(5)},${lat.toFixed(5)}`

export function segmentKey(a: LngLat, b: LngLat): string {
  const [ka, kb] = [pointKey(a), pointKey(b)]
  return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`
}

function segments(coords: LngLat[]) {
  return coords.slice(1).map((b, i) => ({ key: segmentKey(coords[i]!, b), len: haversineM(coords[i]!, b) }))
}

export function overlapRatio(coords: LngLat[]): number {
  const segs = segments(coords)
  const count = new Map<string, number>()
  for (const s of segs) count.set(s.key, (count.get(s.key) ?? 0) + 1)
  const total = segs.reduce((t, s) => t + s.len, 0)
  const repeated = segs.reduce((t, s) => t + (count.get(s.key)! > 1 ? s.len : 0), 0)
  return total ? repeated / total : 0
}

export function sharedRatio(a: LngLat[], b: LngLat[]): number {
  const keys = new Set(segments(b).map((s) => s.key))
  const segs = segments(a)
  const total = segs.reduce((t, s) => t + s.len, 0)
  const shared = segs.reduce((t, s) => t + (keys.has(s.key) ? s.len : 0), 0)
  return total ? shared / total : 0
}

export function trimSpurs<T extends { p: LngLat }>(points: T[]): T[] {
  const out: T[] = []
  for (const pt of points) {
    const k = pointKey(pt.p)
    if (out.length >= 2 && pointKey(out[out.length - 2]!.p) === k) {
      out.pop()
      continue
    }
    if (out.length && pointKey(out[out.length - 1]!.p) === k) continue
    out.push(pt)
  }
  return out.length >= 2 ? out : points
}

export function offsetMidpoint(a: LngLat, b: LngLat, fraction: number, side: 'left' | 'right'): LngLat {
  const mid: LngLat = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const turn = side === 'left' ? -90 : 90
  return destination(mid, bearingDeg(a, b) + turn, fraction * haversineM(a, b))
}
