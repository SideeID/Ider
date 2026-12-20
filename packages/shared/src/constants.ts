import type { Bike, LngLat, Preference, ProfileKey } from './types'

export const DEFAULT_CENTER: LngLat = [114.27, -8.4]
export const JATIM_BBOX = { minLon: 110.8, minLat: -8.9, maxLon: 114.7, maxLat: -6.7 } as const
export interface RegionBbox {
  minLon: number;
  minLat: number;
  maxLon: number;
  maxLat: number;
}

export const SULAWESI_PROVINCES = [
  {
    name: 'Sulawesi Utara',
    bbox: { minLon: 123.0, minLat: -0.6, maxLon: 127.8, maxLat: 5.8 },
  },
  {
    name: 'Gorontalo',
    bbox: { minLon: 121.1, minLat: -0.1, maxLon: 123.6, maxLat: 1.4 },
  },
  {
    name: 'Sulawesi Tengah',
    bbox: { minLon: 118.8, minLat: -3.7, maxLon: 125.0, maxLat: 1.6 },
  },
  {
    name: 'Sulawesi Barat',
    bbox: { minLon: 116.9, minLat: -4.0, maxLon: 119.9, maxLat: -0.2 },
  },
  {
    name: 'Sulawesi Selatan',
    bbox: { minLon: 116.3, minLat: -8.0, maxLon: 122.3, maxLat: -1.8 },
  },
  {
    name: 'Sulawesi Tenggara',
    bbox: { minLon: 120.6, minLat: -7.0, maxLon: 125.6, maxLat: -2.7 },
  },
] as const satisfies readonly { name: string; bbox: RegionBbox }[]

const sulawesiBboxes = SULAWESI_PROVINCES.map(({ bbox }) => bbox)

export const SULAWESI_SEARCH_BBOX: RegionBbox = {
  minLon: Math.min(...sulawesiBboxes.map((b) => b.minLon)),
  minLat: Math.min(...sulawesiBboxes.map((b) => b.minLat)),
  maxLon: Math.max(...sulawesiBboxes.map((b) => b.maxLon)),
  maxLat: Math.max(...sulawesiBboxes.map((b) => b.maxLat)),
}

export type RegionId = 'jatim' | 'sulawesi'
export const SUPPORTED_REGION_BBOXES: readonly RegionBbox[] = [
  JATIM_BBOX,
  ...sulawesiBboxes,
]
export const PLACE_SEARCH_BBOXES: readonly RegionBbox[] = [
  JATIM_BBOX,
  SULAWESI_SEARCH_BBOX,
]

export const LOOP_KM = { min: 1, max: 100 } as const
export const DISTANCE_TOLERANCE = 0.1
export const USERNAME_RE = /^[a-z0-9_.]{3,32}$/
export const PASSWORD_MIN = 8
export const GEMINI_DAILY_LIMIT = 50
export const INTENT_MAX_CHARS = 500
export const SAVED_NAME_MAX = 60
export const SPEED_KMH = { mtb: 14, road: 22 } as const satisfies Record<Bike, number>

export const PROFILES = {
  mtb: { short: 'mtb-short', trail_or_main: 'mtb-trail', easy: 'mtb-easy' },
  road: { short: 'road-short', trail_or_main: 'road-main', easy: 'road-easy' }
} as const satisfies Record<Bike, Record<Preference, ProfileKey>>

export function isInJatim([lon, lat]: LngLat): boolean {
  const b = JATIM_BBOX
  return lon >= b.minLon && lon <= b.maxLon && lat >= b.minLat && lat <= b.maxLat
}

export function regionOf(point: LngLat): RegionId | undefined {
  if (isInJatim(point)) return 'jatim'
  if (
    sulawesiBboxes.some(
      (b) =>
        point[0] >= b.minLon &&
        point[0] <= b.maxLon &&
        point[1] >= b.minLat &&
        point[1] <= b.maxLat,
    )
  ) return 'sulawesi'
  return undefined
}

export function isInSupportedRegion(point: LngLat): boolean {
  return regionOf(point) !== undefined
}

export function normalizeUsername(s: string): string {
  return s.trim().toLowerCase()
}
