import type { Database } from 'bun:sqlite'
import {
  normalizeUsername, PASSWORD_MIN,
  type Bike, type ChangePasswordRequest, type LoginRequest, type Me, type Role, type UpdateMeRequest,
} from '@ider/shared'
import { createLimiter } from './brouter'
import { LOGIN_MAX_FAILS, LOGIN_WINDOW_MS, SESSION_COOKIE, SESSION_TTL_MS } from './config'
import type { AppEnv } from './env'
import { fail, json, readJson } from './http'
import type { Ctx, Handler, RouteTable } from './server'

export interface UserRow {
  id: number
  username: string
  password_hash: string
  role: Role
  bike_default: Bike
  must_change_password: number
  disabled: number
  created_at: string
}

export function toMe(u: UserRow): Me {
  return { id: u.id, username: u.username, role: u.role, bikeDefault: u.bike_default, mustChangePassword: u.must_change_password === 1 }
}

export function hashToken(token: string): string {
  return new Bun.CryptoHasher('sha256').update(token).digest('hex')
}

export function createSession(db: Database, userId: number, now: number): string {
  const token = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('base64url')
  db.run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', [hashToken(token), userId, now + SESSION_TTL_MS])
  return token
}

export function getSessionUser(db: Database, token: string | undefined, now: number): UserRow | null {
  if (!token) return null
  const hash = hashToken(token)
  const user = db.query<UserRow, [string, number]>(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > ? AND u.disabled = 0`,
  ).get(hash, now)
  if (user) db.run('UPDATE sessions SET expires_at = ? WHERE token_hash = ?', [now + SESSION_TTL_MS, hash])
  return user
}

export function deleteUserSessions(db: Database, userId: number): void {
  db.run('DELETE FROM sessions WHERE user_id = ?', [userId])
}

export function seedAdmin(db: Database, env: AppEnv): void {
  const { n } = db.query<{ n: number }, []>('SELECT COUNT(*) AS n FROM users').get()!
  if (n > 0) return
  if (!env.adminUsername || !env.adminPassword) {
    console.warn('Tabel users kosong dan ADMIN_USERNAME/ADMIN_PASSWORD tidak diisi: belum ada akun admin.')
    return
  }
  db.run(
    "INSERT INTO users (username, password_hash, role, must_change_password) VALUES (?, ?, 'admin', 0)",
    [normalizeUsername(env.adminUsername), Bun.password.hashSync(env.adminPassword)],
  )
}

// argon2id memakai ~64 MB per hash dan container API cuma 192 MB, jadi antre satu-satu.
const oneHash = createLimiter(1)
export const hashPassword = (password: string) => oneHash(() => Bun.password.hash(password))
const verifyPassword = (password: string, hash: string) => oneHash(() => Bun.password.verify(password, hash))

// Satu pelanggan IPv6 biasanya memegang satu /64 penuh, jadi dihitung sebagai satu alamat.
export function ipBucket(ip: string): string {
  if (!ip.includes(':') || ip.includes('.')) return ip
  const [head, tail] = ip.split('::').map((part) => (part ? part.split(':') : [])) as [string[], string[]?]
  const groups = tail ? [...head, ...Array<string>(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail] : head
  return groups.slice(0, 4).map((g) => parseInt(g, 16).toString(16)).join(':')
}

export function createLoginLimiter(max = LOGIN_MAX_FAILS, windowMs = LOGIN_WINDOW_MS, now: () => number = Date.now) {
  const tries = new Map<string, { count: number; until: number }>()
  return {
    // Dihitung sebelum password dicek, supaya percobaan bersamaan tidak lolos batas.
    take(ip: string): boolean {
      const key = ipBucket(ip)
      const e = tries.get(key)
      if (!e || e.until <= now()) tries.set(key, { count: 1, until: now() + windowMs })
      else if (e.count >= max) return false
      else e.count++
      return true
    },
    // Login berhasil hanya mengembalikan jatahnya sendiri; kegagalan sebelumnya tetap terhitung.
    refund(ip: string) {
      const e = tries.get(ipBucket(ip))
      if (e && e.count > 0) e.count--
    },
  }
}

function setSessionCookie(req: Bun.BunRequest, token: string) {
  req.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: SESSION_TTL_MS / 1000,
  })
}

export function requireUser(
  req: Bun.BunRequest, ctx: Ctx, opts: { allowMustChange?: boolean; admin?: boolean } = {},
): UserRow | Response {
  const user = getSessionUser(ctx.deps.db, req.cookies.get(SESSION_COOKIE) ?? undefined, ctx.now)
  if (!user) return fail('unauthorized', 401, 'Silakan login dulu.')
  if (user.must_change_password && !opts.allowMustChange) {
    return fail('must_change_password', 403, 'Ganti password dulu sebelum lanjut.')
  }
  if (opts.admin && user.role !== 'admin') return fail('forbidden', 403, 'Akses ditolak.')
  return user
}

const BAD_LOGIN = 'Username atau password salah.'
const DUMMY_HASH = Bun.password.hashSync('dummy-password-for-timing')

export function authRoutes(now: () => number): RouteTable {
  const limiter = createLoginLimiter(LOGIN_MAX_FAILS, LOGIN_WINDOW_MS, now)

  const login: Handler = async (req, ctx) => {
    const body = await readJson<LoginRequest>(req)
    if (typeof body?.username !== 'string' || typeof body.password !== 'string') {
      return fail('invalid_input', 400, 'Username dan password wajib diisi.')
    }
    if (!limiter.take(ctx.ip)) return fail('rate_limited', 429, 'Terlalu banyak percobaan. Coba lagi 15 menit lagi.')
    const { db } = ctx.deps
    const user = db.query<UserRow, [string]>('SELECT * FROM users WHERE username = ?').get(normalizeUsername(body.username))
    const ok = await verifyPassword(body.password, user?.password_hash ?? DUMMY_HASH)
    if (!user || !ok || user.disabled) return fail('unauthorized', 401, BAD_LOGIN)
    limiter.refund(ctx.ip)
    db.run('DELETE FROM sessions WHERE expires_at <= ?', [ctx.now])
    setSessionCookie(req, createSession(db, user.id, ctx.now))
    return json(toMe(user))
  }

  const logout: Handler = (req, ctx) => {
    const token = req.cookies.get(SESSION_COOKIE)
    if (token) ctx.deps.db.run('DELETE FROM sessions WHERE token_hash = ?', [hashToken(token)])
    req.cookies.delete({ name: SESSION_COOKIE, path: '/' })
    return json({ ok: true })
  }

  const me: Handler = (req, ctx) => {
    const user = requireUser(req, ctx, { allowMustChange: true })
    return user instanceof Response ? user : json(toMe(user))
  }

  const updateMe: Handler = async (req, ctx) => {
    const user = requireUser(req, ctx)
    if (user instanceof Response) return user
    const body = await readJson<UpdateMeRequest>(req)
    if (body?.bikeDefault !== 'mtb' && body?.bikeDefault !== 'road') {
      return fail('invalid_input', 400, 'Jenis sepeda harus mtb atau road.')
    }
    ctx.deps.db.run('UPDATE users SET bike_default = ? WHERE id = ?', [body.bikeDefault, user.id])
    return json(toMe({ ...user, bike_default: body.bikeDefault }))
  }

  const changePassword: Handler = async (req, ctx) => {
    const user = requireUser(req, ctx, { allowMustChange: true })
    if (user instanceof Response) return user
    const body = await readJson<ChangePasswordRequest>(req)
    if (typeof body?.oldPassword !== 'string' || typeof body.newPassword !== 'string') {
      return fail('invalid_input', 400, 'Password lama dan baru wajib diisi.')
    }
    if (!(await verifyPassword(body.oldPassword, user.password_hash))) {
      return fail('invalid_input', 400, 'Password lama salah.')
    }
    if (body.newPassword.length < PASSWORD_MIN) {
      return fail('invalid_input', 400, `Password baru minimal ${PASSWORD_MIN} karakter.`)
    }
    if (body.newPassword === body.oldPassword) {
      return fail('invalid_input', 400, 'Password baru harus beda dari yang lama.')
    }
    const { db } = ctx.deps
    db.run('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?', [await hashPassword(body.newPassword), user.id])
    deleteUserSessions(db, user.id)
    setSessionCookie(req, createSession(db, user.id, ctx.now))
    return json(toMe({ ...user, must_change_password: 0 }))
  }

  return {
    '/api/auth/login': { POST: login },
    '/api/auth/logout': { POST: logout },
    '/api/me': { GET: me, PUT: updateMe },
    '/api/me/password': { POST: changePassword },
  }
}
