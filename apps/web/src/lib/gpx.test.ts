import { expect, test } from 'bun:test'
import { gpxFilename, toGpx } from './gpx'

test('GPX 1.1 berisi trkpt lat/lon urutan benar', () => {
  const x = toGpx('Loop', [[114.27, -8.4], [114.28, -8.41]])
  expect(x).toContain('<gpx version="1.1" creator="Ider"')
  expect(x).toContain('<trkpt lat="-8.400000" lon="114.270000">')
  expect((x.match(/<trkpt /g) ?? []).length).toBe(2)
})

test('nama di-escape', () => {
  expect(toGpx('<a&b>', [[0, 0], [1, 1]])).toContain('<name>&lt;a&amp;b&gt;</name>')
})

test('nama file ider-<slug>-<YYYYMMDD>.gpx', () => {
  expect(gpxFilename('Ke Pantai Boom!', new Date(2026, 11, 19))).toBe('ider-ke-pantai-boom-20261219.gpx')
})

test.skipIf(typeof DOMParser === 'undefined')('hasil bisa diparse DOMParser tanpa parsererror', () => {
  const doc = new DOMParser().parseFromString(toGpx('x', [[0, 0], [1, 1]]), 'application/xml')
  expect(doc.getElementsByTagName('parsererror').length).toBe(0)
})
