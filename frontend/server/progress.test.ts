// @vitest-environment node
import { Readable } from 'node:stream'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { progressApi } from './progress'
import type { IncomingMessage, ServerResponse } from 'node:http'

test('reader cookies isolate saved records and late writes cannot undo a completion', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'reader-sync-'))
  try {
    async function request(cookie = '', lastPage?: number, finished = false) {
      const record = { lastPage, finished, lastOpenedAt: 100 }
      const req = Object.assign(
        Readable.from(lastPage === undefined ? [] : [JSON.stringify({ stories: { test: record } })]),
        {
          headers: { 'x-reading-progress': '1', cookie },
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
        setHeader: (_: string, s: string) => {
          cookie = s.split(';')[0]
        },
      }
      await progressApi(req as unknown as IncomingMessage, res as unknown as ServerResponse, dir)
      return { status, cookie, data }
    }
    const first = await request()
    expect((await request('', 1)).status).toBe(400)
    expect((await request(first.cookie, 3, true)).status).toBe(200)
    await request(first.cookie, 1)
    expect((await request(first.cookie)).data).toMatchObject({
      stories: { test: { lastPage: 3, finished: true } },
    })
    expect((await request()).data).toEqual({ stories: {} })
    expect((await request(first.cookie, -1)).status).toBe(400)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
