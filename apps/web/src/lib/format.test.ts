import { expect, test } from 'bun:test'
import { formatDuration, formatKm } from './format'

test('formatKm memakai koma desimal Indonesia', () => {
  expect(formatKm(10592)).toBe('10,6 km')
  expect(formatKm(940)).toBe('0,9 km')
  expect(formatKm(25000)).toBe('25 km')
})

test('formatDuration jam & menit', () => {
  expect(formatDuration(45)).toBe('45 mnt')
  expect(formatDuration(65)).toBe('1 j 5 mnt')
  expect(formatDuration(120)).toBe('2 j')
})
