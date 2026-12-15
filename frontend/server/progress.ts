import { randomUUID } from 'node:crypto'
import { existsSync, readFileSync, mkdirSync, writeFileSync, renameSync } from 'node:fs'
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

export async function progressApi(req: IncomingMessage, res: ServerResponse, dir: string) {
  function respond(status: number, data: unknown) {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(data))
  }
  if (
    req.headers['x-reading-progress'] !== '1' ||
    (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host)
  )
    return respond(403, { error: '请求来源无效' })
  const cookie = req.headers.cookie?.match(/(?:^|;\s*)reading_id=([0-9a-f-]+)(?:;|$)/)?.[1]
  const reader = z.string().uuid().safeParse(cookie)
  const id = reader.success ? reader.data : randomUUID()
  const file = join(dir, id + '.json')
  const read = () =>
    existsSync(file) ? schema.parse(JSON.parse(readFileSync(file, 'utf8'))) : { stories: {} }
  if (req.method === 'GET') {
    res.setHeader(
      'Set-Cookie',
      'reading_id=' +
        id +
        '; Path=/api/progress; HttpOnly; SameSite=Strict; Max-Age=31536000' +
        (req.headers.origin?.startsWith('https:') ? '; Secure' : ''),
    )
    return respond(200, read())
  }
  if (req.method !== 'POST' || !reader.success) return respond(400, { error: '未识别阅读身份' })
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
  const updated = mergeProgress(current, input.data)
  if (JSON.stringify(current) !== JSON.stringify(updated)) {
    mkdirSync(dir, { recursive: true })
    const tmp = file + '.' + randomUUID()
    writeFileSync(tmp, JSON.stringify(updated), { mode: 0o600 })
    renameSync(tmp, file)
  }
  return respond(200, updated)
}
