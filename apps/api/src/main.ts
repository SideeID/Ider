import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { createBrouterRoute } from './brouter'
import { openDb } from './db'
import { readEnv } from './env'
import { createServer } from './server'

const env = readEnv()
mkdirSync(dirname(env.dbPath), { recursive: true })
const db = openDb(env.dbPath)
const server = createServer({
  db,
  env,
  route: createBrouterRoute(env.brouterUrl),
  intent: async () => { throw new Error('intent belum tersedia') },
}, env.port)
console.log(`ider-api listening on ${server.url}`)
