export interface AppEnv {
  port: number
  dbPath: string
  brouterUrl: string
  proxySecret: string
  appOrigin: string
  adminUsername?: string
  adminPassword?: string
  geminiApiKey?: string
  geminiModel?: string
}

export function readEnv(src: Record<string, string | undefined> = process.env): AppEnv {
  const { PROXY_SECRET, APP_ORIGIN } = src
  if (!PROXY_SECRET) throw new Error('PROXY_SECRET wajib diisi')
  if (!APP_ORIGIN) throw new Error('APP_ORIGIN wajib diisi')
  return {
    port: Number(src.PORT ?? 3000),
    dbPath: src.DB_PATH ?? './data/ider.sqlite',
    brouterUrl: src.BROUTER_URL ?? 'http://localhost:17777',
    proxySecret: PROXY_SECRET,
    appOrigin: APP_ORIGIN,
    adminUsername: src.ADMIN_USERNAME || undefined,
    adminPassword: src.ADMIN_PASSWORD || undefined,
    geminiApiKey: src.GEMINI_API_KEY || undefined,
    geminiModel: src.GEMINI_MODEL || undefined,
  }
}
