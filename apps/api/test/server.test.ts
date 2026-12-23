import { afterEach, expect, test } from 'bun:test'
import { fakeRoute, startTestServer } from './helpers'
import { RoutingUnavailableError } from '../src/brouter'

let s: ReturnType<typeof startTestServer>
afterEach(() => s?.stop())

test('health tanpa secret boleh, melapor brouter mati', async () => {
  s = startTestServer({ route: async () => { throw new RoutingUnavailableError('down') } })
  const res = await fetch(`${s.url}/api/health`)
  expect(res.status).toBe(200)
  expect(await res.json()).toEqual({ ok: true, brouter: false })
})
test('health berbarengan berbagi satu cek BRouter, dicek ulang setelah cache habis', async () => {
  let t = 1_000_000
  let calls = 0
  const route = fakeRoute()
  s = startTestServer({ now: () => t, route: async (...args) => { calls++; await Bun.sleep(20); return route(...args) } })
  const hit = async () => (await fetch(`${s.url}/api/health`)).json()
  expect(await Promise.all(Array.from({ length: 20 }, hit))).toEqual(Array(20).fill({ ok: true, brouter: true }))
  await hit()
  expect(calls).toBe(1)
  t += 10_000
  await hit()
  expect(calls).toBe(2)
})
test('endpoint lain tanpa X-Proxy-Secret ditolak', async () => {
  s = startTestServer()
  const res = await fetch(`${s.url}/api/me`)
  expect(res.status).toBe(403)
  expect(((await res.json()) as { error: string }).error).toBe('forbidden')
})
test('POST dengan Origin asing ditolak', async () => {
  s = startTestServer()
  const res = await s.call('/api/auth/login', { method: 'POST', headers: { Origin: 'https://evil.test' }, body: '{}' })
  expect(res.status).toBe(403)
})
test('path tak dikenal → 404 not_found', async () => {
  s = startTestServer()
  const res = await s.call('/api/nope')
  expect(res.status).toBe(404)
  expect(((await res.json()) as { error: string }).error).toBe('not_found')
})
test('readEnv mewajibkan PROXY_SECRET dan APP_ORIGIN', async () => {
  const { readEnv } = await import('../src/env')
  expect(() => readEnv({})).toThrow()
})
