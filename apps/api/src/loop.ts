import {
  DISTANCE_TOLERANCE, isInSupportedRegion, LOOP_KM, PROFILES,
  type Bike, type LoopRequest, type LoopResponse, type RouteStats,
} from '@ider/shared'
import { requireUser } from './auth'
import { NoRouteError, type BrouterRoute, type RouteFn } from './brouter'
import {
  LOOP_BEARINGS, LOOP_MAX_ITER, LOOP_TIMEOUT_MS, MAX_SHARED_BETWEEN_OPTIONS, SCORE_WEIGHTS, TORTUOSITY,
} from './config'
import { lineLengthM, loopWaypoints, overlapRatio, sharedRatio, trimSpurs } from './geo'
import { fail, isBike, json, readJson, validateLngLat } from './http'
import { PREFERENCES } from './route'
import type { Handler, RouteTable } from './server'
import { computeStats, toOption } from './stats'

export interface Candidate { route: BrouterRoute; bearing: number; lengthM: number; overlap: number; stats: RouteStats }

// Dari keliling = 2πr; f mengoreksi jalan asli yang berkelok dan lebih panjang dari lingkaran.
export function radiusFor(targetM: number, f = TORTUOSITY): number {
  return targetM / (2 * Math.PI * f)
}

const distErr = (c: Candidate, targetM: number) => Math.abs(c.lengthM - targetM) / targetM

const angularDiff = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360
  return d > 180 ? 360 - d : d
}

// Skor makin kecil makin baik. Untuk MTB, jalan raya menambah skor dan jalan tanah menguranginya.
export function scoreCandidate(c: Candidate, targetM: number, bike: Bike): number {
  const w = SCORE_WEIGHTS
  const roads = bike === 'road' ? 0 : w.mainRoad * c.stats.mainRoadPct / 100 - w.unpaved * c.stats.unpavedPct / 100
  return w.distance * distErr(c, targetM) + w.overlap * c.overlap + roads + w.ascent * c.route.ascentM / 1000
}

const coordsOf = (c: Candidate) => c.route.points.map((x) => x.p)

// Ambil sampai n kandidat yang tidak saling mirip; kalau semua di luar toleransi, cukup satu yang jaraknya terdekat.
export function pickDiverse(
  cands: Candidate[],
  targetM: number,
  bike: Bike,
  n = 3,
  { randomize = false, random = Math.random }: { randomize?: boolean; random?: () => number } = {},
): { picked: Candidate[]; outOfTolerance: boolean } {
  const inTol = cands.filter((c) => distErr(c, targetM) <= DISTANCE_TOLERANCE)
  if (!inTol.length) {
    const closest = cands.reduce((a, b) => (distErr(b, targetM) < distErr(a, targetM) ? b : a))
    return { picked: [closest], outOfTolerance: true }
  }
  const ordered = randomize
    ? shuffle(inTol, random)
    : [...inTol].sort((a, b) => scoreCandidate(a, targetM, bike) - scoreCandidate(b, targetM, bike))
  const picked: Candidate[] = []
  for (const c of ordered) {
    if (picked.length >= n) break
    if (picked.every((p) => sharedRatio(coordsOf(c), coordsOf(p)) < MAX_SHARED_BETWEEN_OPTIONS)) picked.push(c)
  }
  return { picked, outOfTolerance: false }
}

function shuffle<T>(xs: T[], random: () => number): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[a[i], a[j]] = [a[j]!, a[i]!]
  }
  return a
}

export async function generateLoop(
  { start, distanceKm, bike, preference, randomize = false, excludeBearings = [] }: LoopRequest,
  route: RouteFn,
  { timeoutMs = LOOP_TIMEOUT_MS, random = Math.random, now = Date.now }: { timeoutMs?: number; random?: () => number; now?: () => number } = {},
): Promise<LoopResponse> {
  const targetM = distanceKm * 1000
  const chosenPref = preference ?? (randomize ? PREFERENCES[Math.floor(random() * PREFERENCES.length)]! : 'trail_or_main')
  const profile = PROFILES[bike][chosenPref]
  const offset = randomize ? Math.floor(random() * 360) : 0
  const rotated = LOOP_BEARINGS.map((b) => (b + offset) % 360)
  const filtered = excludeBearings.length
    ? rotated.filter((b) => excludeBearings.every((e) => angularDiff(b, e) >= 20))
    : rotated
  const bearings = filtered.length ? filtered : rotated
  const deadline = now() + timeoutMs
  const best = new Map<number, Candidate>()
  const errors: unknown[] = []

  // ponytail: panggilan yang sudah antre di limiter tetap jalan setelah deadline; tambah AbortSignal kalau beban BRouter jadi masalah.
  const worker = async (bearing: number) => {
    let r = radiusFor(targetM)
    for (let i = 0; i < LOOP_MAX_ITER && now() < deadline; i++) {
      const br = await route([start, ...loopWaypoints(start, bearing, r), start], profile)
      const points = trimSpurs(br.points)
      const coords = points.map((x) => x.p)
      const L = lineLengthM(coords)
      const ascentM = br.lengthM ? br.ascentM * L / br.lengthM : br.ascentM // ponytail: tanjakan diskalakan, bukan dihitung ulang
      const cand: Candidate = {
        route: { points, lengthM: L, ascentM }, bearing, lengthM: L,
        overlap: overlapRatio(coords), stats: computeStats(points, ascentM, bike, true),
      }
      const prev = best.get(bearing)
      if (!prev || distErr(cand, targetM) < distErr(prev, targetM)) best.set(bearing, cand)
      if (distErr(cand, targetM) <= DISTANCE_TOLERANCE || !L) break
      // Rute kepanjangan mengecilkan radius, kependekan membesarkannya, lalu dicoba lagi.
      r *= targetM / L
    }
  }

  let finished = false
  const all = Promise.allSettled(
    shuffle(bearings, random).map((b) => worker(b).catch((e) => { errors.push(e) })),
  ).then(() => { finished = true })
  let timer: Timer | undefined
  await Promise.race([all, new Promise((res) => { timer = setTimeout(res, Math.max(0, deadline - now())) })])
  clearTimeout(timer)

  const cands = [...best.values()]
  if (!cands.length) throw errors[0] ?? new NoRouteError('tidak ada kandidat loop')
  const { picked, outOfTolerance } = pickDiverse(cands, targetM, bike, 3, { randomize, random })
  const nonce = randomize ? `-${Math.floor(random() * 1e6).toString(36)}` : ''
  const options = picked.map((c) => toOption(c.route, {
    id: `loop-${c.bearing}${nonce}`, preference: chosenPref, profile, bike, withOverlap: true, outOfTolerance,
  }))
  return { options, partial: !finished }
}

const isBearingList = (v: unknown): v is number[] =>
  Array.isArray(v) && v.length <= 36 && v.every((x) => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x < 360)

const generate: Handler = async (req, ctx) => {
  const user = requireUser(req, ctx)
  if (user instanceof Response) return user
  const body = await readJson<LoopRequest>(req)
  if (
    !body || !validateLngLat(body.start) || !isBike(body.bike)
    || typeof body.distanceKm !== 'number' || !(body.distanceKm >= LOOP_KM.min && body.distanceKm <= LOOP_KM.max)
    || (body.preference !== undefined && !PREFERENCES.includes(body.preference))
    || (body.randomize !== undefined && typeof body.randomize !== 'boolean')
    || (body.excludeBearings !== undefined && !isBearingList(body.excludeBearings))
  ) return fail('invalid_input', 400, `Jarak loop ${LOOP_KM.min}–${LOOP_KM.max} km, titik start dan jenis sepeda harus valid.`)
  if (!isInSupportedRegion(body.start)) return fail('out_of_region', 422, 'Titik harus berada di wilayah yang didukung.')
  const { start, distanceKm, bike, preference, randomize, excludeBearings } = body
  return json(await generateLoop({ start, distanceKm, bike, preference, randomize, excludeBearings }, ctx.deps.route))
}

export const loopRoutes: RouteTable = { '/api/loop': { POST: generate } }
