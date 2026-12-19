import index from './index.html'

const API = process.env.DEV_API_URL ?? 'http://localhost:3000'
const SECRET = process.env.DEV_PROXY_SECRET ?? 'dev'

// Meniru Worker: teruskan /api/* ke api lokal dengan secret dan IP klien.
Bun.serve({
  port: 5173,
  development: true,
  routes: {
    '/api/*': (req) => {
      const url = new URL(req.url)
      const headers = new Headers(req.headers)
      headers.set('X-Proxy-Secret', SECRET)
      headers.set('X-Client-IP', '127.0.0.1')
      return fetch(API + url.pathname + url.search, { method: req.method, headers, body: req.body, redirect: 'manual' })
    },
    '/*': index,
  },
})
console.log('ider web dev: http://localhost:5173')
