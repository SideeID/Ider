import { expect, test } from 'bun:test'
import type { LngLat } from '@ider/shared'
import { classifyWay, computeStats } from '../src/stats'

test('klasifikasi jalan', () => {
  expect(classifyWay('highway=primary surface=asphalt')).toBe('main')
  expect(classifyWay('highway=secondary_link')).toBe('main')
  expect(classifyWay('highway=residential')).toBe('small')
  expect(classifyWay('highway=unclassified surface=asphalt')).toBe('small')
  expect(classifyWay('highway=track tracktype=grade3')).toBe('unpaved')
  expect(classifyWay('highway=path')).toBe('unpaved')
  expect(classifyWay('highway=residential surface=dirt')).toBe('unpaved')
  expect(classifyWay('highway=track surface=concrete')).toBe('other')
  expect(classifyWay('highway=tertiary')).toBe('other')
})

test('statistik: persen per kelas dari panjang, durasi dari SPEED_KMH', () => {
  const pts = [
    { p: [114.27, -8.4] as LngLat, c: 'main' as const },
    { p: [114.28, -8.4] as LngLat, c: 'main' as const },
    { p: [114.29, -8.4] as LngLat, c: 'unpaved' as const }
  ]
  const s = computeStats(pts, 12, 'mtb', false)
  expect(s.mainRoadPct).toBe(50)
  expect(s.unpavedPct).toBe(50)
  expect(s.smallRoadPct).toBe(0)
  expect(s.ascentM).toBe(12)
  expect(s.durationMin).toBe(Math.round((s.distanceM / 1000 / 14) * 60))
  expect(s.overlapPct).toBeUndefined()
})

test('statistik loop menyertakan overlapPct', () => {
  const p = (x: number): LngLat => [114.27 + x, -8.4]
  const pts = [p(0), p(0.01), p(0)].map((q) => ({ p: q, c: 'small' as const }))
  expect(computeStats(pts, 0, 'road', true).overlapPct).toBe(100)
})
