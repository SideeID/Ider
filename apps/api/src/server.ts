import type { Database } from 'bun:sqlite'
import { adminRoutes } from './admin'
import { authRoutes } from './auth'
import { timingSafeEqual } from 'node:crypto'
import { DEFAULT_CENTER } from '@ider/shared'
import { NoRouteError, RoutingUnavailableError, type RouteFn } from './brouter'
import type { AppEnv } from './env'
import { intentRoutes, type IntentFn } from './gemini'
import { destination } from './geo'
import { routeRoutes } from './route'
import { savedRoutes } from './saved'
import { fail, json, MAX_BODY_BYTES } from './http'
import { loopRoutes } from './loop'

export interface AppDeps {
  db: Database
  env: AppEnv
  route: RouteFn
  intent: IntentFn
  now?: () => number
}

export interface Ctx { deps: AppDeps; ip: string; now: number }
export type Handler = (req: Bun.BunRequest, ctx: Ctx) => Response | Promise<Response>
type Method = 'GET' | 'POST' | 'PUT' | 'DELETE'
export type RouteTable = Record<string, Partial<Record<Method, Handler>>>

const HEALTH_TIMEOUT_MS = 3000
const HEALTH_CACHE_MS = 10_000

function createHealth(now: () => number): Handler {
  let probe = Promise.resolve(false)
  let staleAt = 0
  return async (_req, { deps }) => {
    if (now() >= staleAt) {
      // Infinity selama cek berjalan, supaya tidak ada cek kedua.
      staleAt = Infinity
      probe = deps.route([DEFAULT_CENTER, destination(DEFAULT_CENTER, 90, 300)], 'mtb-short')
        .then(() => true, () => false)
        .finally(() => { staleAt = now() + HEALTH_CACHE_MS })
    }
    const brouter = await Promise.race([probe, Bun.sleep(HEALTH_TIMEOUT_MS).then(() => false)])
    return json({ ok: true, brouter })
  }
}

function sameSecret(a: string | null, b: string): boolean {
  if (a === null || a.length !== b.length) return false
  return timingSafeEqual(Buffer.from(a), Buffer.from(b))
}

function guard(deps: AppDeps, handler: Handler, isHealth = false) {
  return async (req: Bun.BunRequest): Promise<Response> => {
    if (!isHealth && !sameSecret(req.headers.get('x-proxy-secret'), deps.env.proxySecret)) {
      return fail('forbidden', 403, 'Akses ditolak.')
    }
    if (req.method !== 'GET' && req.headers.get('origin') !== deps.env.appOrigin) {
      return fail('forbidden', 403, 'Akses ditolak.')
    }
    try {
      return await handler(req, { deps, ip: req.headers.get('x-client-ip') ?? 'unknown', now: deps.now?.() ?? Date.now() })
    } catch (err) {
      if (err instanceof NoRouteError) return fail('no_route', 422, 'Nggak nemu rute di titik ini. Coba geser titiknya ke jalan terdekat.')
      if (err instanceof RoutingUnavailableError) return fail('routing_unavailable', 503, 'Mesin rute lagi nggak bisa dihubungi. Coba lagi sebentar ya.')
      console.error(err)
      return fail('internal', 500, 'Ada yang error di server. Coba lagi ya.')
    }
  }
}

export function createServer(deps: AppDeps, port = 0) {
  const now = deps.now ?? Date.now
  const table: RouteTable = {
    '/api/health': { GET: createHealth(now) },
    ...authRoutes(now),
    ...adminRoutes,
    ...routeRoutes,
    ...loopRoutes,
    ...savedRoutes,
    ...intentRoutes,
  }
  const routes: Record<string, Partial<Record<Method, ReturnType<typeof guard>>>> = {}
  for (const [path, methods] of Object.entries(table)) {
    routes[path] = Object.fromEntries(
      Object.entries(methods).map(([m, h]) => [m, guard(deps, h, path === '/api/health')]),
    )
  }
  const notFound = guard(deps, () => fail('not_found', 404, 'Nggak ketemu.'))
  return Bun.serve({
    port,
    maxRequestBodySize: MAX_BODY_BYTES,
    routes,
    fetch: (req) => notFound(req as Bun.BunRequest),
  })
}
