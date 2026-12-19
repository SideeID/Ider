import { afterEach, expect, test } from 'bun:test'
import type { IntentResponse } from '@ider/shared'
import { AiUnavailableError, jakartaDay, sanitizeIntent, type IntentFn } from '../src/gemini'
import { addUser, loginCookie, startTestServer } from './helpers'

test('sanitize: jarak 500 diklem 100, enum asing dibuang', () => {
  expect(sanitizeIntent({ mode: 'loop', distanceKm: 500, bike: 'bmx', preference: 'santai' }))
    .toEqual({ mode: 'loop', distanceKm: 100 })
})

test('sanitize: mode tidak valid / bukan objek → null', () => {
  expect(sanitizeIntent({ mode: 'terbang' })).toBeNull()
  expect(sanitizeIntent('halo')).toBeNull()
  expect(sanitizeIntent(null)).toBeNull()
})

test('sanitize: buang field asing & potong string panjang', () => {
  expect(sanitizeIntent({
    mode: 'to_destination', distanceKm: 12.345, bike: 'road', preference: 'easy', avoidClimbs: true,
    destinationQuery: `  ${'a'.repeat(200)}  `, note: ' ok ', lat: -8.4, evil: '<script>',
  })).toEqual({
    mode: 'to_destination', distanceKm: 12.3, bike: 'road', preference: 'easy', avoidClimbs: true,
    destinationQuery: 'a'.repeat(120), note: 'ok',
  })
  expect(sanitizeIntent({ mode: 'loop', distanceKm: 0.2, avoidClimbs: 'ya' })).toEqual({ mode: 'loop', distanceKm: 1 })
})

test('jakartaDay memakai zona Asia/Jakarta', () => {
  expect(jakartaDay(Date.UTC(2026, 11, 19, 18, 0))).toBe('2026-12-20')
  expect(jakartaDay(Date.UTC(2026, 11, 19, 16, 0))).toBe('2026-12-19')
})

const NOW = Date.UTC(2026, 11, 19, 3, 0)
let s: ReturnType<typeof startTestServer> | undefined
afterEach(() => s?.stop())

async function setup(intent: IntentFn) {
  const srv = (s = startTestServer({ intent, now: () => NOW }))
  const id = addUser(srv, 'budi')
  const cookie = await loginCookie(srv, 'budi')
  const ask = (text: unknown) => srv.call('/api/intent', { method: 'POST', cookie, body: JSON.stringify({ text }) })
  const calls = () => srv.db.query<{ gemini_calls: number }, [number, string]>(
    'SELECT gemini_calls FROM usage WHERE user_id = ? AND day = ?').get(id, jakartaDay(NOW))?.gemini_calls ?? 0
  return { ask, id, calls, db: srv.db }
}
const errorOf = async (res: Response) => ((await res.json()) as { error: string; message: string })

test('endpoint sukses mengembalikan intent + remaining 49', async () => {
  const { ask } = await setup(async () => ({ mode: 'loop', distanceKm: 15, preference: 'easy', avoidClimbs: true, bike: 'mtb' }))
  const res = await ask('mau gowes santai 15 km lewat sawah')
  expect(res.status).toBe(200)
  expect((await res.json()) as IntentResponse).toEqual({
    intent: { mode: 'loop', distanceKm: 15, preference: 'easy', avoidClimbs: true, bike: 'mtb' }, remaining: 49,
  })
})

test('kuota habis → 429 quota_exceeded tanpa memanggil Gemini', async () => {
  let n = 0
  const { ask, id, db } = await setup(async () => { n++; return { mode: 'loop' } })
  db.run('INSERT INTO usage (user_id, day, gemini_calls) VALUES (?, ?, 50)', [id, jakartaDay(NOW)])
  const res = await ask('gowes 10 km')
  expect(res.status).toBe(429)
  expect(await errorOf(res)).toEqual({ error: 'quota_exceeded', message: 'Jatah AI hari ini sudah habis. Isi form manual dulu ya.' })
  expect(n).toBe(0)
})

test('Gemini error → 503 ai_unavailable, kuota tetap terpakai', async () => {
  const { ask, calls } = await setup(async () => { throw new AiUnavailableError('down') })
  const res = await ask('gowes 10 km')
  expect(res.status).toBe(503)
  expect(await errorOf(res)).toEqual({ error: 'ai_unavailable', message: 'AI lagi nggak bisa dipakai. Isi form manual dulu ya.' })
  expect(calls()).toBe(1)
})

test('jawaban ngawur → 422 ai_unclear', async () => {
  const { ask } = await setup(async () => ({ mode: 'terbang' }))
  const res = await ask('asdf')
  expect(res.status).toBe(422)
  expect((await errorOf(res)).error).toBe('ai_unclear')
})

test('teks > 500 karakter → 400', async () => {
  const { ask, calls } = await setup(async () => ({ mode: 'loop' }))
  for (const text of ['x'.repeat(501), '   ', 42]) {
    const res = await ask(text)
    expect(res.status).toBe(400)
    expect((await errorOf(res)).error).toBe('invalid_input')
  }
  expect(calls()).toBe(0)
})

test('prompt yang dikirim ke IntentFn hanya teks user (tanpa koordinat)', async () => {
  const seen: unknown[] = []
  const { ask } = await setup(async (...args) => { seen.push(args); return { mode: 'loop', distanceKm: 10 } })
  await ask('  gowes 10 km  ')
  expect(seen).toEqual([['gowes 10 km']])
})
