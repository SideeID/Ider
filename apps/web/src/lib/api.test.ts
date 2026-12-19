import { afterEach, expect, test } from 'bun:test'
import { ApiError, request } from './api'

const realFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = realFetch })

function stub(res: Response, seen: { url?: string; init?: RequestInit } = {}) {
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    seen.url = url
    seen.init = init
    return res
  }) as typeof fetch
  return seen
}

test('non-2xx dengan body ApiErrorBody → ApiError dengan code & message server', async () => {
  stub(Response.json({ error: 'no_route', message: 'Nggak nemu rute.' }, { status: 422 }))
  const err = await request('/api/loop').catch((e) => e)
  expect(err).toBeInstanceOf(ApiError)
  expect(err).toMatchObject({ code: 'no_route', status: 422, message: 'Nggak nemu rute.' })
})

test('body bukan JSON → ApiError pesan fallback Indonesia', async () => {
  stub(new Response('<html>502 Bad Gateway</html>', { status: 502 }))
  const err = await request('/api/me').catch((e) => e)
  expect(err).toBeInstanceOf(ApiError)
  expect(err).toMatchObject({ status: 502, message: 'Koneksi bermasalah. Coba lagi ya.' })
})

test('fetch gagal (offline) → ApiError pesan fallback', async () => {
  globalThis.fetch = (async () => { throw new TypeError('Failed to fetch') }) as unknown as typeof fetch
  const err = await request('/api/me').catch((e) => e)
  expect(err).toBeInstanceOf(ApiError)
  expect((err as ApiError).message).toBe('Koneksi bermasalah. Coba lagi ya.')
})

test('204 → undefined', async () => {
  stub(new Response(null, { status: 204 }))
  expect(await request('/api/saved/1', { method: 'DELETE' })).toBeUndefined()
})

test('mengirim JSON + credentials same-origin', async () => {
  const seen = stub(Response.json({ ok: true }))
  expect(await request('/api/auth/login', { method: 'POST', body: { username: 'a', password: 'b' } })).toEqual({ ok: true })
  expect(seen.url).toBe('/api/auth/login')
  expect(seen.init).toMatchObject({ method: 'POST', credentials: 'same-origin', body: '{"username":"a","password":"b"}' })
  expect(new Headers(seen.init!.headers).get('content-type')).toBe('application/json')
})
