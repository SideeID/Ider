import { afterEach, beforeEach, expect, test } from 'bun:test'
import type { RouteOption, SavedRoute, SaveRouteRequest } from '@ider/shared'
import { addUser, loginCookie, startTestServer } from './helpers'

const option: RouteOption = {
  id: 'loop-90', preference: 'trail_or_main', profile: 'mtb-trail',
  coords: [[114.27, -8.4], [114.28, -8.39], [114.27, -8.4]],
  classes: ['small', 'unpaved'],
  stats: { distanceM: 2900, ascentM: 12, durationMin: 12, mainRoadPct: 0, smallRoadPct: 50, unpavedPct: 50, overlapPct: 0 },
}
const req: SaveRouteRequest = { name: '  Loop sore  ', kind: 'loop', bike: 'mtb', option }

let s: ReturnType<typeof startTestServer>
let budi: string
let ani: string
beforeEach(async () => {
  s = startTestServer()
  addUser(s, 'budi')
  addUser(s, 'ani')
  budi = await loginCookie(s, 'budi')
  ani = await loginCookie(s, 'ani')
})
afterEach(() => s.stop())

const save = (body: unknown, cookie = budi) => s.call('/api/saved', { method: 'POST', cookie, body: JSON.stringify(body) })
const list = async (cookie = budi) => (await (await s.call('/api/saved', { cookie })).json()) as SavedRoute[]

test('simpan lalu daftar mengembalikan option utuh (coords & classes)', async () => {
  const res = await save(req)
  expect(res.status).toBe(201)
  const saved = (await res.json()) as SavedRoute
  expect(saved).toMatchObject({ name: 'Loop sore', kind: 'loop', bike: 'mtb', option })
  expect(typeof saved.createdAt).toBe('string')
  await save({ ...req, name: 'Kedua' })
  const all = await list()
  expect(all.map((r) => r.name)).toEqual(['Kedua', 'Loop sore'])
  expect(all[1]!.option).toEqual(option)
})

test('user lain tidak melihat & tidak bisa menghapus rute milik orang lain (404)', async () => {
  const { id } = (await (await save(req)).json()) as SavedRoute
  expect(await list(ani)).toEqual([])
  const res = await s.call(`/api/saved/${id}`, { method: 'DELETE', cookie: ani })
  expect(res.status).toBe(404)
  expect((await list()).length).toBe(1)
})

test('nama kosong / > 60 karakter → 400', async () => {
  for (const name of ['   ', 'x'.repeat(61), 42]) {
    const res = await save({ ...req, name })
    expect(res.status).toBe(400)
    expect(((await res.json()) as { error: string }).error).toBe('invalid_input')
  }
})

test('option rusak (classes tidak sepanjang coords-1) → 400', async () => {
  const bad = [
    { ...option, classes: ['small'] },
    { ...option, classes: ['small', 'jalan_tol'] },
    { ...option, coords: [[114.27, -8.4]], classes: [] },
    { ...option, profile: 'bmx' },
    { ...option, stats: { ...option.stats, distanceM: 'jauh' } },
    null,
  ]
  for (const o of bad) expect((await save({ ...req, option: o })).status).toBe(400)
  expect((await save({ ...req, kind: 'kemana' })).status).toBe(400)
})

test('hapus → 204, daftar kosong', async () => {
  const { id } = (await (await save(req)).json()) as SavedRoute
  const res = await s.call(`/api/saved/${id}`, { method: 'DELETE', cookie: budi })
  expect(res.status).toBe(204)
  expect(await list()).toEqual([])
})
