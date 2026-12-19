import { createHash, randomBytes, randomUUID, scrypt as scryptCallback, scryptSync, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { z } from 'zod'

const scrypt = promisify(scryptCallback)
const emailSchema = z.string().trim().email().max(254).transform((value) => value.toLowerCase())
const passwordSchema = z.string().min(10).max(200)
const userSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  role: z.enum(['user', 'admin']),
  salt: z.string().regex(/^[a-f0-9]{32}$/),
  passwordHash: z.string().regex(/^[a-f0-9]{128}$/),
  createdAt: z.number().int().nonnegative(),
})
const sessionSchema = z.object({ userId: z.string().uuid(), expiresAt: z.number().int().positive() })
const storeSchema = z.object({ users: z.array(userSchema), sessions: z.record(z.string().regex(/^[a-f0-9]{64}$/), sessionSchema) })
type Store = z.infer<typeof storeSchema>
export type PublicUser = { id: string; email: string; role: 'user' | 'admin' }
const SESSION_COOKIE = 'reading_session'
const SESSION_AGE = 60 * 60 * 24 * 30
const failures = new Map<string, { count: number; until: number }>()
const registrations = new Map<string, { count: number; until: number }>()

function emptyStore(): Store {
  return { users: [], sessions: {} }
}
function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}
function persist(file: string, data: Store) {
  mkdirSync(dirname(file), { recursive: true })
  const tmp = file + '.' + randomUUID()
  writeFileSync(tmp, JSON.stringify(data), { mode: 0o600 })
  renameSync(tmp, file)
}
async function passwordHash(password: string, salt: string) {
  return (await scrypt(password, salt, 64)) as Buffer
}
function safeEqual(a: string, b: string) {
  const left = Buffer.from(a, 'hex')
  const right = Buffer.from(b, 'hex')
  return left.length === right.length && timingSafeEqual(left, right)
}
function setCookie(res: ServerResponse, token: string | null, secure: boolean) {
  res.setHeader(
    'Set-Cookie',
    token
      ? `${SESSION_COOKIE}=${token}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${SESSION_AGE}${secure ? '; Secure' : ''}`
      : `${SESSION_COOKIE}=; Path=/api; HttpOnly; SameSite=Strict; Max-Age=0${secure ? '; Secure' : ''}`,
  )
}
function secureRequest(req: IncomingMessage) {
  return req.headers.origin?.startsWith('https:') ?? req.headers['x-forwarded-proto'] === 'https'
}
function validOrigin(req: IncomingMessage) {
  try {
    return !!req.headers.origin && new URL(req.headers.origin).host === req.headers.host
  } catch {
    return false
  }
}
function publicUser(user: z.infer<typeof userSchema>): PublicUser {
  return { id: user.id, email: user.email, role: user.role }
}

export function authService(dir: string, env: Record<string, string>) {
  const file = join(dir, 'accounts.json')
  function read(): Store {
    let data = existsSync(file) ? storeSchema.parse(JSON.parse(readFileSync(file, 'utf8'))) : emptyStore()
    const bootstrapEmail = env.ADMIN_EMAIL?.trim().toLowerCase()
    const bootstrapPassword = env.ADMIN_PASSWORD
    if (bootstrapEmail && bootstrapPassword) {
      const email = emailSchema.parse(bootstrapEmail)
      const password = passwordSchema.parse(bootstrapPassword)
      let user = data.users.find((row) => row.email === email)
      if (!user || user.role !== 'admin') {
        const salt = randomBytes(16).toString('hex')
        const record = {
          id: user?.id ?? randomUUID(), email, role: 'admin' as const, salt,
          passwordHash: scryptSync(password, salt, 64).toString('hex'),
          createdAt: user?.createdAt ?? Date.now(),
        }
        if (user) data.users = data.users.map((row) => row.id === user!.id ? record : row)
        else data.users.push(record)
        persist(file, data)
      }
    }
    return data
  }
  async function authenticate(req: IncomingMessage): Promise<PublicUser | null> {
    const token = req.headers.cookie?.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([a-f0-9]{64})(?:;|$)`))?.[1]
    if (!token) return null
    const data = read()
    const key = hashToken(token)
    const session = data.sessions[key]
    if (!session) return null
    if (session.expiresAt <= Date.now()) {
      delete data.sessions[key]
      persist(file, data)
      return null
    }
    const user = data.users.find((row) => row.id === session.userId)
    return user ? publicUser(user) : null
  }
  async function handleLocked(req: IncomingMessage, res: ServerResponse, path: string) {
    function respond(status: number, payload: unknown) {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(payload))
    }
    if (req.method === 'GET' && path === '/api/auth/me') return respond(200, { user: await authenticate(req) })
    if (req.method !== 'POST' || !['/api/auth/register', '/api/auth/login', '/api/auth/continue', '/api/auth/logout'].includes(path))
      return respond(404, { error: '未知地址' })
    if (!validOrigin(req)) return respond(403, { error: '请求来源无效' })
    if (path === '/api/auth/logout') {
      const data = read()
      const token = req.headers.cookie?.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([a-f0-9]{64})(?:;|$)`))?.[1]
      if (token) delete data.sessions[hashToken(token)]
      persist(file, data)
      setCookie(res, null, secureRequest(req))
      return respond(200, { user: null })
    }
    let body = ''
    req.setEncoding('utf8')
    for await (const chunk of req) {
      body += chunk
      if (body.length > 4096) return respond(413, { error: '请求内容过大' })
    }
    let input: { email?: string; password?: string }
    try { input = JSON.parse(body) } catch { return respond(400, { error: '请求格式无效' }) }
    const email = emailSchema.safeParse(input.email)
    const password = passwordSchema.safeParse(input.password)
    if (!email.success || !password.success) return respond(400, { error: '请输入有效邮箱和至少 10 位密码' })
    const key = (req.socket.remoteAddress || 'unknown') + ':' + email.data
    const failure = failures.get(key)
    if (failure && failure.until > Date.now() && failure.count >= 8)
      return respond(429, { error: '尝试次数过多，请稍后再试' })
    const data = read()
    let user = data.users.find((row) => row.email === email.data)
    if (path === '/api/auth/register' || (path === '/api/auth/continue' && !user)) {
      const address = req.socket.remoteAddress || 'unknown'
      const count = registrations.get(address)
      if (count && count.until > Date.now() && count.count >= 6)
        return respond(429, { error: '注册尝试次数过多，请稍后再试' })
      const current = count?.until && count.until > Date.now() ? count : { count: 0, until: Date.now() + 60 * 60_000 }
      current.count++
      registrations.set(address, current)
    }
    if (path === '/api/auth/register' || (path === '/api/auth/continue' && !user)) {
      if (user) return respond(409, { error: '该邮箱已注册，请直接登录' })
      const salt = randomBytes(16).toString('hex')
      const derived = (await passwordHash(password.data, salt)).toString('hex')
      user = { id: randomUUID(), email: email.data, role: 'user', salt, passwordHash: derived, createdAt: Date.now() }
      data.users.push(user)
    } else {
      if (!user || !safeEqual(user.passwordHash, (await passwordHash(password.data, user.salt)).toString('hex'))) {
        const current = failure?.until && failure.until > Date.now() ? failure : { count: 0, until: Date.now() + 15 * 60_000 }
        current.count++
        failures.set(key, current)
        return respond(401, { error: '邮箱或密码错误' })
      }
    }
    failures.delete(key)
    const token = randomBytes(32).toString('hex')
    data.sessions[hashToken(token)] = { userId: user.id, expiresAt: Date.now() + SESSION_AGE * 1000 }
    persist(file, data)
    setCookie(res, token, secureRequest(req))
    return respond(200, { user: publicUser(user) })
  }
  let writes = Promise.resolve()
  function handle(req: IncomingMessage, res: ServerResponse, path: string) {
    const work = writes.then(() => handleLocked(req, res, path))
    writes = work.then(() => {}, () => {})
    return work
  }
  read()
  return { authenticate, handle }
}
