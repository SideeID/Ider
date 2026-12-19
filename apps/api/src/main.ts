import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { seedAdmin } from './auth'
import { createBrouterRoute } from './brouter'
import { openDb } from './db'
import { readEnv } from './env'
import { createGeminiIntent } from './gemini'
import { createServer } from './server'

const env = readEnv()
mkdirSync(dirname(env.dbPath), { recursive: true })
const db = openDb(env.dbPath)
seedAdmin(db, env)
const server = createServer({
  db,
  env,
  route: createBrouterRoute(env.brouterUrl),
  intent: createGeminiIntent(env.geminiApiKey, env.geminiModel),
}, env.port)
console.log(`ider-api listening on ${server.url}`)
