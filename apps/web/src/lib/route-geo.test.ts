import { expect, test } from 'bun:test'
import type { RouteOption } from '@ider/shared'
import { reverseOption, routeToFeatures } from './route-geo'

test('ruas berurutan dengan kelas sama digabung', () => {
  const opt = { coords: [[0, 0], [1, 0], [2, 0], [3, 0]], classes: ['small', 'small', 'unpaved'] } as RouteOption
  const fc = routeToFeatures(opt)
  expect(fc.features).toHaveLength(2)
  expect(fc.features[0]!.geometry.coordinates).toEqual([[0, 0], [1, 0], [2, 0]])
  expect(fc.features[1]!.properties.roadClass).toBe('unpaved')
  expect(fc.features[1]!.geometry.coordinates).toEqual([[2, 0], [3, 0]])
})

test('rute tanpa ruas → koleksi kosong', () => {
  expect(routeToFeatures({ coords: [[0, 0]], classes: [] } as unknown as RouteOption).features).toEqual([])
})

test('reverseOption membalik coords dan classes', () => {
  const opt = { id: 'x', coords: [[0, 0], [1, 0], [2, 0]], classes: ['main', 'unpaved'] } as RouteOption
  const r = reverseOption(opt)
  expect(r.coords).toEqual([[2, 0], [1, 0], [0, 0]])
  expect(r.classes).toEqual(['unpaved', 'main'])
  expect(opt.coords[0]).toEqual([0, 0])
})
