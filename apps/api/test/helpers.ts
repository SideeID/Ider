import { openDb } from '../src/db'
import { createServer, type AppDeps } from '../src/server'

export function startTestServer(overrides: Partial<AppDeps> = {}) {
  const db = openDb(':memory:')
  const server = createServer({
    db,
    env: { port: 0, dbPath: ':memory:', brouterUrl: '', proxySecret: 'test-secret', appOrigin: 'http://app.test' },
    route: async () => { throw new Error('route not stubbed') },
    intent: async () => { throw new Error('intent not stubbed') },
    ...overrides,
  })
  const url = server.url.origin
  return {
    url,
    db,
    call(path: string, init: RequestInit & { cookie?: string } = {}) {
      const { cookie, headers, ...rest } = init
      const h = new Headers({ 'X-Proxy-Secret': 'test-secret', Origin: 'http://app.test', 'Content-Type': 'application/json' })
      if (cookie) h.set('Cookie', cookie)
      new Headers(headers).forEach((v, k) => h.set(k, v))
      return fetch(url + path, { ...rest, headers: h })
    },
    stop() {
      server.stop(true)
      db.close()
    },
  }
}

type TestServer = ReturnType<typeof startTestServer>

export function addUser(s: TestServer, username: string, role: 'admin' | 'user' = 'user', password = 'default-pass', mustChange = 0): number {
  return Number(s.db.run(
    'INSERT INTO users (username, password_hash, role, must_change_password) VALUES (?, ?, ?, ?)',
    [username, Bun.password.hashSync(password), role, mustChange],
  ).lastInsertRowid)
}

export async function loginCookie(s: TestServer, username: string, password = 'default-pass'): Promise<string> {
  const res = await s.call('/api/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) })
  if (res.status !== 200) throw new Error(`login ${username} gagal: ${res.status}`)
  return (res.headers.get('set-cookie') ?? '').split(';')[0]!
}
