import { SPEED_KMH, type Bike, type Preference, type ProfileKey, type RoadClass, type RouteOption, type RouteStats } from '@ider/shared'
import type { BrouterRoute, TrackPoint } from './brouter'
import { haversineM, overlapRatio } from './geo'

const UNPAVED = new Set(['unpaved', 'dirt', 'ground', 'gravel', 'compacted', 'grass', 'sand', 'mud', 'fine_gravel', 'earth', 'pebblestone', 'rock', 'woodchips'])
const OFFROAD = new Set(['track', 'path', 'bridleway', 'footway'])
const MAIN = /^(trunk|primary|secondary)(_link)?$/
const SMALL = new Set(['residential', 'unclassified', 'service', 'living_street'])

export function classifyWay(wayTags: string): RoadClass {
  const tags = new Map(wayTags.split(' ').map((kv) => kv.split('=') as [string, string]))
  const highway = tags.get('highway') ?? ''
  const surface = tags.get('surface')
  if (surface && UNPAVED.has(surface)) return 'unpaved'
  // Jalur offroad tanpa tag surface dianggap jalan tanah.
  if (OFFROAD.has(highway)) return surface ? 'other' : 'unpaved'
  if (MAIN.test(highway)) return 'main'
  if (SMALL.has(highway)) return 'small'
  return 'other'
}

export function computeStats(points: TrackPoint[], ascentM: number, bike: Bike, withOverlap: boolean): RouteStats {
  const byClass: Record<RoadClass, number> = { main: 0, small: 0, unpaved: 0, other: 0 }
  let total = 0
  for (let i = 1; i < points.length; i++) {
    const len = haversineM(points[i - 1]!.p, points[i]!.p)
    byClass[points[i]!.c] += len
    total += len
  }
  const pct = (m: number) => (total ? Math.round((m / total) * 100) : 0)
  const distanceM = Math.round(total)
  const stats: RouteStats = {
    distanceM,
    ascentM: Math.round(ascentM),
    durationMin: Math.round((distanceM / 1000 / SPEED_KMH[bike]) * 60),
    mainRoadPct: pct(byClass.main),
    smallRoadPct: pct(byClass.small),
    unpavedPct: pct(byClass.unpaved)
  }
  if (withOverlap) stats.overlapPct = Math.round(overlapRatio(points.map((x) => x.p)) * 100)
  return stats
}

export function toOption(
  route: BrouterRoute,
  meta: { id: string; preference: Preference; profile: ProfileKey; bike: Bike; withOverlap?: boolean; outOfTolerance?: boolean }
): RouteOption {
  const option: RouteOption = {
    id: meta.id,
    preference: meta.preference,
    profile: meta.profile,
    coords: route.points.map((x) => x.p),
    classes: route.points.slice(1).map((x) => x.c),
    stats: computeStats(route.points, route.ascentM, meta.bike, meta.withOverlap ?? false)
  }
  if (meta.outOfTolerance) option.outOfTolerance = true
  return option
}
