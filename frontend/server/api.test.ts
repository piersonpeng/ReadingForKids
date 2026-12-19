// @vitest-environment node
import { Readable } from 'node:stream'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { defaults } from '../src/storySettings'
import { seed } from '../src/catalog'
import { api } from './api'

test('drafts stay private across reloads and catalog changes require an administrator session', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'reader-test-'))
  try {
    const file = join(dir, 'library.json')
    const env = { ADMIN_EMAIL: 'owner@example.com', ADMIN_PASSWORD: 'long-password-for-test' }
    let cookie = ''
    async function call(path: string, body?: unknown, authenticated = true) {
      const handle = api(env, file)
      const req = Object.assign(Readable.from(body ? [JSON.stringify(body)] : []), {
        url: '/api/' + path,
        method: body || path.startsWith('auth/') ? 'POST' : 'GET',
        headers: {
          ...(authenticated && cookie ? { cookie } : {}),
          'x-reading-admin': '1',
          'x-reading-progress': '1',
          'content-type': 'application/json',
          origin: 'http://localhost',
          host: 'localhost',
        },
        socket: { remoteAddress: '127.0.0.1' },
      })
      let status = 0,
        data,
        setCookie = ''
      const res = {
        writeHead: (code: number) => {
          status = code
        },
        end: (s: string) => {
          data = JSON.parse(s)
        },
        setHeader: (_key: string, value: string) => { setCookie = value },
      }
      await handle(
        req as unknown as Parameters<typeof handle>[0],
        res as unknown as Parameters<typeof handle>[1],
        () => {},
      )
      if (setCookie) cookie = setCookie.split(';')[0]
      return { status, data }
    }
    expect((await call('auth/login', { email: 'owner@example.com', password: env.ADMIN_PASSWORD })).status).toBe(200)
    const savedCookie = cookie
    cookie = ''
    expect((await call('auth/register', { email: 'reader@example.com', password: 'reader-password-123' })).status).toBe(200)
    const readerCookie = cookie
    cookie = ''
    const autoRegistered = await call('auth/continue', { email: 'new-reader@example.com', password: 'reader-password-456' })
    expect(autoRegistered.status).toBe(200)
    const autoCookie = cookie
    expect((await call('auth/continue', { email: 'new-reader@example.com', password: 'reader-password-456' })).status).toBe(200)
    expect(cookie).not.toBe(autoCookie)
    expect((await call('auth/continue', { email: 'new-reader@example.com', password: 'wrong-password-123' })).status).toBe(401)
    cookie = readerCookie
    expect((await call('admin')).status).toBe(401)
    expect((await call('progress')).data).toEqual({ stories: {} })
    expect((await call('progress', { stories: { banana: { lastPage: 2, finished: false, lastOpenedAt: 100 } } })).status).toBe(200)
    cookie = savedCookie
    expect((await call('progress')).data).toEqual({ stories: {} })
    cookie = readerCookie
    cookie = ''
    const changed = structuredClone(seed)
    changed.stories[0].published = false
    expect((await call('admin', changed)).status).toBe(401)
    cookie = savedCookie
    expect((await call('admin', changed)).status).toBe(200)
    expect((await call('admin', seed)).status).toBe(409)
    expect((await call('library')).data).toMatchObject({ revision: 1, stories: seed.stories.slice(1) })
    expect((await call('admin')).data).toMatchObject({ revision: 1, stories: changed.stories })
    expect((await call('admin', { ...seed, revision: 1 })).status).toBe(200)
    expect((await call('library')).data).toMatchObject({ revision: 2, stories: seed.stories })
    const settings = structuredClone(defaults)
    settings.prompt = '给管理员的自定义提示词'
    settings.levels[3].minWords = 90
    const payload = { ...seed, revision: 2, storySettings: settings }
    cookie = ''
    expect((await call('admin', payload)).status).toBe(401)
    cookie = savedCookie
    expect((await call('admin', payload)).status).toBe(200)
    expect((await call('admin')).data).toMatchObject({ revision: 3, storySettings: settings })
    expect((await call('library')).data).not.toHaveProperty('storySettings')
    expect((await call('admin', { ...seed, revision: 3 })).data).toMatchObject({
      storySettings: settings,
    })
    settings.levels[3].minWords = 300
    expect((await call('admin', { ...payload, revision: 4 })).status).toBe(400)
    expect((await call('admin')).data).toMatchObject({ revision: 4 })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
