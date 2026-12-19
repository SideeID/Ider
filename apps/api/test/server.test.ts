import { afterEach, expect, test } from 'bun:test'
import { startTestServer } from './helpers'
import { RoutingUnavailableError } from '../src/brouter'

let s: ReturnType<typeof startTestServer>
afterEach(() => s?.stop())

test('health tanpa secret boleh, melapor brouter mati', async () => {
  s = startTestServer({ route: async () => { throw new RoutingUnavailableError('down') } })
  const res = await fetch(`${s.url}/api/health`)
  expect(res.status).toBe(200)
  expect(await res.json()).toEqual({ ok: true, brouter: false })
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
