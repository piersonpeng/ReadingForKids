// @vitest-environment node
import { afterEach, expect, test, vi } from 'vitest'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Readable, Writable } from 'node:stream'
import { finished } from 'node:stream/promises'
import { api } from './api'
import { seed, type Catalog } from '../src/catalog'
import { prepareDialogue, segmentSpeakers } from '../src/dialogue'
import { totalCost, promptGroups, type Costs } from '../src/audioCosts'
import { align, paragraphTimes } from './narration'

const mp3 = readFileSync('../sample-content/audio/graceful-lady/page-03.mp3')
const dir = () => mkdtempSync(join(tmpdir(), 'reading-audio-'))
const dirs: string[] = []
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true })
  vi.unstubAllGlobals()
})

function setup(settings: Record<string, string> = {}) {
  const folder = dir()
  dirs.push(folder)
  const file = join(folder, 'catalog.json')
  const env = { ADMIN_EMAIL: 'owner@example.com', ADMIN_PASSWORD: 'long-password-for-test', TTS_API_KEY: 'server-key', ...settings }
  const app = api(env, file)
  let cookie = ''
  async function call(path: string, body?: unknown, admin = true, range?: string, server = app) {
    if (admin && !cookie && !path.startsWith('auth/'))
      await call('auth/login', { email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD }, false, undefined, server)
    const req = Object.assign(
      Readable.from(body ? [Buffer.isBuffer(body) ? body : JSON.stringify(body)] : []),
      {
        url: '/api/' + path,
        method: body ? 'POST' : 'GET',
        headers: {
          'content-type': Buffer.isBuffer(body) ? 'audio/mpeg' : 'application/json',
          ...(admin ? { 'x-reading-admin': '1' } : {}),
          ...(cookie ? { cookie } : {}),
          origin: 'http://localhost',
          host: 'localhost',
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
          if (k.toLowerCase() === 'set-cookie') cookie = String(v).split(';')[0]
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

test('multi-speaker generation synthesizes each assigned paragraph with its selected child-friendly voice', async () => {
  const { call, folder } = setup()
  await call('admin', draft)
  const subtitles = (text: string) => [{
    text,
    time_begin: 0,
    time_end: 900,
    timestamped_words: [{ word: text.replace(/[.!?]/g, ''), time_begin: 100, time_end: 900 }],
  }]
  const provider = vi.fn()
    .mockResolvedValueOnce(Response.json({ base_resp: { status_code: 0 }, data: { audio: mp3.toString('hex'), subtitles: subtitles('Hi.') } }))
    .mockResolvedValueOnce(Response.json({ base_resp: { status_code: 0 }, data: { audio: mp3.toString('hex'), subtitles: subtitles('Hi!') } }))
  vi.stubGlobal('fetch', provider)
  const result = await call('audio/multi-generate', {
    storyId: 'banana',
    revision: 1,
    speed: 0.9,
    speakers: [
      { id: 'narrator', name: '旁白', voiceId: 'Sweet_Girl' },
      { id: 'rabbit', name: '小兔', voiceId: 'Cute_Elf' },
    ],
    assignments: ['narrator', 'rabbit'],
  })
  expect(result.status).toBe(200)
  const catalog = result.json() as Catalog
  const track = catalog.stories[0].tracks!.find((t) => t.voice === 'ensemble')!
  expect(track.segments).toHaveLength(2)
  expect(track.segments?.flatMap(segmentSpeakers).map((s) => s.name)).toEqual(['旁白', '小兔'])
  expect(track.segments?.flatMap(segmentSpeakers).map((s) => s.voiceId)).toEqual(['Sweet_Girl', 'Cute_Elf'])
  expect(provider).toHaveBeenCalledTimes(2)
  expect(JSON.parse(provider.mock.calls[0][1].body).voice_setting.voice_id).toBe('Sweet_Girl')
  expect(JSON.parse(provider.mock.calls[1][1].body).voice_setting.voice_id).toBe('Cute_Elf')
  expect((await call('audio/' + track.segments![1].id + '.mp3')).bytes.equals(mp3)).toBe(true)
  expect((await call('audio/' + track.segments![1].id + '.json')).json()).toHaveLength(1)
  expect(readdirSync(join(folder, 'audio'))).toHaveLength(4)
  const removed = await call('audio/delete', { storyId: 'banana', revision: catalog.revision, voice: 'ensemble' })
  expect(removed.status).toBe(200)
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

test('mixed voices produce one seekable page, with word offsets and reusable casting, even after a failed replacement', async () => {
  const { call, folder, reload } = setup()
  const pages = ['"Of course," Mia said. "How many new books do you have?"']
  await call('admin', { ...draft, stories: [{ ...draft.stories[0], pages }] })
  const request = {
    storyId: 'banana', revision: 1,
    speakers: [
      { id: 'narrator', name: '旁白', voiceId: 'English_Graceful_Lady' },
      { id: 'mia', name: 'Mia', voiceId: 'Cute_Elf' },
    ],
    assignments: [['mia', 'narrator', 'mia']],
  }
  const provider = vi.fn(async (_url, init) => {
    const { text } = JSON.parse(init.body) as { text: string }
    return Response.json({
      base_resp: { status_code: 0 },
      data: {
        audio: mp3.toString('hex'),
        subtitles: [{
          text, time_begin: 0, time_end: 3000,
          timestamped_words: text.split(' ').map((word, i) => ({
            word, time_begin: 100 + i * 300, time_end: 300 + i * 300,
          })),
        }],
      },
    })
  })
  vi.stubGlobal('fetch', provider)
  const path = 'audio/multi-generate'
  for (const assignments of [[['mia', 'narrator']], [['mia', 'narrator', 'unknown']]]) {
    expect((await call(path, { ...request, assignments })).status).toBe(400)
  }
  expect(provider).not.toHaveBeenCalled()
  const result = await call(path, request)
  expect(result.status, result.bytes.toString().slice(0, 150)).toBe(200)
  expect(provider.mock.calls.map(([, init]) => {
    const { text, voice_setting } = JSON.parse(init.body)
    return [text, voice_setting.voice_id]
  })).toEqual([
    ['"Of course,"', 'Cute_Elf'],
    ['Mia said.', 'English_Graceful_Lady'],
    ['"How many new books do you have?"', 'Cute_Elf'],
  ])
  const saved = (await call('admin', undefined, true, undefined, reload())).json() as Catalog
  const track = saved.stories[0].tracks![0]
  expect(track.segments).toHaveLength(1)
  expect(prepareDialogue(pages, track.segments).assignments).toEqual(request.assignments)
  const segment = track.segments![0]
  const file = 'audio/' + segment.id
  const audio = await call(file + '.mp3')
  expect(audio.bytes.length).toBe(segment.bytes)
  expect(segment.timing).toBe('word')
  const [timing] = (await call(file + '.json')).json()
  expect(timing.words.map((w: { text: string }) => w.text).join(' ')).toBe(pages[0])
  expect(timing.words[0].start).toBe(0.1)
  expect(Math.abs(timing.words[2].start - (segment.duration / 3 + 0.1))).toBeLessThan(0.1)
  expect(Math.abs(timing.words[4].start - (2 * segment.duration / 3 + 0.1))).toBeLessThan(0.1)
  expect(timing.end).toBeLessThanOrEqual(segment.duration)
  provider.mockResolvedValueOnce(Response.json({
    base_resp: { status_code: 0 }, data: { audio: mp3.toString('hex') },
  })).mockRejectedValueOnce(new Error('offline'))
  expect((await call(path, { ...request, revision: saved.revision })).status).toBe(400)
  expect((await call('admin')).json()).toEqual(saved)
  expect((await call(file + '.mp3')).bytes.equals(audio.bytes)).toBe(true)
  expect(readdirSync(join(folder, 'audio'))).toHaveLength(2)
})

test('Doubao quotes require confirmation, store exact usage and reuse cached audio after reload and removal', async () => {
  const { call, reload } = setup({ ARK_API_KEY: 'ark-key' })
  const provider = vi.fn()
    .mockResolvedValueOnce(Response.json({
      id: 'req-1',
      content: {
        audios: [{ url: 'https://example.invalid/story' }],
        subtitles: [
          { format: 'jsonl', url: 'https://example.invalid/times.jsonl' },
          { format: 'srt', url: 'https://example.invalid/times.srt' },
        ],
      },
      usage: { duration_ms: 61500 },
    }))
    .mockResolvedValueOnce(new Response(mp3))
    .mockResolvedValueOnce(new Response('' +
      '{"text":"H","time_begin":0,"time_end":300}\n' +
      '{"text":"i","time_begin":300,"time_end":600}\n' +
      '{"text":".","time_begin":600,"time_end":700}\n' +
      '{"text":"H","time_begin":1100,"time_end":1400}\n' +
      '{"text":"i","time_begin":1400,"time_end":1700}\n' +
      '{"text":"!","time_begin":1700,"time_end":1800}'))
  vi.stubGlobal('fetch', provider)
  await call('admin', draft)
  const request = { storyId: 'banana', revision: 1, prompts: ['轻声问候。Hi. Hi!'] }
  expect((await call('audio/draft', request, false)).status).toBe(403)
  expect((await call('audio/draft', request)).status).toBe(200)
  expect((await call('audio/costs', undefined, false)).status).toBe(403)
  expect((await call('audio/costs', undefined, true, undefined, reload())).json().drafts[0].prompts).toEqual(request.prompts)
  expect((await call('audio/quote', { ...request, prompts: ['a'.repeat(10001)] })).status).toBe(400)
  const quote = (await call('audio/quote', request)).json()
  expect(quote).toMatchObject({ calls: 1, seconds: 2, amount: 2 / 60 })
  const paid = { ...request, confirmed: true, quote: quote.quote }
  expect((await call('audio/doubao', { ...paid, confirmed: false })).status).toBe(409)
  expect((await call('audio/doubao', { ...paid, prompts: ['changed'] })).status).toBe(409)
  expect(provider).not.toHaveBeenCalled()
  const saved = (await call('audio/doubao', paid)).json() as Catalog
  const track = saved.stories[0].tracks![0]
  expect(track).toMatchObject({ voice: 'doubao', timing: 'word', source: 'doubao' })
  expect(JSON.parse(provider.mock.calls[0][1].body).content).toEqual([{ type: 'text', text: request.prompts[0] }])
  expect(JSON.parse(provider.mock.calls[0][1].body).include).toEqual(['subtitles.jsonl', 'subtitles.srt'])
  expect(provider.mock.calls[1][1].headers).toBeUndefined()
  expect((await call('audio/' + track.id + '.json')).json()).toEqual([
    { start: 0, end: 0.6, words: [{ text: 'Hi.', start: 0, end: 0.6 }] },
    { start: 1.1, end: 1.7, words: [{ text: 'Hi!', start: 1.1, end: 1.7 }] },
  ])
  saved.stories[0].published = true
  const published = (await call('admin', saved)).json()
  expect((await call('library')).json()).not.toHaveProperty('costs')
  expect((await call('library')).bytes.toString()).not.toContain('轻声问候')
  for (let i = 0; i < 3; i++)
    expect((await call('audio/' + track.id + '.mp3', undefined, false)).bytes.equals(mp3)).toBe(true)
  const removed = (await call('audio/delete', { ...request, voice: 'doubao', revision: published.revision })).json()
  const again = { ...request, revision: removed.revision }
  const free = (await call('audio/quote', again, true, undefined, reload())).json()
  expect(free).toMatchObject({ calls: 0, seconds: 0, amount: 0 })
  const restored = (await call('audio/doubao', { ...again, quote: free.quote, confirmed: true })).json()
  expect(restored.stories[0].tracks[0].bytes).toBe(mp3.length)
  expect(provider).toHaveBeenCalledTimes(3)
  const costs = (await call('audio/costs')).json() as Costs
  expect(costs.entries).toHaveLength(1)
  expect(costs.entries[0]).toMatchObject({ quantity: 61500, requestId: 'req-1', completed: true, basis: 'provider' })
  expect(totalCost(costs.entries).sum).toBe(1.025)
  const correction = { revision: restored.revision, id: costs.entries[0].id, actual: 0.81 }
  expect((await call('audio/reconcile', { ...correction, actual: -1 })).status).toBe(400)
  expect((await call('audio/reconcile', correction)).status).toBe(200)
  await call('admin', { ...restored, stories: [] })
  const ledger = (await call('audio/costs', undefined, true, undefined, reload())).json()
  expect(totalCost(ledger.entries)).toEqual({ actual: 0.81, calculated: 0, sum: 0.81, unknown: 0 })
  expect(ledger.drafts).toEqual([])
})

test('a partial long story only re-quotes missing work and keeps the failed call for reconciliation', async () => {
  const { call } = setup({ ARK_API_KEY: 'ark-key' })
  const pages = Array.from({ length: 5 }, (_, i) => 'Hello '.repeat(95) + i)
  const groups = promptGroups(pages)
  expect(groups).toHaveLength(2)
  expect(groups.flatMap((group) => group.pages)).toEqual(pages)
  await call('admin', { ...draft, stories: [{ ...draft.stories[0], pages }] })
  const input = { storyId: 'banana', revision: 1, prompts: groups.map((g) => g.prompt) }
  const provider = vi.fn()
    .mockResolvedValueOnce(Response.json({ content: { audios: [{ url: 'https://example.invalid/story' }] } }))
    .mockResolvedValueOnce(new Response(mp3))
    .mockRejectedValueOnce(new Error('timeout'))
  vi.stubGlobal('fetch', provider)
  const quote = (await call('audio/quote', input)).json()
  expect(quote.calls).toBe(2)
  expect((await call('audio/doubao', { ...input, quote: quote.quote, confirmed: true })).status).toBe(400)
  const partial = (await call('audio/quote', input)).json()
  expect(partial.calls).toBe(1)
  expect(partial.seconds).toBe(groups[1].seconds)
  expect((await call('audio/doubao', { ...input, quote: quote.quote, confirmed: true })).status).toBe(409)
  const costs = (await call('audio/costs')).json() as Costs
  expect(costs.entries).toHaveLength(2)
  expect(costs.entries[1].basis).toBe('file')
  expect(totalCost(costs.entries).unknown).toBe(1)
  expect((await call('admin')).json().revision).toBe(1)
  provider.mockResolvedValueOnce(Response.json({ content: { audios: [{ url: 'https://example.invalid/story' }] } }))
    .mockResolvedValueOnce(new Response(mp3))
  const saved = (await call('audio/doubao', { ...input, quote: partial.quote, confirmed: true })).json()
  expect(saved.stories[0].tracks[0].duration).toBeGreaterThan(1.9 * costs.entries[1].quantity! / 1000)
})

test('MiniMax uses metered characters and preserves costs of successful parts on failure', async () => {
  const { call } = setup({ MINIMAX_YUAN_PER_10K_CHARS: '4' })
  await call('admin', draft)
  vi.stubGlobal('fetch', vi.fn()
    .mockResolvedValueOnce(Response.json({
      base_resp: { status_code: 0 }, data: { audio: mp3.toString('hex') }, extra_info: { usage_characters: 123 },
    }))
    .mockRejectedValueOnce(new Error('timeout')))
  await call('audio/multi-generate', {
    storyId: 'banana', revision: 1,
    speakers: [{ id: 'a', voiceId: 'Sweet_Girl', name: 'A' }, { id: 'b', voiceId: 'Cute_Elf', name: 'B' }],
    assignments: ['a', 'b'],
  })
  const costs = (await call('audio/costs')).json() as Costs
  expect(totalCost(costs.entries)).toMatchObject({ unknown: 1, sum: 0.0492 })
})

test('rate changes invalidate stale quotes and do not reprice past calls', async () => {
  const { call, reload } = setup({ ARK_API_KEY: 'ark-key' })
  await call('admin', draft)
  const input = { revision: 1, storyId: 'banana', prompts: ['Hi. Hi!'] }
  const before = (await call('audio/quote', input)).json()
  const prices = { revision: 1, doubaoRate: 0.8, minimaxRate: 3 }
  expect((await call('audio/prices', prices, false)).status).toBe(403)
  expect((await call('audio/prices', prices)).status).toBe(200)
  const provider = vi.fn().mockResolvedValueOnce(Response.json({
    content: { audios: [{ url: 'https://example.invalid/story' }] },
    usage: { duration_ms: 30000 },
  })).mockResolvedValueOnce(new Response(mp3))
  vi.stubGlobal('fetch', provider)
  expect((await call('audio/doubao', { ...input, quote: before.quote, confirmed: true })).status).toBe(409)
  expect(provider).not.toHaveBeenCalled()
  const after = (await call('audio/quote', input, true, undefined, reload())).json()
  expect(after.amount).toBeCloseTo(before.amount * 0.8)
  expect((await call('audio/doubao', { ...input, quote: after.quote, confirmed: true })).status).toBe(200)
  const updated = (await call('audio/prices', { ...prices, revision: 2, doubaoRate: 2 })).json()
  expect(totalCost(updated.entries).sum).toBe(0.4)
})
