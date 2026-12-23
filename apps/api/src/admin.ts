import {
  normalizeUsername, PASSWORD_MIN, USERNAME_RE,
  type AdminUser, type DisableRequest, type InviteRequest, type ResetRequest,
} from '@ider/shared'
import { deleteUserSessions, hashPassword, requireUser, type UserRow } from './auth'
import { fail, json, readJson } from './http'
import type { Ctx, Handler, RouteTable } from './server'

function toAdminUser(u: UserRow): AdminUser {
  return {
    id: u.id, username: u.username, role: u.role, disabled: u.disabled === 1,
    mustChangePassword: u.must_change_password === 1, createdAt: u.created_at,
  }
}

const badPassword = () => fail('invalid_input', 400, `Password minimal ${PASSWORD_MIN} karakter.`)

function findUser(ctx: Ctx, id: number) {
  return ctx.deps.db.query<UserRow, [number]>('SELECT * FROM users WHERE id = ?').get(id)
}

// Admin, target ada, dan bukan dirinya sendiri.
function targetUser(req: Bun.BunRequest, ctx: Ctx): UserRow | Response {
  const me = requireUser(req, ctx, { admin: true })
  if (me instanceof Response) return me
  const id = Number(req.params.id)
  const target = Number.isInteger(id) ? findUser(ctx, id) : null
  if (!target) return fail('not_found', 404, 'User nggak ketemu.')
  if (target.id === me.id) return fail('invalid_input', 400, 'Nggak bisa mengubah akun sendiri di sini.')
  return target
}

const list: Handler = (req, ctx) => {
  const me = requireUser(req, ctx, { admin: true })
  if (me instanceof Response) return me
  const rows = ctx.deps.db.query<UserRow, []>('SELECT * FROM users ORDER BY created_at DESC, id DESC').all()
  return json(rows.map(toAdminUser))
}

const invite: Handler = async (req, ctx) => {
  const me = requireUser(req, ctx, { admin: true })
  if (me instanceof Response) return me
  const body = await readJson<InviteRequest>(req)
  const username = typeof body?.username === 'string' ? normalizeUsername(body.username) : ''
  if (!USERNAME_RE.test(username)) {
    return fail('invalid_input', 400, 'Username 3–32 karakter: huruf kecil, angka, titik, atau garis bawah.')
  }
  if (typeof body?.password !== 'string' || body.password.length < PASSWORD_MIN) return badPassword()
  const { db } = ctx.deps
  if (db.query('SELECT 1 FROM users WHERE username = ?').get(username)) {
    return fail('conflict', 409, 'Username itu sudah dipakai.')
  }
  const { lastInsertRowid } = db.run(
    "INSERT INTO users (username, password_hash, role, must_change_password) VALUES (?, ?, 'user', 1)",
    [username, await hashPassword(body.password)],
  )
  return json(toAdminUser(findUser(ctx, Number(lastInsertRowid))!), 201)
}

const reset: Handler = async (req, ctx) => {
  const target = targetUser(req, ctx)
  if (target instanceof Response) return target
  const body = await readJson<ResetRequest>(req)
  if (typeof body?.password !== 'string' || body.password.length < PASSWORD_MIN) return badPassword()
  ctx.deps.db.run('UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?', [await hashPassword(body.password), target.id])
  deleteUserSessions(ctx.deps.db, target.id)
  return json(toAdminUser(findUser(ctx, target.id)!))
}

const disable: Handler = async (req, ctx) => {
  const target = targetUser(req, ctx)
  if (target instanceof Response) return target
  const body = await readJson<DisableRequest>(req)
  if (typeof body?.disabled !== 'boolean') return fail('invalid_input', 400, 'Field disabled harus true/false.')
  ctx.deps.db.run('UPDATE users SET disabled = ? WHERE id = ?', [body.disabled ? 1 : 0, target.id])
  if (body.disabled) deleteUserSessions(ctx.deps.db, target.id)
  return json(toAdminUser(findUser(ctx, target.id)!))
}

export const adminRoutes: RouteTable = {
  '/api/admin/users': { GET: list, POST: invite },
  '/api/admin/users/:id/reset': { POST: reset },
  '/api/admin/users/:id/disable': { POST: disable },
}
