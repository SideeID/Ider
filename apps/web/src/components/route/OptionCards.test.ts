import { expect, test } from 'bun:test'
import type { RouteOption } from '@ider/shared'
import { optionBadge, optionLabel } from './OptionCards'

const opt = (id: string, preference: RouteOption['preference'] = 'short', profile: RouteOption['profile'] = 'mtb-short'): RouteOption => ({
  id,
  preference,
  profile,
  coords: [[0, 0], [1, 1]],
  classes: ['small'],
  stats: { distanceM: 1000, ascentM: 10, durationMin: 5, mainRoadPct: 0, smallRoadPct: 100, unpavedPct: 0 },
})

test('optionBadge lanjut melewati A–C sampai Z lalu angka', () => {
  expect(optionBadge(0)).toBe('A')
  expect(optionBadge(3)).toBe('D')
  expect(optionBadge(25)).toBe('Z')
  expect(optionBadge(26)).toBe('27')
})

test('optionLabel memberi label Opsi D untuk loop dan Acak D untuk rute tujuan acak', () => {
  expect(optionLabel(opt('loop-48-xyz'), 3)).toBe('Opsi D')
  expect(optionLabel(opt('mtb-short-rand-abc-0'), 3)).toBe('Acak D')
  expect(optionLabel(opt('mtb-short-0'), 0)).toBe('Terpendek')
})
