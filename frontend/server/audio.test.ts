// @vitest-environment node
import { afterEach, expect, test, vi } from 'vitest'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Readable, Writable } from 'node:stream'
import { finished } from 'node:stream/promises'
import { api } from './api'
import { seed, type Catalog } from '../src/catalog'
import { align, paragraphTimes } from './narration'

const mp3 = readFileSync('../sample-content/audio/graceful-lady/page-03.mp3')
const dir = () => mkdtempSync(join(tmpdir(), 'reading-audio-'))
const dirs: string[] = []
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
  vi.unstubAllGlobals()
})

function setup() {
  const folder = dir()
  dirs.push(folder)
  const file = join(folder, 'catalog.json')
  const env = { ADMIN_TOKEN: 'test', TTS_API_KEY: 'server-key' }
  const app = api(env, file)
  async function call(path: string, body?: unknown, admin = true, range?: string, server = app) {
    const req = Object.assign(
      Readable.from(body ? [Buffer.isBuffer(body) ? body : JSON.stringify(body)] : []),
      {
        url: '/api/' + path,
        method: body ? 'POST' : 'GET',
        headers: {
          'content-type': Buffer.isBuffer(body) ? 'audio/mpeg' : 'application/json',
          ...(admin ? { 'x-reading-admin': '1', authorization: 'Bearer test' } : {}),
          range,
        },
        socket: { remoteAddress: '127.0.0.1' },
      },
    )
    const buffers: Buffer[] = []
    const headers: Record<string, string> = {}
    const res = Object.assign(
      new Writable({
        write(chunk, _encoding, cb) {
          buffers.push(chunk)
          cb()
        },
      }),
      {
        statusCode: 200,
        setHeader(k: string, v: string) {
          headers[k] = String(v)
        },
        writeHead(status: number) {
          this.statusCode = status
        },
      },
    )
    await server(
      req as unknown as Parameters<typeof app>[0],
      res as unknown as Parameters<typeof app>[1],
      () => {},
    )
    await finished(res)
    const bytes = Buffer.concat(buffers)
    return { status: res.statusCode, headers, bytes, json: () => JSON.parse(bytes.toString()) }
  }
  return { call, folder, reload: () => api(env, file) }
}
const upload = 'audio/upload?storyId=banana&voice=female&revision='
const generate = { storyId: 'banana', revision: 1, voice: 'male', speed: 0.85 }
const draft = {
  ...seed,
  stories: [
    { ...seed.stories.find((s) => s.id === 'banana')!, pages: ['Hi.', 'Hi!'], published: false },
  ],
}
const subtitle = [
  {
    text: 'Hi. Hi!',
    time_begin: 0,
    time_end: 2200,
    timestamped_words: [
      { word: 'Hi', time_begin: 200, time_end: 900 },
      { word: 'Hi', time_begin: 1400, time_end: 2200 },
    ],
  },
]

test('audio is authenticated, remains private on drafts, supports seeking after publish and cleans up on changes', async () => {
  const { call, folder, reload } = setup()
  expect((await call(upload + 0, mp3, false)).status).toBe(403)
  expect((await call('admin', draft)).status).toBe(200)
  expect((await call(upload + 0, mp3)).status).toBe(409)
  expect((await call(upload + 1, Buffer.from('invalid'))).status).toBe(400)
  expect((await call(upload + '1&start=0', mp3)).status).toBe(400)
  const saved = (await call(upload + '1&start=0&start=2.5', mp3)).json() as Catalog
  const track = saved.stories[0].tracks![0]
  expect(track).toMatchObject({ timing: 'paragraph', bytes: mp3.length, source: 'upload' })
  const path = 'audio/' + track.id
  expect((await call(path + '.mp3', undefined, false)).status).toBe(404)
  expect((await call(path + '.json', undefined, false)).status).toBe(404)
  expect((await call(path + '.mp3')).bytes.equals(mp3)).toBe(true)
  saved.stories[0].published = true
  saved.stories[0].tracks = undefined
  const publicData = (await call('admin', saved)).json() as Catalog
  expect(publicData.stories[0].tracks).toEqual([track])
  expect((await call(path + '.json', undefined, false)).json()[1].start).toBe(2.5)
  const range = await call(path + '.mp3', undefined, false, 'bytes=10-19', reload())
  expect(range.status).toBe(206)
  expect(range.headers['Content-Range']).toBe('bytes 10-19/' + mp3.length)
  expect(range.bytes.equals(mp3.subarray(10, 20))).toBe(true)
  expect((await call(path + '.mp3', undefined, false, 'bytes=-6')).bytes.equals(mp3.subarray(-6))).toBe(
    true,
  )
  expect((await call(path + '.mp3', undefined, false, 'bytes=9999999-')).status).toBe(416)
  publicData.stories[0].pages = ['Changed.']
  expect((await call('admin', publicData)).json().stories[0].tracks).toBeUndefined()
  expect((await call(path + '.mp3')).status).toBe(404)
  expect(readdirSync(join(folder, 'audio'))).toEqual([])
})

test('generation uses saved text, stores real word offsets, and keeps both voices across failures', async () => {
  const { call, folder } = setup()
  await call('admin', draft)
  const provider = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        base_resp: { status_code: 0 },
        data: {
          audio: mp3.toString('hex'),
          subtitle_file: 'https://example.invalid/subtitles',
        },
      }),
    )
    .mockResolvedValueOnce(Response.json(subtitle))
    .mockResolvedValueOnce(Response.json({ base_resp: { status_code: 1008 } }))
  vi.stubGlobal('fetch', provider)
  expect((await call('audio/generate', generate, false)).status).toBe(403)
  expect((await call('audio/generate', { ...generate, speed: 4 })).status).toBe(400)
  expect(provider).not.toHaveBeenCalled()
  const saved = (await call('audio/generate', generate)).json()
  const track = saved.stories[0].tracks[0]
  expect(track).toMatchObject({ voice: 'male', speed: 0.85, timing: 'word' })
  expect(JSON.parse(provider.mock.calls[0][1].body)).toMatchObject({
    text: 'Hi.\nHi!',
    subtitle_type: 'word',
    audio_setting: { bitrate: 64000 },
    voice_setting: { speed: 0.85 },
  })
  expect(provider.mock.calls[1][1].headers).toBeUndefined()
  expect((await call('audio/' + track.id + '.json')).json()[1].words[0]).toEqual({
    text: 'Hi!',
    start: 1.4,
    end: 2.2,
  })
  const two = (await call(upload + 2, mp3)).json()
  expect(two.stories[0].tracks).toHaveLength(2)
  expect(two.stories[0].tracks[1].timing).toBe('none')
  expect((await call('audio/generate', { ...generate, revision: 3 })).status).toBe(400)
  expect(provider).toHaveBeenCalledTimes(3)
  expect((await call('admin')).json()).toEqual(two)
  expect(
    (await call('audio/delete', { ...generate, revision: 3 })).json().stories[0].tracks,
  ).toHaveLength(1)
  expect(readdirSync(join(folder, 'audio'))).toHaveLength(2)
  const replaced = (await call(upload + 4, mp3)).json()
  expect(replaced.stories[0].tracks[0].id).not.toBe(two.stories[0].tracks[1].id)
  expect(readdirSync(join(folder, 'audio'))).toHaveLength(2)
  await call('admin', { ...replaced, stories: [] })
  expect(readdirSync(join(folder, 'audio'))).toEqual([])
})

test('an in-flight request excludes duplicate charges and cannot overwrite newer text', async () => {
  const { call } = setup()
  await call('admin', draft)
  let resolve!: (r: Response) => void
  const pending = new Promise<Response>((done) => {
    resolve = done
  })
  const provider = vi.fn(() => pending)
  vi.stubGlobal('fetch', provider)
  const task = call('audio/generate', generate)
  await vi.waitFor(() => expect(provider).toHaveBeenCalledOnce())
  expect((await call('audio/generate', generate)).status).toBe(409)
  await call('admin', { ...seed, revision: 1 })
  resolve(Response.json({ base_resp: { status_code: 0 }, data: { audio: mp3.toString('hex') } }))
  expect((await task).status).toBe(409)
  expect((await call('admin')).json().revision).toBe(2)
})

test('misaligned captions do not invent word offsets, valid sentence times still work', () => {
  expect(align(['Hi', 'Bye'], subtitle, 5)).toEqual([])
  expect(align(['Hi. Hi!'], [{ ...subtitle[0], timestamped_words: null }], 5)).toEqual([
    { start: 0, end: 2.2, words: [] },
  ])
  expect(align(['Hi.', 'Hi!'], subtitle, 1)).toEqual([])
  expect(() => paragraphTimes([0, 2, 2], 3, 4)).toThrow()
})
