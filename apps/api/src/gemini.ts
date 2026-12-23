import {
  GEMINI_DAILY_LIMIT, INTENT_MAX_CHARS, LOOP_KM,
  type Intent, type IntentRequest,
} from '@ider/shared'
import { requireUser } from './auth'
import { fail, isBike, json, readJson } from './http'
import { PREFERENCES } from './route'
import type { Handler, RouteTable } from './server'

export type IntentFn = (text: string) => Promise<unknown>
export class AiUnavailableError extends Error {}

const GEMINI_TIMEOUT_MS = 15_000
const STRING_MAX = 120

export const INTENT_SCHEMA = {
  type: 'object',
  properties: {
    mode: { type: 'string', enum: ['loop', 'to_destination'] },
    distanceKm: { type: 'number', description: 'Jarak total gowes dalam km, hanya bila disebut.' },
    bike: { type: 'string', enum: ['mtb', 'road'] },
    preference: { type: 'string', enum: ['short', 'trail_or_main', 'easy'] },
    avoidClimbs: { type: 'boolean' },
    destinationQuery: { type: 'string', description: 'Nama tempat tujuan persis seperti ditulis user.' },
    note: { type: 'string', description: 'Catatan singkat bila ada permintaan yang tidak bisa dipetakan.' },
  },
  required: ['mode'],
}

export const INTENT_SYSTEM_PROMPT = `Kamu mengubah permintaan gowes (bahasa Indonesia sehari-hari) menjadi parameter perencana rute dalam JSON sesuai skema.
Aturan:
- Jangan pernah mengarang koordinat, jarak, atau nama tempat yang tidak disebut user.
- Ada tujuan/tempat yang mau didatangi → mode "to_destination" dan isi destinationQuery dengan nama tempatnya.
- Hanya jarak tanpa tujuan → mode "loop" dan isi distanceKm.
- "santai", "jangan nanjak", "nggak capek" → preference "easy" dan avoidClimbs true.
- "jalan kecil", "tanah", "trabas", "sawah", "blusukan", "offroad" → preference "trail_or_main" dan bike "mtb".
- "jalan raya", "mulus", "aspal", "roadbike" → bike "road".
- "paling dekat", "tercepat" → preference "short".
- Field yang tidak disebut user jangan diisi.`

export function createGeminiIntent(apiKey: string | undefined, model: string | undefined): IntentFn {
  if (!apiKey || !model) return async () => { throw new AiUnavailableError('GEMINI_API_KEY/GEMINI_MODEL belum diisi') }
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`
  return async (text) => {
    let res: Response
    try {
      res = await fetch(url, {
        method: 'POST',
        signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: INTENT_SYSTEM_PROMPT }] },
          contents: [{ role: 'user', parts: [{ text }] }],
          generationConfig: { responseMimeType: 'application/json', responseJsonSchema: INTENT_SCHEMA },
        }),
      })
    } catch (e) {
      throw new AiUnavailableError(String(e))
    }
    if (!res.ok) throw new AiUnavailableError(`Gemini HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`)
    const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] }
    const out = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
    try {
      return JSON.parse(out)
    } catch {
      return null
    }
  }
}

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, STRING_MAX) : undefined)

export function sanitizeIntent(raw: unknown): Intent | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  if (r.mode !== 'loop' && r.mode !== 'to_destination') return null
  const intent: Intent = { mode: r.mode }
  if (typeof r.distanceKm === 'number' && Number.isFinite(r.distanceKm)) {
    intent.distanceKm = Math.min(LOOP_KM.max, Math.max(LOOP_KM.min, Math.round(r.distanceKm * 10) / 10))
  }
  if (isBike(r.bike)) intent.bike = r.bike
  if (PREFERENCES.includes(r.preference as Intent['preference'] & string)) intent.preference = r.preference as Intent['preference']
  if (typeof r.avoidClimbs === 'boolean') intent.avoidClimbs = r.avoidClimbs
  const destinationQuery = str(r.destinationQuery)
  if (destinationQuery) intent.destinationQuery = destinationQuery
  const note = str(r.note)
  if (note) intent.note = note
  return intent
}

export function jakartaDay(now: number): string {
  return new Date(now).toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' })
}

const parse: Handler = async (req, ctx) => {
  const user = requireUser(req, ctx)
  if (user instanceof Response) return user
  const body = await readJson<IntentRequest>(req)
  const text = typeof body?.text === 'string' ? body.text.trim() : ''
  if (!text || text.length > INTENT_MAX_CHARS) return fail('invalid_input', 400, `Tulis permintaan 1–${INTENT_MAX_CHARS} karakter.`)

  const { db } = ctx.deps
  const day = jakartaDay(ctx.now)
  const used = db.query<{ gemini_calls: number }, [number, string]>(
    'SELECT gemini_calls FROM usage WHERE user_id = ? AND day = ?',
  ).get(user.id, day)?.gemini_calls ?? 0
  if (used >= GEMINI_DAILY_LIMIT) return fail('quota_exceeded', 429, 'Jatah AI hari ini sudah habis. Isi form manual dulu ya.')
  // Dihitung sebelum memanggil Gemini, jadi panggilan yang gagal tetap memakan jatah.
  db.run(
    `INSERT INTO usage (user_id, day, gemini_calls) VALUES (?, ?, 1)
     ON CONFLICT (user_id, day) DO UPDATE SET gemini_calls = gemini_calls + 1`,
    [user.id, day],
  )

  let raw: unknown
  try {
    raw = await ctx.deps.intent(text)
  } catch (err) {
    console.error(err)
    return fail('ai_unavailable', 503, 'AI lagi nggak bisa dipakai. Isi form manual dulu ya.')
  }
  const intent = sanitizeIntent(raw)
  if (!intent) return fail('ai_unclear', 422, 'Aku belum nangkep maksudnya. Coba tulis jarak atau tujuannya.')
  return json({ intent, remaining: GEMINI_DAILY_LIMIT - used - 1 })
}

export const intentRoutes: RouteTable = { '/api/intent': { POST: parse } }
