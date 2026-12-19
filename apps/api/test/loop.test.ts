import { afterEach, expect, test } from 'bun:test'
import type { LngLat, LoopResponse, RouteStats } from '@ider/shared'
import { NoRouteError, RoutingUnavailableError, type RouteFn } from '../src/brouter'
import { destination, haversineM, lineLengthM, sharedRatio } from '../src/geo'
import { generateLoop, radiusFor, scoreCandidate, type Candidate } from '../src/loop'
import { addUser, loginCookie, startTestServer } from './helpers'

const START: LngLat = [114.27, -8.4]
const seq = () => 0.42

// Lingkaran berjari-jari radius(r) melewati start; r dibaca dari waypoint w1–w3 (diametral).
function circleRoute(radius: (r: number) => number): RouteFn {
  return async (points) => {
    const [, w1, , w3] = points as [LngLat, LngLat, LngLat, LngLat, LngLat]
    const r = haversineM(w1, w3) / 2
    const center: LngLat = [(w1[0] + w3[0]) / 2, (w1[1] + w3[1]) / 2]
    const R = radius(r)
    const coords = Array.from({ length: 65 }, (_, i) => destination(center, (i * 360) / 64, R))
    return { points: coords.map((p) => ({ p, c: 'small' as const })), lengthM: lineLengthM(coords), ascentM: 100 }
  }
}

const loop = (route: RouteFn, distanceKm = 10, timeoutMs = 5000) =>
  generateLoop({ start: START, distanceKm, bike: 'mtb' }, route, { random: seq, timeoutMs })

test('radiusFor 10 km dengan f 1.3 ≈ 1224 m', () => expect(radiusFor(10_000)).toBeCloseTo(1224.3, 0))

test('koreksi jarak: hasil dalam ±10% target walau tebakan awal meleset', async () => {
  const { options, partial } = await loop(circleRoute((r) => r * 1.6 / 1.3))
  expect(partial).toBe(false)
  expect(options.length).toBeGreaterThan(0)
  for (const o of options) {
    expect(o.stats.distanceM).toBeGreaterThanOrEqual(9000)
    expect(o.stats.distanceM).toBeLessThanOrEqual(11000)
    expect(o.outOfTolerance).toBeUndefined()
  }
})

test('maks 3 opsi, saling beda (shared < 50%)', async () => {
  const { options } = await loop(circleRoute((r) => r))
  expect(options.length).toBe(3)
  for (const a of options) for (const b of options) {
    if (a !== b) expect(sharedRatio(a.coords, b.coords)).toBeLessThan(0.5)
  }
  expect(new Set(options.map((o) => o.id)).size).toBe(3)
})

test('tidak ada yang masuk toleransi → 1 opsi terdekat, outOfTolerance true', async () => {
  const { options } = await loop(circleRoute(() => 500))
  expect(options.length).toBe(1)
  expect(options[0]!.outOfTolerance).toBe(true)
})

test('waktu habis → partial true dan tetap mengembalikan kandidat yang sudah ada', async () => {
  const base = circleRoute((r) => r)
  let calls = 0
  const route: RouteFn = async (...args) => {
    if (++calls > 1) await Bun.sleep(200)
    return base(...args)
  }
  const t0 = Date.now()
  const { options, partial } = await loop(route, 10, 100)
  expect(Date.now() - t0).toBeLessThan(190)
  expect(partial).toBe(true)
  expect(options.length).toBe(1)
})

test('road: jalan utama tidak dihukum dalam skor', () => {
  const stats = (mainRoadPct: number): RouteStats =>
    ({ distanceM: 10_000, ascentM: 0, durationMin: 30, mainRoadPct, smallRoadPct: 100 - mainRoadPct, unpavedPct: 0, overlapPct: 0 })
  const cand = (main: number): Candidate =>
    ({ route: { points: [], lengthM: 10_000, ascentM: 0 }, bearing: 0, lengthM: 10_000, overlap: 0, stats: stats(main) })
  expect(scoreCandidate(cand(80), 10_000, 'road')).toBe(scoreCandidate(cand(0), 10_000, 'road'))
  expect(scoreCandidate(cand(80), 10_000, 'mtb')).toBeGreaterThan(scoreCandidate(cand(0), 10_000, 'mtb'))
})

test('overlapPct diisi untuk opsi loop', async () => {
  const { options } = await loop(circleRoute((r) => r))
  for (const o of options) expect(o.stats.overlapPct).toBe(0)
})

let s: ReturnType<typeof startTestServer> | undefined
afterEach(() => { s?.stop(); s = undefined })

async function api(route: RouteFn, body: unknown) {
  s = startTestServer({ route })
  addUser(s, 'budi')
  const cookie = await loginCookie(s, 'budi')
  return s.call('/api/loop', { method: 'POST', cookie, body: JSON.stringify(body) })
}
const errorOf = async (res: Response) => ((await res.json()) as { error: string }).error

test('semua NoRoute → 422 no_route; BRouter down → 503', async () => {
  const body = { start: START, distanceKm: 10, bike: 'mtb' }
  let res = await api(async () => { throw new NoRouteError('x') }, body)
  expect(res.status).toBe(422)
  expect(await errorOf(res)).toBe('no_route')
  s!.stop(); s = undefined
  res = await api(async () => { throw new RoutingUnavailableError('down') }, body)
  expect(res.status).toBe(503)
  expect(await errorOf(res)).toBe('routing_unavailable')
})

test('distanceKm 0 atau 101 → 400 invalid_input', async () => {
  for (const distanceKm of [0, 101, 'x']) {
    const res = await api(circleRoute((r) => r), { start: START, distanceKm, bike: 'mtb' })
    expect(res.status).toBe(400)
    expect(await errorOf(res)).toBe('invalid_input')
    s!.stop(); s = undefined
  }
})

test('endpoint loop sukses memakai profil trail_or_main default', async () => {
  const profiles = new Set<string>()
  const base = circleRoute((r) => r)
  const res = await api(async (p, profile, i) => { profiles.add(profile); return base(p, profile, i) },
    { start: START, distanceKm: 10, bike: 'road' })
  expect(res.status).toBe(200)
  expect(((await res.json()) as LoopResponse).options[0]!.profile).toBe('road-main')
  expect([...profiles]).toEqual(['road-main'])
})

test('endpoint loop menerima titik start di Sulawesi Utara', async () => {
  const res = await api(circleRoute((r) => r), { start: [124.84, 1.49], distanceKm: 10, bike: 'mtb' })
  expect(res.status).toBe(200)
})

test('randomize loop: hindari bearing yang dikecualikan dan id ber-suffix unik', async () => {
  const excluded = [0, 135, 270]
  const res = await generateLoop(
    { start: START, distanceKm: 10, bike: 'mtb', randomize: true, excludeBearings: excluded },
    circleRoute((r) => r),
    { random: () => 0.01, timeoutMs: 5000 },
  )
  expect(res.options.length).toBeGreaterThan(0)
  for (const o of res.options) {
    expect(o.id).toMatch(/^loop-\d+-[a-z0-9]+$/)
    const b = Number(/^loop-(\d+)/.exec(o.id)![1])
    for (const e of excluded) {
      const d = Math.abs(b - e) % 360
      expect(d > 180 ? 360 - d : d).toBeGreaterThanOrEqual(20)
    }
  }
})

test('randomize loop: fallback bila semua arah sudah dikecualikan', async () => {
  const all = Array.from({ length: 24 }, (_, i) => i * 15)
  const res = await generateLoop(
    { start: START, distanceKm: 10, bike: 'mtb', randomize: true, excludeBearings: all },
    circleRoute((r) => r),
    { random: () => 0.2, timeoutMs: 5000 },
  )
  expect(res.options.length).toBeGreaterThan(0)
})

test('excludeBearings atau randomize tidak valid → 400 invalid_input', async () => {
  for (const extra of [{ randomize: 'yes' }, { excludeBearings: [400] }, { excludeBearings: 'x' }]) {
    const res = await api(circleRoute((r) => r), { start: START, distanceKm: 10, bike: 'mtb', ...extra })
    expect(res.status).toBe(400)
    expect(await errorOf(res)).toBe('invalid_input')
    s!.stop(); s = undefined
  }
})
