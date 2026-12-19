import type { LngLat, ProfileKey } from '@ider/shared'
import { createBrouterRoute } from '../src/brouter'
import { computeStats } from '../src/stats'

const route = createBrouterRoute(process.env.BROUTER_URL ?? 'http://localhost:17777')
const PAIRS: [LngLat, LngLat][] = [
  [[114.27, -8.4], [114.29, -8.38]],
  [[114.27, -8.4], [114.24, -8.43]]
]
const PROFILES: ProfileKey[] = ['mtb-short', 'mtb-trail', 'mtb-easy', 'road-short', 'road-main', 'road-easy']

for (const pair of PAIRS) {
  console.log(`\n${pair[0]} → ${pair[1]}`)
  for (const profile of PROFILES) {
    const r = await route(pair, profile)
    const s = computeStats(r.points, r.ascentM, profile.startsWith('road') ? 'road' : 'mtb', false)
    console.log(profile.padEnd(11), `${s.distanceM}m`, `main ${s.mainRoadPct}%`, `small ${s.smallRoadPct}%`, `unpaved ${s.unpavedPct}%`)
  }
}
