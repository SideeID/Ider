import {
  PROFILES, regionOf,
  type Bike, type LngLat, type Preference, type ProfileKey,
  type ReturnRequest, type ReturnResponse, type RouteOption, type RouteRequest, type RouteResponse,
} from '@ider/shared'
import { requireUser } from './auth'
import { NoRouteError, type BrouterRoute, type RouteFn } from './brouter'
import { DEDUPE_SHARED, RETURN_MAX_SHARED, RETURN_OFFSET_FRACTION } from './config'
import { offsetMidpoint, sharedRatio } from './geo'
import { fail, isBike, json, readJson, validateLngLat } from './http'
import type { Handler, RouteTable } from './server'
import { toOption } from './stats'

export const PREFERENCES: Preference[] = ['short', 'trail_or_main', 'easy']
const MAX_OUTBOUND = 20_000

async function tryRoute(route: RouteFn, points: LngLat[], profile: ProfileKey, idx = 0): Promise<BrouterRoute | null> {
  try {
    return await route(points, profile, idx)
  } catch (err) {
    if (err instanceof NoRouteError) return null
    throw err
  }
}

const coordsOf = (r: BrouterRoute) => r.points.map((x) => x.p)

export async function planToDestination(
  { from, to, bike, randomize = false }: RouteRequest,
  route: RouteFn,
  random: () => number = Math.random,
): Promise<RouteResponse> {
  if (randomize) {
    // Titik antara acak di kiri atau kanan garis lurus, supaya hasilnya beda dari rute biasa.
    const startSide = random() < 0.5 ? 0 : 1
    const rot = Math.floor(random() * PREFERENCES.length)
    const order = PREFERENCES.map((_, i) => PREFERENCES[(rot + i) % PREFERENCES.length]!)
    const nonce = Math.floor(random() * 1e6).toString(36)
    const raw = await Promise.all(order.map((pref, i) => {
      const side = (i + startSide) % 2 === 0 ? 'left' : 'right'
      const via = offsetMidpoint(from, to, 0.15 + random() * 0.3, side)
      return tryRoute(route, [from, via, to], PROFILES[bike][pref])
    }))
    if (raw.every((r) => r === null)) throw new NoRouteError('semua rute acak gagal')
    const options: RouteOption[] = []
    for (const [i, pref] of order.entries()) {
      const r = raw[i]
      if (!r || options.some((o) => sharedRatio(coordsOf(r), o.coords) > DEDUPE_SHARED)) continue
      const profile = PROFILES[bike][pref]
      options.push(toOption(r, { id: `${profile}-rand-${nonce}-${i}`, preference: pref, profile, bike }))
    }
    return { options }
  }

  const first = await Promise.all(PREFERENCES.map((pref) => tryRoute(route, [from, to], PROFILES[bike][pref])))
  if (first.every((r) => r === null)) throw new NoRouteError('semua profil gagal')

  const options: RouteOption[] = []
  for (const [i, pref] of PREFERENCES.entries()) {
    const profile = PROFILES[bike][pref]
    // Profil yang rutenya kembar dicoba sekali lagi dengan alternatif 1, lalu dibuang kalau masih kembar.
    const isTwin = (r: BrouterRoute) => options.some((o) => sharedRatio(coordsOf(r), o.coords) > DEDUPE_SHARED)
    let r = first[i]
    let idx = 0
    if (r && isTwin(r)) {
      r = await tryRoute(route, [from, to], profile, 1)
      idx = 1
      if (r && isTwin(r)) r = null
    }
    if (r) options.push(toOption(r, { id: `${profile}-${idx}`, preference: pref, profile, bike }))
  }
  return { options }
}

export function preferenceOf(bike: Bike, profile: ProfileKey): Preference | undefined {
  return PREFERENCES.find((p) => PROFILES[bike][p] === profile)
}

// Coba alternatif BRouter dulu; kalau semua masih mirip rute pergi, paksa lewat titik antara di kiri dan kanan.
export async function planReturn({ from, to, bike, profile, outbound }: ReturnRequest, route: RouteFn): Promise<ReturnResponse> {
  const candidates: { id: string; r: BrouterRoute; shared: number }[] = []
  const add = (id: string, r: BrouterRoute) => candidates.push({ id, r, shared: sharedRatio(coordsOf(r), outbound) })

  add(`${profile}-0`, await route([from, to], profile, 0))
  for (let idx = 1; idx <= 3; idx++) {
    const r = await route([from, to], profile, idx).catch(() => null)
    if (!r) break
    add(`${profile}-${idx}`, r)
  }
  const best = () => candidates.reduce((a, b) => (b.shared < a.shared ? b : a))
  if (best().shared > RETURN_MAX_SHARED) {
    for (const side of ['left', 'right'] as const) {
      const via = offsetMidpoint(from, to, RETURN_OFFSET_FRACTION, side)
      const r = await tryRoute(route, [from, via, to], profile)
      if (r) add(`${profile}-via-${side}`, r)
    }
  }
  const { id, r } = best()
  return { option: toOption(r, { id, preference: preferenceOf(bike, profile)!, profile, bike }) }
}

const OUT_OF_REGION = () => fail('out_of_region', 422, 'Titik awal dan tujuan harus berada di wilayah yang sama dan didukung.')
const BAD_INPUT = () => fail('invalid_input', 400, 'Titik atau jenis sepeda nggak valid.')

const destinationRoute: Handler = async (req, ctx) => {
  const user = requireUser(req, ctx)
  if (user instanceof Response) return user
  const body = await readJson<RouteRequest>(req)
  if (
    !body || !validateLngLat(body.from) || !validateLngLat(body.to) || !isBike(body.bike)
    || (body.randomize !== undefined && typeof body.randomize !== 'boolean')
  ) return BAD_INPUT()
  const fromRegion = regionOf(body.from)
  if (!fromRegion || regionOf(body.to) !== fromRegion) return OUT_OF_REGION()
  return json(await planToDestination({ from: body.from, to: body.to, bike: body.bike, randomize: body.randomize }, ctx.deps.route))
}

const returnRoute: Handler = async (req, ctx) => {
  const user = requireUser(req, ctx)
  if (user instanceof Response) return user
  const body = await readJson<ReturnRequest>(req)
  if (
    !body || !validateLngLat(body.from) || !validateLngLat(body.to) || !isBike(body.bike)
    || !preferenceOf(body.bike, body.profile)
    || !Array.isArray(body.outbound) || body.outbound.length < 2 || body.outbound.length > MAX_OUTBOUND
    || !body.outbound.every(validateLngLat)
  ) return BAD_INPUT()
  const fromRegion = regionOf(body.from)
  if (!fromRegion || regionOf(body.to) !== fromRegion) return OUT_OF_REGION()
  const { from, to, bike, profile, outbound } = body
  return json(await planReturn({ from, to, bike, profile, outbound }, ctx.deps.route))
}

export const routeRoutes: RouteTable = {
  '/api/route': { POST: destinationRoute },
  '/api/route/return': { POST: returnRoute },
}
