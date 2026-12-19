export interface WorkerEnv {
  API_ORIGIN: string
  PROXY_SECRET: string
  ASSETS: { fetch(req: Request): Promise<Response> }
}

const OFFLINE_BODY = JSON.stringify({
  error: 'routing_unavailable',
  message: 'Server Ider lagi nggak bisa dihubungi. Coba lagi sebentar ya.',
})

type FetchFn = (input: string, init?: RequestInit) => Promise<Response>

export async function proxyApi(
  req: Request,
  env: Pick<WorkerEnv, 'API_ORIGIN' | 'PROXY_SECRET'>,
  fetchFn: FetchFn = fetch,
): Promise<Response> {
  const src = new URL(req.url)
  const target = new URL(src.pathname + src.search, env.API_ORIGIN)
  const headers = new Headers(req.headers)
  headers.delete('host')
  headers.set('X-Proxy-Secret', env.PROXY_SECRET)
  const clientIp = req.headers.get('CF-Connecting-IP')
  if (clientIp) headers.set('X-Client-IP', clientIp)
  else headers.delete('X-Client-IP')

  try {
    return await fetchFn(target.toString(), {
      method: req.method,
      headers,
      body: req.method === 'GET' || req.method === 'HEAD' ? undefined : req.body,
    })
  } catch {
    return new Response(OFFLINE_BODY, {
      status: 502,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    })
  }
}

export default {
  fetch(req: Request, env: WorkerEnv): Promise<Response> {
    if (new URL(req.url).pathname.startsWith('/api/')) return proxyApi(req, env)
    return env.ASSETS.fetch(req)
  },
}
