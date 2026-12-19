import { expect, test } from 'bun:test'
import type { LngLat } from '@ider/shared'
import * as g from '../src/geo'

const A: LngLat = [114.27, -8.4]
const B: LngLat = [114.28, -8.4]
const C: LngLat = [114.28, -8.41]

test('haversine ±1.1 km per 0.01° bujur di lintang -8.4', () => {
  expect(g.haversineM(A, B)).toBeGreaterThan(1090)
  expect(g.haversineM(A, B)).toBeLessThan(1110)
})
test('destination lalu haversine kembali ke jarak semula', () => {
  const p = g.destination(A, 45, 2000)
  expect(Math.abs(g.haversineM(A, p) - 2000)).toBeLessThan(1)
  expect(Math.abs(g.bearingDeg(A, p) - 45)).toBeLessThan(0.5)
})
test('loopWaypoints: 3 titik di lingkaran radius r yang melewati start', () => {
  const r = 1500
  const center = g.destination(A, 90, r)
  const wps = g.loopWaypoints(A, 90, r)
  expect(wps).toHaveLength(3)
  for (const w of wps) expect(Math.abs(g.haversineM(center, w) - r)).toBeLessThan(2)
  expect(Math.abs(g.haversineM(A, wps[1]!) - 2 * r)).toBeLessThan(3)
})
test('overlapRatio: rute bolak-balik = 1, segitiga = 0', () => {
  expect(g.overlapRatio([A, B, A])).toBeCloseTo(1, 5)
  expect(g.overlapRatio([A, B, C, A])).toBe(0)
})
test('segmentKey tidak peduli arah', () => {
  expect(g.segmentKey(A, B)).toBe(g.segmentKey(B, A))
})
test('sharedRatio: rute dibalik = 1, rute lain = 0', () => {
  expect(g.sharedRatio([A, B, C], [C, B, A])).toBeCloseTo(1, 5)
  expect(g.sharedRatio([A, B], [B, C])).toBe(0)
})
test('trimSpurs membuang jalan buntu bolak-balik', () => {
  const D: LngLat = [114.29, -8.4]
  const pts = [A, B, C, B, D].map((p) => ({ p }))
  expect(g.trimSpurs(pts).map((x) => x.p)).toEqual([A, B, D])
})
test('trimSpurs tidak mengubah rute tanpa taji', () => {
  const pts = [A, B, C, A].map((p) => ({ p }))
  expect(g.trimSpurs(pts)).toEqual(pts)
})
test('offsetMidpoint kiri & kanan simetris terhadap garis', () => {
  const l = g.offsetMidpoint(A, B, 0.25, 'left')
  const r = g.offsetMidpoint(A, B, 0.25, 'right')
  expect(Math.abs(g.haversineM(A, l) - g.haversineM(A, r))).toBeLessThan(1)
  expect(l[1]).toBeGreaterThan(r[1])
})
