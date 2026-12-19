import type { Bike, ErrorCode, LngLat } from '@ider/shared'

export const MAX_BODY_BYTES = 2 * 1024 * 1024

export function json(data: unknown, status = 200, headers?: ResponseInit['headers']): Response {
  return Response.json(data, { status, headers })
}

export function fail(code: ErrorCode, status: number, message: string): Response {
  return json({ error: code, message }, status)
}

// Ukuran body sudah dibatasi Bun.serve lewat maxRequestBodySize.
export async function readJson<T>(req: Request): Promise<T | null> {
  try {
    const data: unknown = await req.json()
    return data !== null && typeof data === 'object' ? (data as T) : null
  } catch {
    return null
  }
}

export function validateLngLat(v: unknown): v is LngLat {
  if (!Array.isArray(v) || v.length !== 2) return false
  const [lon, lat] = v
  return Number.isFinite(lon) && Number.isFinite(lat) && Math.abs(lon) <= 180 && Math.abs(lat) <= 90
}

export function isBike(v: unknown): v is Bike {
  return v === 'mtb' || v === 'road'
}
