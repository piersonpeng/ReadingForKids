// @vitest-environment node
import { Readable } from 'node:stream'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { defaults } from '../src/storySettings'
import { seed } from '../src/catalog'
import { api } from './api'

test('drafts stay private across reloads, edits require a token and current revision', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'reader-test-'))
  try {
    const file = join(dir, 'library.json')
    async function call(path: string, body?: unknown, token = 'key') {
      const handle = api({ ADMIN_TOKEN: 'key' }, file)
      const req = Object.assign(Readable.from(body ? [JSON.stringify(body)] : []), {
        url: '/api/' + path,
        method: body ? 'POST' : 'GET',
        headers: {
          authorization: 'Bearer ' + token,
          'x-reading-admin': '1',
          'content-type': 'application/json',
        },
        socket: { remoteAddress: '127.0.0.1' },
      })
      let status = 0,
        data
      const res = {
        writeHead: (code: number) => {
          status = code
        },
        end: (s: string) => {
          data = JSON.parse(s)
        },
      }
      await handle(
        req as unknown as Parameters<typeof handle>[0],
        res as unknown as Parameters<typeof handle>[1],
        () => {},
      )
      return { status, data }
    }
    const changed = structuredClone(seed)
    changed.stories[0].published = false
    expect((await call('admin', changed, 'invalid')).status).toBe(401)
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
    expect((await call('admin', payload, 'bad')).status).toBe(401)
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
