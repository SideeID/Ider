import { expect, test } from 'bun:test'
import { DEFAULT_CENTER, isInJatim, PROFILES, normalizeUsername, USERNAME_RE } from './constants'

test('Srono ada di dalam bbox Jawa Timur', () => {
  expect(isInJatim(DEFAULT_CENTER)).toBe(true)
})
test('Bali, Jakarta, laut selatan di luar bbox', () => {
  expect(isInJatim([115.2, -8.65])).toBe(false)
  expect(isInJatim([106.8, -6.2])).toBe(false)
  expect(isInJatim([113.0, -9.5])).toBe(false)
})
test('profil per sepeda & preferensi', () => {
  expect(PROFILES.mtb.trail_or_main).toBe('mtb-trail')
  expect(PROFILES.road.trail_or_main).toBe('road-main')
  expect(PROFILES.road.easy).toBe('road-easy')
})
test('username dinormalisasi lowercase + trim lalu divalidasi', () => {
  expect(normalizeUsername('  Budi.S ')).toBe('budi.s')
  expect(USERNAME_RE.test('ab')).toBe(false)
  expect(USERNAME_RE.test('budi_2')).toBe(true)
  expect(USERNAME_RE.test('budi!')).toBe(false)
})
