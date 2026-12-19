import { PROFILES, SAVED_NAME_MAX, type RoadClass, type RouteOption, type SavedRoute, type SaveRouteRequest } from '@ider/shared'
import { requireUser } from './auth'
import { fail, isBike, json, readJson, validateLngLat } from './http'
import { PREFERENCES } from './route'
import type { Handler, RouteTable } from './server'

const MAX_COORDS = 20_000
const ROAD_CLASSES: RoadClass[] = ['main', 'small', 'unpaved', 'other']
const PROFILE_KEYS = new Set<string>(Object.values(PROFILES).flatMap((p) => Object.values(p)))
const STAT_KEYS = ['distanceM', 'ascentM', 'durationMin', 'mainRoadPct', 'smallRoadPct', 'unpavedPct'] as const

export function validateOption(v: unknown): v is RouteOption {
  const o = v as RouteOption | null
  if (!o || typeof o !== 'object' || typeof o.id !== 'string') return false
  if (!PREFERENCES.includes(o.preference) || !PROFILE_KEYS.has(o.profile)) return false
  if (!Array.isArray(o.coords) || o.coords.length < 2 || o.coords.length > MAX_COORDS || !o.coords.every(validateLngLat)) return false
  if (!Array.isArray(o.classes) || o.classes.length !== o.coords.length - 1 || !o.classes.every((c) => ROAD_CLASSES.includes(c))) return false
  if (!o.stats || typeof o.stats !== 'object') return false
  if (!STAT_KEYS.every((k) => Number.isFinite(o.stats[k]))) return false
  return o.stats.overlapPct === undefined || Number.isFinite(o.stats.overlapPct)
}

// Salin hanya field yang dikenal supaya isi tambahan dari klien tidak ikut tersimpan.
function cleanOption(o: RouteOption): RouteOption {
  const { distanceM, ascentM, durationMin, mainRoadPct, smallRoadPct, unpavedPct, overlapPct } = o.stats
  const out: RouteOption = {
    id: o.id.slice(0, 64), preference: o.preference, profile: o.profile, coords: o.coords, classes: o.classes,
    stats: { distanceM, ascentM, durationMin, mainRoadPct, smallRoadPct, unpavedPct, ...(overlapPct !== undefined && { overlapPct }) },
  }
  if (o.outOfTolerance === true) out.outOfTolerance = true
  return out
}

interface SavedRow { id: number; name: string; kind: SavedRoute['kind']; bike: SavedRoute['bike']; route_json: string; created_at: string }

const toSaved = (r: SavedRow): SavedRoute =>
  ({ id: r.id, name: r.name, kind: r.kind, bike: r.bike, option: JSON.parse(r.route_json), createdAt: r.created_at })

const list: Handler = (req, ctx) => {
  const user = requireUser(req, ctx)
  if (user instanceof Response) return user
  const rows = ctx.deps.db.query<SavedRow, [number]>(
    'SELECT * FROM saved_routes WHERE user_id = ? ORDER BY created_at DESC, id DESC',
  ).all(user.id)
  return json(rows.map(toSaved))
}

// ponytail: tanpa batas jumlah rute per user; akun cuma lewat undangan. Tambah kuota kalau disk mulai penuh.
const save: Handler = async (req, ctx) => {
  const user = requireUser(req, ctx)
  if (user instanceof Response) return user
  const body = await readJson<SaveRouteRequest>(req)
  const name = typeof body?.name === 'string' ? body.name.trim() : ''
  if (!name || name.length > SAVED_NAME_MAX) return fail('invalid_input', 400, `Nama rute 1–${SAVED_NAME_MAX} karakter.`)
  if (!body || (body.kind !== 'loop' && body.kind !== 'to_destination') || !isBike(body.bike) || !validateOption(body.option)) {
    return fail('invalid_input', 400, 'Data rute nggak valid.')
  }
  const row = ctx.deps.db.query<SavedRow, [number, string, string, string, string]>(
    'INSERT INTO saved_routes (user_id, name, kind, bike, route_json) VALUES (?, ?, ?, ?, ?) RETURNING *',
  ).get(user.id, name, body.kind, body.bike, JSON.stringify(cleanOption(body.option)))!
  return json(toSaved(row), 201)
}

const remove: Handler = (req, ctx) => {
  const user = requireUser(req, ctx)
  if (user instanceof Response) return user
  const { changes } = ctx.deps.db.run('DELETE FROM saved_routes WHERE id = ? AND user_id = ?', [Number(req.params.id), user.id])
  return changes ? new Response(null, { status: 204 }) : fail('not_found', 404, 'Rute nggak ketemu.')
}

export const savedRoutes: RouteTable = {
  '/api/saved': { GET: list, POST: save },
  '/api/saved/:id': { DELETE: remove },
}
