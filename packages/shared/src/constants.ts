import type { Bike, LngLat, Preference, ProfileKey } from './types'

/** Titik awal peta: Kec. Srono, Banyuwangi. Dipakai saat GPS belum/tidak diizinkan. */
export const DEFAULT_CENTER: LngLat = [114.27, -8.4]

/** Cakupan MVP = Jawa Timur (data BRouter E110_S10). Sedikit menyentuh Jateng timur — diterima. */
export const JATIM_BBOX = { minLon: 110.8, minLat: -8.9, maxLon: 114.7, maxLat: -6.7 } as const

export const LOOP_KM = { min: 1, max: 100 } as const
export const DISTANCE_TOLERANCE = 0.1
export const USERNAME_RE = /^[a-z0-9_.]{3,32}$/
export const PASSWORD_MIN = 8
export const GEMINI_DAILY_LIMIT = 50
export const INTENT_MAX_CHARS = 500
export const SAVED_NAME_MAX = 60

/** Kecepatan rata-rata untuk estimasi waktu tempuh. */
export const SPEED_KMH = { mtb: 14, road: 22 } as const satisfies Record<Bike, number>

export const PROFILES = {
  mtb: { short: 'mtb-short', trail_or_main: 'mtb-trail', easy: 'mtb-easy' },
  road: { short: 'road-short', trail_or_main: 'road-main', easy: 'road-easy' }
} as const satisfies Record<Bike, Record<Preference, ProfileKey>>

export function isInJatim([lon, lat]: LngLat): boolean {
  const b = JATIM_BBOX
  return lon >= b.minLon && lon <= b.maxLon && lat >= b.minLat && lat <= b.maxLat
}

/** Username dibandingkan tanpa beda huruf besar/kecil, jadi disimpan lowercase. */
export function normalizeUsername(s: string): string {
  return s.trim().toLowerCase()
}
