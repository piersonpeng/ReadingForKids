import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync, mkdirSync, writeFileSync, renameSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { z } from 'zod'
import { mergeProgress } from '../src/progress/progress.ts'

const record = z.object({
  lastPage: z.number().int().nonnegative().max(9999),
  finished: z.boolean(),
  lastOpenedAt: z.number().int().nonnegative(),
})
const schema = z.object({ stories: z.record(z.string().regex(/^[a-z0-9_-]{1,80}$/i), record) })

export async function progressApi(req: IncomingMessage, res: ServerResponse, dir: string, userId: string) {
  function respond(status: number, data: unknown) {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(data))
  }
  if (
    req.headers['x-reading-progress'] !== '1' ||
    (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host)
  )
    return respond(403, { error: '请求来源无效' })
  const owner = z.string().uuid().parse(userId)
  const file = join(dir, owner + '.json')
  const read = () =>
    existsSync(file) ? schema.parse(JSON.parse(readFileSync(file, 'utf8'))) : { stories: {} }
  const legacyId = req.headers.cookie?.match(/(?:^|;\s*)reading_id=([0-9a-f-]{36})(?:;|$)/)?.[1]
  const legacyFile = legacyId && z.string().uuid().safeParse(legacyId).success ? join(dir, legacyId + '.json') : ''
  function clearLegacyCookie() {
    if (legacyFile) res.setHeader('Set-Cookie', 'reading_id=; Path=/api/progress; HttpOnly; SameSite=Strict; Max-Age=0' + (req.headers.origin?.startsWith('https:') ? '; Secure' : ''))
  }
  if (req.method === 'GET') {
    const current = read()
    if (legacyFile && existsSync(legacyFile)) {
      const merged = mergeProgress(current, schema.parse(JSON.parse(readFileSync(legacyFile, 'utf8'))))
      mkdirSync(dir, { recursive: true })
      const tmp = file + '.' + randomUUID()
      writeFileSync(tmp, JSON.stringify(merged), { mode: 0o600 })
      renameSync(tmp, file)
      unlinkSync(legacyFile)
      clearLegacyCookie()
      return respond(200, merged)
    }
    return respond(200, current)
  }
  if (req.method !== 'POST') return respond(405, { error: '请求方式错误' })
  let body = ''
  req.setEncoding('utf8')
  for await (const chunk of req) {
    body += chunk
    if (body.length > 512000) return respond(413, { error: '阅读记录过大' })
  }
  const input = schema.safeParse(JSON.parse(body))
  if (!input.success || Object.keys(input.data.stories).length > 2500)
    return respond(400, { error: '阅读记录无效' })
  // Merge after the last await. An older request must never undo a later finish.
  const current = read()
  const old = legacyFile && existsSync(legacyFile) ? schema.parse(JSON.parse(readFileSync(legacyFile, 'utf8'))) : { stories: {} }
  const updated = mergeProgress(mergeProgress(current, old), input.data)
  if (JSON.stringify(current) !== JSON.stringify(updated)) {
    mkdirSync(dir, { recursive: true })
    const tmp = file + '.' + randomUUID()
    writeFileSync(tmp, JSON.stringify(updated), { mode: 0o600 })
    renameSync(tmp, file)
  }
  if (legacyFile && existsSync(legacyFile)) {
    unlinkSync(legacyFile)
    clearLegacyCookie()
  }
  return respond(200, updated)
}
