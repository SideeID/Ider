import { afterEach, beforeEach, expect, test } from 'bun:test'
import type { AdminUser } from '@ider/shared'
import { addUser, loginCookie, startTestServer } from './helpers'

let s: ReturnType<typeof startTestServer>
let admin: string
let adminId: number
beforeEach(async () => {
  s = startTestServer()
  adminId = addUser(s, 'admin', 'admin')
  admin = await loginCookie(s, 'admin')
})
afterEach(() => s.stop())

const post = (path: string, body: object, cookie = admin) =>
  s.call(path, { method: 'POST', cookie, body: JSON.stringify(body) })
const errorOf = async (res: Response) => ((await res.json()) as { error: string }).error
const invite = (username: string, password = 'rahasia123') => post('/api/admin/users', { username, password })

test('non-admin → 403 forbidden', async () => {
  addUser(s, 'budi')
  const res = await s.call('/api/admin/users', { cookie: await loginCookie(s, 'budi') })
  expect(res.status).toBe(403)
  expect(await errorOf(res)).toBe('forbidden')
})

test('undang: username dinormalisasi, user baru wajib ganti password', async () => {
  const res = await invite(' Budi ')
  expect(res.status).toBe(201)
  const u = (await res.json()) as AdminUser
  expect(u).toMatchObject({ username: 'budi', role: 'user', mustChangePassword: true, disabled: false })
  const list = (await (await s.call('/api/admin/users', { cookie: admin })).json()) as AdminUser[]
  expect(list.map((x) => x.username).sort()).toEqual(['admin', 'budi'])
})

test('undang username yang sudah ada (beda kapital) → 409 conflict', async () => {
  await invite('budi')
  const res = await invite('BUDI')
  expect(res.status).toBe(409)
  expect(await errorOf(res)).toBe('conflict')
})

test('undang username/password tidak valid → 400 invalid_input', async () => {
  for (const res of [await invite('ab'), await invite('budi', 'pendek'), await invite('bu di')]) {
    expect(res.status).toBe(400)
    expect(await errorOf(res)).toBe('invalid_input')
  }
})

test('reset: password baru bisa dipakai login, session lama user dihapus, must_change true', async () => {
  const id = addUser(s, 'budi')
  const old = await loginCookie(s, 'budi')
  const res = await post(`/api/admin/users/${id}/reset`, { password: 'baru-12345' })
  expect(res.status).toBe(200)
  expect(((await res.json()) as AdminUser).mustChangePassword).toBe(true)
  expect((await s.call('/api/me', { cookie: old })).status).toBe(401)
  await loginCookie(s, 'budi', 'baru-12345')
  expect((await post(`/api/admin/users/${id}/reset`, { password: 'x' })).status).toBe(400)
})

test('disable: user tidak bisa login & cookie lamanya 401; enable lagi bisa', async () => {
  const id = addUser(s, 'budi')
  const old = await loginCookie(s, 'budi')
  const res = await post(`/api/admin/users/${id}/disable`, { disabled: true })
  expect(res.status).toBe(200)
  expect(((await res.json()) as AdminUser).disabled).toBe(true)
  expect((await s.call('/api/me', { cookie: old })).status).toBe(401)
  await expect(loginCookie(s, 'budi')).rejects.toThrow()
  await post(`/api/admin/users/${id}/disable`, { disabled: false })
  await loginCookie(s, 'budi')
})

test('admin tidak bisa reset/disable dirinya sendiri → 400 invalid_input', async () => {
  for (const res of [
    await post(`/api/admin/users/${adminId}/reset`, { password: 'baru-12345' }),
    await post(`/api/admin/users/${adminId}/disable`, { disabled: true }),
  ]) {
    expect(res.status).toBe(400)
    expect(await errorOf(res)).toBe('invalid_input')
  }
})

test('id tidak ada → 404 not_found', async () => {
  for (const res of [
    await post('/api/admin/users/999/reset', { password: 'baru-12345' }),
    await post('/api/admin/users/abc/disable', { disabled: true }),
  ]) {
    expect(res.status).toBe(404)
    expect(await errorOf(res)).toBe('not_found')
  }
})
