import { afterEach, expect, test } from 'bun:test'
import { startTestServer } from './helpers'
import { seedAdmin } from '../src/auth'
import type { AppEnv } from '../src/env'

const env: AppEnv = {
  port: 0, dbPath: ':memory:', brouterUrl: '', proxySecret: 'test-secret', appOrigin: 'http://app.test',
  adminUsername: 'Admin', adminPassword: 'admin-pass-1',
}
const DAY = 24 * 3600_000

let s: ReturnType<typeof startTestServer>
afterEach(() => s?.stop())

function start(now?: () => number) {
  s = startTestServer({ env, ...(now ? { now } : {}) })
  seedAdmin(s.db, env)
  return s
}

async function login(username: string, password: string, ip = '1.1.1.1') {
  return s.call('/api/auth/login', {
    method: 'POST', headers: { 'X-Client-IP': ip }, body: JSON.stringify({ username, password }),
  })
}

function cookieOf(res: Response): string {
  return (res.headers.get('set-cookie') ?? '').split(';')[0]!
}

async function errorOf(res: Response) {
  return ((await res.json()) as { error: string; message: string })
}

function addUser(username: string, mustChange: 0 | 1, disabled: 0 | 1 = 0) {
  s.db.run(
    'INSERT INTO users (username, password_hash, role, must_change_password, disabled) VALUES (?, ?, ?, ?, ?)',
    [username, Bun.password.hashSync('default-pass'), 'user', mustChange, disabled],
  )
}

test('seed admin hanya saat tabel kosong', () => {
  start()
  seedAdmin(s.db, env)
  const rows = s.db.query('SELECT username, role, must_change_password FROM users').all()
  expect(rows).toEqual([{ username: 'admin', role: 'admin', must_change_password: 0 }])
})

test('login benar → cookie HttpOnly Secure SameSite=Lax', async () => {
  start()
  const res = await login('admin', 'admin-pass-1')
  expect(res.status).toBe(200)
  const header = res.headers.get('set-cookie') ?? ''
  expect(header).toContain('ider_session=')
  expect(header).toContain('HttpOnly')
  expect(header).toContain('Secure')
  expect(header.toLowerCase()).toContain('samesite=lax')
  const me = await s.call('/api/me', { cookie: cookieOf(res) })
  expect(((await me.json()) as { username: string }).username).toBe('admin')
})

test('login username beda kapital tetap bisa', async () => {
  start()
  expect((await login('ADMIN', 'admin-pass-1')).status).toBe(200)
})

test('login salah → 401 pesan generik', async () => {
  start()
  for (const res of [await login('admin', 'salah-banget'), await login('nobody', 'salah-banget')]) {
    expect(res.status).toBe(401)
    expect((await errorOf(res)).message).toBe('Username atau password salah.')
  }
})

test('11x gagal dari IP sama → 429', async () => {
  start()
  for (let i = 0; i < 10; i++) expect((await login('admin', 'salah', '9.9.9.9')).status).toBe(401)
  const res = await login('admin', 'admin-pass-1', '9.9.9.9')
  expect(res.status).toBe(429)
  expect((await errorOf(res)).error).toBe('rate_limited')
  expect((await login('admin', 'admin-pass-1', '8.8.8.8')).status).toBe(200)
})

test('user must_change_password hanya boleh /me & /me/password', async () => {
  start()
  addUser('budi', 1)
  const cookie = cookieOf(await login('budi', 'default-pass'))
  const me = await s.call('/api/me', { cookie })
  expect(me.status).toBe(200)
  expect(((await me.json()) as { mustChangePassword: boolean }).mustChangePassword).toBe(true)
  const res = await s.call('/api/me', { method: 'PUT', cookie, body: JSON.stringify({ bikeDefault: 'road' }) })
  expect(res.status).toBe(403)
  expect((await errorOf(res)).error).toBe('must_change_password')
})

test('ganti password: lama salah → 400; sukses → must_change false & session lama mati', async () => {
  start()
  addUser('budi', 1)
  const old = cookieOf(await login('budi', 'default-pass'))
  const change = (body: object) => s.call('/api/me/password', { method: 'POST', cookie: old, body: JSON.stringify(body) })

  expect((await change({ oldPassword: 'keliru', newPassword: 'password-baru' })).status).toBe(400)
  expect((await change({ oldPassword: 'default-pass', newPassword: 'pendek' })).status).toBe(400)
  expect((await change({ oldPassword: 'default-pass', newPassword: 'default-pass' })).status).toBe(400)

  const ok = await change({ oldPassword: 'default-pass', newPassword: 'password-baru' })
  expect(ok.status).toBe(200)
  expect(((await ok.json()) as { mustChangePassword: boolean }).mustChangePassword).toBe(false)
  expect((await s.call('/api/me', { cookie: old })).status).toBe(401)
  expect((await s.call('/api/me', { cookie: cookieOf(ok) })).status).toBe(200)
  expect((await login('budi', 'password-baru')).status).toBe(200)
})

test('session kedaluwarsa → 401', async () => {
  let t = Date.now()
  start(() => t)
  const cookie = cookieOf(await login('admin', 'admin-pass-1'))
  t += 31 * DAY
  const res = await s.call('/api/me', { cookie })
  expect(res.status).toBe(401)
  expect((await errorOf(res)).error).toBe('unauthorized')
})

test('user disabled → 401 walau cookie valid', async () => {
  start()
  addUser('budi', 0)
  const cookie = cookieOf(await login('budi', 'default-pass'))
  s.db.run("UPDATE users SET disabled = 1 WHERE username = 'budi'")
  expect((await s.call('/api/me', { cookie })).status).toBe(401)
  expect((await login('budi', 'default-pass')).status).toBe(401)
})

test('logout mematikan session', async () => {
  start()
  const cookie = cookieOf(await login('admin', 'admin-pass-1'))
  const out = await s.call('/api/auth/logout', { method: 'POST', cookie })
  expect(out.status).toBe(200)
  expect(out.headers.get('set-cookie')).toContain('ider_session=')
  expect((await s.call('/api/me', { cookie })).status).toBe(401)
})

test('PUT /api/me bikeDefault road tersimpan; nilai lain → 400 invalid_input', async () => {
  start()
  const cookie = cookieOf(await login('admin', 'admin-pass-1'))
  const put = (bikeDefault: string) => s.call('/api/me', { method: 'PUT', cookie, body: JSON.stringify({ bikeDefault }) })
  const ok = await put('road')
  expect(ok.status).toBe(200)
  expect(((await ok.json()) as { bikeDefault: string }).bikeDefault).toBe('road')
  const bad = await put('bmx')
  expect(bad.status).toBe(400)
  expect((await errorOf(bad)).error).toBe('invalid_input')
})
