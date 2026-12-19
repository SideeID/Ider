import { afterEach, expect, test } from 'bun:test'
import type { LngLat, ReturnResponse, RouteResponse } from '@ider/shared'
import { NoRouteError, RoutingUnavailableError, type RouteFn } from '../src/brouter'
import { offsetMidpoint } from '../src/geo'
import { addUser, defaultFakePath, fakeRoute, loginCookie, startTestServer } from './helpers'

const A: LngLat = [114.27, -8.4]
const B: LngLat = [114.29, -8.38]
const X: LngLat = [114.285, -8.395]
const Y: LngLat = [114.275, -8.385]

let s: ReturnType<typeof startTestServer>
afterEach(() => s.stop())

async function setup(route: RouteFn = fakeRoute()) {
  s = startTestServer({ route })
  addUser(s, 'budi')
  const cookie = await loginCookie(s, 'budi')
  return (path: string, body: unknown) => s.call(path, { method: 'POST', cookie, body: JSON.stringify(body) })
}
const errorOf = async (res: Response) => ((await res.json()) as { error: string; message: string })

test('3 opsi, satu per profil, berurutan short/trail_or_main/easy', async () => {
  const post = await setup()
  const res = await post('/api/route', { from: A, to: B, bike: 'mtb' })
  expect(res.status).toBe(200)
  const { options } = (await res.json()) as RouteResponse
  expect(options.map((o) => o.profile)).toEqual(['mtb-short', 'mtb-trail', 'mtb-easy'])
  expect(options.map((o) => o.preference)).toEqual(['short', 'trail_or_main', 'easy'])
  expect(options.map((o) => o.id)).toEqual(['mtb-short-0', 'mtb-trail-0', 'mtb-easy-0'])
  expect(options[0]!.coords[0]).toEqual(A)
})

test('opsi kembar (>80% sama) diganti alternativeidx 1', async () => {
  const post = await setup(fakeRoute((pts, profile, idx) => (idx === 0 ? [A, X, B] : defaultFakePath(pts, profile, idx))))
  const { options } = (await (await post('/api/route', { from: A, to: B, bike: 'road' })).json()) as RouteResponse
  expect(options.map((o) => o.id)).toEqual(['road-short-0', 'road-main-1', 'road-easy-1'])
})

test('alternatif yang gagal dibuang', async () => {
  const post = await setup(fakeRoute((_pts, _p, idx) => {
    if (idx > 0) throw new NoRouteError('alt')
    return [A, X, B]
  }))
  const { options } = (await (await post('/api/route', { from: A, to: B, bike: 'mtb' })).json()) as RouteResponse
  expect(options.map((o) => o.id)).toEqual(['mtb-short-0'])
})

test('titik di luar wilayah yang didukung → 422 out_of_region', async () => {
  const post = await setup()
  const res = await post('/api/route', { from: A, to: [115.2, -8.65], bike: 'mtb' })
  expect(res.status).toBe(422)
  expect(await errorOf(res)).toEqual({
    error: 'out_of_region',
    message: 'Titik awal dan tujuan harus berada di wilayah yang sama dan didukung.',
  })
})

test('rute antaraprovinsi Sulawesi diterima, tetapi rute antarpulau ditolak', async () => {
  const post = await setup()
  const crossProvince = await post('/api/route', {
    from: [119.5405, -2.0214],
    to: [124.84, 1.49],
    bike: 'mtb',
  })
  expect(crossProvince.status).toBe(200)
  const crossIsland = await post('/api/route', { from: A, to: [119.5405, -2.0214], bike: 'mtb' })
  expect(crossIsland.status).toBe(422)
  expect((await errorOf(crossIsland)).error).toBe('out_of_region')
})

test('BRouter NoRoute → 422 no_route dengan pesan ramah', async () => {
  const post = await setup(async () => { throw new NoRouteError('from-position not mapped') })
  const res = await post('/api/route', { from: A, to: B, bike: 'mtb' })
  expect(res.status).toBe(422)
  expect(await errorOf(res)).toEqual({ error: 'no_route', message: 'Nggak nemu rute di titik ini. Coba geser titiknya ke jalan terdekat.' })
})

test('BRouter down → 503 routing_unavailable', async () => {
  const post = await setup(async () => { throw new RoutingUnavailableError('down') })
  const res = await post('/api/route', { from: A, to: B, bike: 'mtb' })
  expect(res.status).toBe(503)
  expect((await errorOf(res)).error).toBe('routing_unavailable')
})

test('pulang: pilih alternatif yang paling sedikit sama dengan rute berangkat', async () => {
  const post = await setup(fakeRoute((_pts, _p, idx) => {
    if (idx === 3) throw new NoRouteError('alt')
    return idx === 1 ? [B, Y, A] : [B, X, A]
  }))
  const res = await post('/api/route/return', { from: B, to: A, bike: 'mtb', profile: 'mtb-trail', outbound: [A, X, B] })
  expect(res.status).toBe(200)
  const { option } = (await res.json()) as ReturnResponse
  expect(option.id).toBe('mtb-trail-1')
  expect(option.preference).toBe('trail_or_main')
})

test('pulang: semua alternatif mirip → pakai via-point offset', async () => {
  const post = await setup(fakeRoute((pts) => (pts.length === 3 ? pts : [B, X, A])))
  const res = await post('/api/route/return', { from: B, to: A, bike: 'mtb', profile: 'mtb-short', outbound: [A, X, B] })
  const { option } = (await res.json()) as ReturnResponse
  expect(option.coords[1]).toEqual(offsetMidpoint(B, A, 0.25, 'left'))
})

test('input koordinat rusak → 400 invalid_input', async () => {
  const post = await setup()
  for (const body of [
    { from: 'abc', to: B, bike: 'mtb' },
    { from: A, to: [200, 0], bike: 'mtb' },
    { from: A, to: B, bike: 'bmx' },
  ]) {
    const res = await post('/api/route', body)
    expect(res.status).toBe(400)
    expect((await errorOf(res)).error).toBe('invalid_input')
  }
  for (const body of [
    { from: B, to: A, bike: 'mtb', profile: 'road-main', outbound: [A, B] },
    { from: B, to: A, bike: 'mtb', profile: 'mtb-short', outbound: [A] },
  ]) {
    expect((await post('/api/route/return', body)).status).toBe(400)
  }
})

test('randomize tujuan memakai via-point offset dan id unik', async () => {
  let viaCalls = 0
  const post = await setup(fakeRoute((pts) => {
    if (pts.length === 3) viaCalls++
    return pts
  }))
  const res = await post('/api/route', { from: A, to: B, bike: 'mtb', randomize: true })
  expect(res.status).toBe(200)
  expect(viaCalls).toBe(3)
  const { options } = (await res.json()) as RouteResponse
  expect(options.length).toBeGreaterThan(0)
  for (const o of options) expect(o.id).toContain('-rand-')
  const bad = await post('/api/route', { from: A, to: B, bike: 'mtb', randomize: 'yes' })
  expect(bad.status).toBe(400)
  expect((await errorOf(bad)).error).toBe('invalid_input')
})
