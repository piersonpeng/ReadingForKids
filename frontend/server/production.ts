import { createReadStream, existsSync, statSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { api } from './api.ts'

const projectDir = resolve(fileURLToPath(new URL('..', import.meta.url)))
const staticDir = resolve(projectDir, 'dist')
const dataDir = resolve(process.env.READING_DATA_DIR || resolve(projectDir, '../.reading'))
const catalogFile = resolve(dataDir, 'catalog.json')
const host = process.env.HOST || '127.0.0.1'
const port = Number(process.env.PORT || 3000)
const env: Record<string, string> = {}
for (const [key, value] of Object.entries(process.env)) {
  if (value !== undefined) env[key] = value
}

if (!Number.isInteger(port) || port < 0 || port > 65535) {
  throw new Error('PORT must be an integer between 0 and 65535')
}
if (!existsSync(resolve(staticDir, 'index.html'))) {
  throw new Error(`Production frontend build not found at ${staticDir}. Run npm run build first.`)
}

const apiMiddleware = api(env, catalogFile)
const mimeTypes: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.ogg': 'audio/ogg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.webm': 'video/webm',
  '.wav': 'audio/wav',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

function sendText(res: ServerResponse, status: number, text: string, method: string) {
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': Buffer.byteLength(text),
    'X-Content-Type-Options': 'nosniff',
  })
  res.end(method === 'HEAD' ? undefined : text)
}

function serveStatic(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader('Allow', 'GET, HEAD')
    return sendText(res, 405, 'Method Not Allowed', req.method || 'GET')
  }

  let pathname: string
  try {
    pathname = decodeURIComponent(new URL(req.url || '/', 'http://localhost').pathname)
  } catch {
    return sendText(res, 400, 'Bad Request', req.method || 'GET')
  }

  const requestedFile = resolve(staticDir, `.${pathname}`)
  if (requestedFile !== staticDir && !requestedFile.startsWith(`${staticDir}${sep}`)) {
    return sendText(res, 403, 'Forbidden', req.method || 'GET')
  }

  const file = existsSync(requestedFile) && statSync(requestedFile).isFile()
    ? requestedFile
    : extname(pathname)
      ? null
      : resolve(staticDir, 'index.html')
  if (!file || !existsSync(file)) return sendText(res, 404, 'Not Found', req.method || 'GET')

  const extension = extname(file).toLowerCase()
  const size = statSync(file).size
  res.writeHead(200, {
    'Content-Type': mimeTypes[extension] || 'application/octet-stream',
    'Content-Length': size,
    'Cache-Control': file.includes(`${sep}assets${sep}`)
      ? 'public, max-age=31536000, immutable'
      : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  })
  if (req.method === 'HEAD') return res.end()
  createReadStream(file).pipe(res)
}

const server = createServer((req, res) => {
  const pathname = req.url?.split('?')[0]
  if (pathname === '/healthz') {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.setHeader('Allow', 'GET, HEAD')
      return sendText(res, 405, 'Method Not Allowed', req.method || 'GET')
    }
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
    return res.end(req.method === 'HEAD' ? undefined : JSON.stringify({ status: 'ok' }))
  }
  if (pathname === '/api' || pathname?.startsWith('/api/')) {
    return apiMiddleware(req, res, () => {
      if (!res.writableEnded) sendText(res, 404, 'Not Found', req.method || 'GET')
    })
  }
  serveStatic(req, res)
})

server.listen(port, host, () => {
  const address = server.address()
  const boundPort = typeof address === 'object' && address ? address.port : port
  console.log(`Reading for Kids production server listening on http://${host}:${boundPort}`)
  console.log(`Data directory: ${dataDir}`)
})

function shutdown(signal: string) {
  console.log(`${signal} received. Closing HTTP server.`)
  server.close((error) => {
    if (error) {
      console.error('Failed to close HTTP server cleanly.', error)
      process.exitCode = 1
    }
  })
}

process.on('SIGINT', () => shutdown('SIGINT'))
process.on('SIGTERM', () => shutdown('SIGTERM'))
