import type { LngLat, ProfileKey } from '@ider/shared'
import { createBrouterRoute } from '../src/brouter'
import { generateLoop } from '../src/loop'
import { computeStats } from '../src/stats'

const route = createBrouterRoute(process.env.BROUTER_URL ?? 'http://localhost:17777')
const PAIRS: [LngLat, LngLat][] = [
  [[114.27, -8.4], [114.29, -8.38]],
  [[114.27, -8.4], [114.24, -8.43]]
]
const PROFILES: ProfileKey[] = ['mtb-short', 'mtb-trail', 'mtb-easy', 'road-short', 'road-main', 'road-easy']

if (process.argv[2] === 'loop') {
  for (const distanceKm of [10, 25]) {
    const t0 = performance.now()
    const { options, partial } = await generateLoop({ start: [114.27, -8.4], distanceKm, bike: 'mtb' }, route)
    console.log(`\nloop ${distanceKm} km: ${options.length} opsi, partial ${partial}, ${((performance.now() - t0) / 1000).toFixed(1)} s`)
    for (const o of options) console.log(' ', o.id.padEnd(9), `${o.stats.distanceM}m`, `overlap ${o.stats.overlapPct}%`, `main ${o.stats.mainRoadPct}%`, `unpaved ${o.stats.unpavedPct}%`, o.outOfTolerance ? 'DI LUAR TOLERANSI' : '')
  }
  process.exit(0)
}

for (const pair of PAIRS) {
  console.log(`\n${pair[0]} → ${pair[1]}`)
  for (const profile of PROFILES) {
    const r = await route(pair, profile)
    const s = computeStats(r.points, r.ascentM, profile.startsWith('road') ? 'road' : 'mtb', false)
    console.log(profile.padEnd(11), `${s.distanceM}m`, `main ${s.mainRoadPct}%`, `small ${s.smallRoadPct}%`, `unpaved ${s.unpavedPct}%`)
  }
}
