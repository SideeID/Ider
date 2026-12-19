import { expect, test } from 'bun:test'
import { createLimiter, parseBrouter } from '../src/brouter'
import ab from './fixtures/brouter-ab.json'

test('parseBrouter membaca fixture asli', () => {
  const r = parseBrouter(ab)
  expect(r.points.length).toBe(142)
  expect(r.lengthM).toBe(6021)
  expect(r.ascentM).toBe(9)
  for (const pt of r.points) expect(['main', 'small', 'unpaved', 'other']).toContain(pt.c)
  expect(r.points[0]!.p[0]).toBeCloseTo(114.27, 2)
  expect(r.points.some((pt) => pt.c === 'small')).toBe(true)
})

test('parseBrouter menolak JSON yang bukan rute', () => {
  expect(() => parseBrouter({ foo: 1 })).toThrow()
})

test('limiter tidak pernah menjalankan lebih dari 2 bersamaan', async () => {
  const limit = createLimiter(2)
  let running = 0
  let peak = 0
  const job = () =>
    limit(async () => {
      running++
      peak = Math.max(peak, running)
      await Bun.sleep(10)
      running--
    })
  await Promise.all(Array.from({ length: 6 }, job))
  expect(peak).toBe(2)
})

test('titik batas way tetap milik way yang berakhir di sana', () => {
  const header = ['Longitude', 'Latitude', 'Elevation', 'Distance', 'WayTags']
  const r = parseBrouter({
    features: [{
      geometry: { coordinates: [[114, -8, 0], [114.001, -8, 0], [114.002, -8, 0], [114.003, -8, 0]] },
      properties: {
        'track-length': '330',
        messages: [header, ['114001000', '-8000000', '0', '110', 'highway=primary'], ['114003000', '-8000000', '0', '220', 'highway=track']]
      }
    }]
  })
  expect(r.points.map((x) => x.c)).toEqual(['main', 'main', 'unpaved', 'unpaved'])
})
