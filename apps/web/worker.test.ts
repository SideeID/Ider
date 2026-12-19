import { expect, test } from 'bun:test'
import { proxyApi } from './worker'

const ENV = { API_ORIGIN: 'https://ider-origin.example.com', PROXY_SECRET: 'worker-secret' }

type FetchFn = (input: string, init?: RequestInit) => Promise<Response>

test('meneruskan ke API_ORIGIN dengan path, query, method, body, cookie', async () => {
  let seenUrl = ''
  let seenInit: RequestInit | undefined
  let seenBody = ''
  const fakeFetch: FetchFn = async (input, init) => {
    seenUrl = String(input)
    seenInit = init
    seenBody = init?.body ? await new Response(init.body).text() : ''
    return new Response('{"ok":true}', { status: 200 })
  }
  const req = new Request('https://ider.example.com/api/loop?foo=bar', {
    method: 'POST',
    headers: { Cookie: 'ider_session=abc', Origin: 'https://ider.example.com', 'Content-Type': 'application/json' },
    body: '{"distanceKm":10}',
  })
  const res = await proxyApi(req, ENV, fakeFetch)
  expect(res.status).toBe(200)
  expect(seenUrl).toBe('https://ider-origin.example.com/api/loop?foo=bar')
  expect(seenInit?.method).toBe('POST')
  expect(seenBody).toBe('{"distanceKm":10}')
  const h = new Headers(seenInit?.headers)
  expect(h.get('cookie')).toBe('ider_session=abc')
  expect(h.get('origin')).toBe('https://ider.example.com')
  expect(h.get('host')).toBeNull()
})

test('X-Proxy-Secret dari klien ditimpa secret Worker', async () => {
  let seen = new Headers()
  const fakeFetch: FetchFn = async (_input, init) => {
    seen = new Headers(init?.headers)
    return new Response('ok')
  }
  const req = new Request('https://ider.example.com/api/me', {
    headers: { 'X-Proxy-Secret': 'spoofed', 'X-Client-IP': '1.2.3.4' },
  })
  await proxyApi(req, ENV, fakeFetch)
  expect(seen.get('x-proxy-secret')).toBe('worker-secret')
  expect(seen.get('x-client-ip')).toBeNull()
})

test('X-Client-IP diisi dari CF-Connecting-IP', async () => {
  let seen = new Headers()
  const fakeFetch: FetchFn = async (_input, init) => {
    seen = new Headers(init?.headers)
    return new Response('ok')
  }
  const req = new Request('https://ider.example.com/api/me', {
    headers: { 'CF-Connecting-IP': '203.0.113.7', 'X-Client-IP': '10.0.0.1' },
  })
  await proxyApi(req, ENV, fakeFetch)
  expect(seen.get('x-client-ip')).toBe('203.0.113.7')
})

test('Set-Cookie dari origin diteruskan ke klien', async () => {
  const fakeFetch: FetchFn = async () =>
    new Response('{}', { headers: { 'Set-Cookie': 'ider_session=xyz; HttpOnly; Secure; SameSite=Lax' } })
  const res = await proxyApi(new Request('https://ider.example.com/api/auth/login', { method: 'POST' }), ENV, fakeFetch)
  expect(res.headers.get('set-cookie')).toBe('ider_session=xyz; HttpOnly; Secure; SameSite=Lax')
})

test('origin tidak bisa dihubungi → 502 JSON pesan ramah', async () => {
  const fakeFetch: FetchFn = async () => { throw new TypeError('fetch failed') }
  const res = await proxyApi(new Request('https://ider.example.com/api/health'), ENV, fakeFetch)
  expect(res.status).toBe(502)
  expect(await res.json()).toEqual({
    error: 'routing_unavailable',
    message: 'Server Ider lagi nggak bisa dihubungi. Coba lagi sebentar ya.',
  })
})
