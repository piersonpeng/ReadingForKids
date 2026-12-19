// @vitest-environment node
import { Readable } from 'node:stream'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { progressApi } from './progress'
import type { IncomingMessage, ServerResponse } from 'node:http'

test('account IDs isolate saved records and late writes cannot undo a completion', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'reader-sync-'))
  try {
    async function request(userId = '11111111-1111-4111-8111-111111111111', lastPage?: number, finished = false) {
      const record = { lastPage, finished, lastOpenedAt: 100 }
      const req = Object.assign(
        Readable.from(lastPage === undefined ? [] : [JSON.stringify({ stories: { test: record } })]),
        {
          headers: { 'x-reading-progress': '1' },
          method: lastPage === undefined ? 'GET' : 'POST',
        },
      )
      let data,
        status = 0
      const res = {
        writeHead: (s: number) => {
          status = s
        },
        end: (s: string) => {
          data = JSON.parse(s)
        },
      }
      await progressApi(req as unknown as IncomingMessage, res as unknown as ServerResponse, dir, userId)
      return { status, data }
    }
    const user = '11111111-1111-4111-8111-111111111111'
    await request(user, 3, true)
    await request(user, 1)
    expect((await request(user)).data).toMatchObject({
      stories: { test: { lastPage: 3, finished: true } },
    })
    expect((await request('22222222-2222-4222-8222-222222222222')).data).toEqual({ stories: {} })
    expect((await request(user, -1)).status).toBe(400)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('first signed-in sync migrates the old anonymous-cookie progress exactly once', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'reader-legacy-'))
  try {
    const guestId = '33333333-3333-4333-8333-333333333333'
    const userId = '44444444-4444-4444-8444-444444444444'
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, guestId + '.json'), JSON.stringify({ stories: { banana: { lastPage: 4, finished: true, lastOpenedAt: 200 } } }))
    const req = Object.assign(Readable.from([]), {
      headers: { 'x-reading-progress': '1', cookie: 'reading_id=' + guestId },
      method: 'GET',
    })
    let data: unknown
    let cookie = ''
    const res = {
      writeHead: () => {},
      end: (value: string) => { data = JSON.parse(value) },
      setHeader: (_key: string, value: string) => { cookie = value },
    }
    await progressApi(req as unknown as IncomingMessage, res as unknown as ServerResponse, dir, userId)
    expect(data).toMatchObject({ stories: { banana: { lastPage: 4, finished: true } } })
    expect(cookie).toContain('Max-Age=0')
    const account = JSON.parse(readFileSync(join(dir, userId + '.json'), 'utf8'))
    expect(account.stories.banana.finished).toBe(true)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
