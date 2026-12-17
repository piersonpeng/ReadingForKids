import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { maxAudioBytes, type Timing } from '../src/narration.ts'
import type { Item } from '../src/catalog.ts'
import { digest, type AudioCosts } from './audioCosts.ts'
import { align, mp3Duration } from './narration.ts'

export const doubaoModel = 'doubao-seed-audio-1-5-261128'
const doubaoWatermark = false
export const cacheKey = (story: Item, prompt: string, pages: string[]) =>
  digest([doubaoModel, story.id, pages, prompt, { watermark: doubaoWatermark, subtitles: 'jsonl+srt-v1' }])

async function download(url: unknown, limit: number) {
  if (typeof url !== 'string' || !url.startsWith('https://')) throw new Error('豆包未返回有效下载链接')
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(60000) })
  if (!response.ok || !response.body) throw new Error('豆包文件下载失败')
  const chunks: Buffer[] = []
  let size = 0
  const reader = response.body.getReader()
  while (true) {
    const { value, done } = await reader.read()
    if (done) break
    size += value.length
    if (size > limit) {
      await reader.cancel()
      throw new Error('豆包文件过大')
    }
    chunks.push(Buffer.from(value))
  }
  return Buffer.concat(chunks)
}

export function srtTimes(srt: string, pages: string[], duration: number) {
  function ms(value: string) {
    const [h, m, s, fraction] = value.split(/[:,.]/).map(Number)
    return ((h * 60 + m) * 60 + s) * 1000 + fraction
  }
  const cues = srt.trim().split(/\r?\n\s*\r?\n/).map((block) => {
    const m = block.match(/(\d\d:\d\d:\d\d[.,]\d{3}) --> (\d\d:\d\d:\d\d[.,]\d{3})\s+([\s\S]+)/)
    return m && { text: m[3], time_begin: ms(m[1]), time_end: ms(m[2]) }
  })
  return align(pages, cues, duration)
}

/** Seed-Audio JSONL is character-timed. Convert its records into the common
 * subtitle shape so align() can aggregate the timed characters into words. */
export function jsonlTimes(jsonl: string, pages: string[], duration: number) {
  const records = jsonl
    .split(/\r?\n/)
    .map((line) => {
      try {
        return JSON.parse(line)
      } catch {
        return undefined
      }
    })
    .filter((row) => row && typeof row === 'object')

  const timed: { text: string; time_begin: number; time_end: number }[] = []
  const visit = (value: unknown) => {
    if (Array.isArray(value)) return value.forEach(visit)
    if (!value || typeof value !== 'object') return
    const row = value as Record<string, unknown>
    const text = typeof row.text === 'string' ? row.text : typeof row.word === 'string' ? row.word : undefined
    const begin = row.time_begin ?? row.start_time ?? row.start
    const end = row.time_end ?? row.end_time ?? row.end
    if (text && typeof begin === 'number' && typeof end === 'number') {
      timed.push({ text, time_begin: begin, time_end: end })
      return
    }
    for (const key of ['timestamped_words', 'words', 'sentences', 'items', 'data'])
      if (key in row) visit(row[key])
  }
  records.forEach(visit)
  if (!timed.length) return []
  return align(pages, [{
    text: timed.map((row) => row.text).join(''),
    time_begin: timed[0].time_begin,
    time_end: timed[timed.length - 1].time_end,
    timestamped_words: timed.map(({ text, ...stamp }) => ({ ...stamp, word: text })),
  }], duration)
}

function subtitleUrl(subtitles: unknown, format: string) {
  if (Array.isArray(subtitles)) {
    const row = subtitles.find((value) => {
      if (!value || typeof value !== 'object') return false
      const item = value as Record<string, unknown>
      const label = [item.format, item.type, item.name, item.url]
        .filter((part): part is string => typeof part === 'string')
        .join(' ')
        .toLowerCase()
      return label.includes(format)
    })
    return row && typeof row.url === 'string' ? row.url : undefined
  }
  if (subtitles && typeof subtitles === 'object') {
    const value = (subtitles as Record<string, unknown>)[format]
    if (value && typeof value === 'object' && typeof (value as Record<string, unknown>).url === 'string')
      return (value as Record<string, string>).url
  }
  return undefined
}

export function doubaoCache(dir: string, key: string) {
  const file = join(dir, key)
  return existsSync(file + '.mp3') && existsSync(file + '.json')
}

export async function doubao(
  dir: string, env: Record<string, string>, costs: AudioCosts, story: Item,
  pages: string[], prompt: string, key: string, rate: number,
) {
  const file = join(dir, key)
  if (doubaoCache(dir, key)) {
    const bytes = readFileSync(file + '.mp3')
    const times: Timing[] = JSON.parse(readFileSync(file + '.json', 'utf8'))
    return { bytes, duration: await mp3Duration(bytes), times }
  }
  if (!env.ARK_API_KEY) throw new Error('请在根目录 .env 配置 ARK_API_KEY 并重启服务')
  mkdirSync(dir, { recursive: true, mode: 0o700 })
  const update = costs.begin(story, 'doubao', doubaoModel, rate)
  const response = await fetch('https://ark.cn-beijing.volces.com/api/v3/contents/generations', {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(600000),
    headers: { Authorization: 'Bearer ' + env.ARK_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: doubaoModel, content: [{ type: 'text', text: prompt }],
      output_format: 'mp3', audio_config: { sample_rate: 32000 },
      // The provider's audible rhythm marker is appended at the end when
      // watermark is true, which sounds like unwanted tail noise in narration.
      watermark: doubaoWatermark,
      include: ['subtitles.jsonl', 'subtitles.srt'],
    }),
  }).catch(() => { throw new Error('豆包请求失败或超时，未自动重试，请先核对账单') })
  if (!response.ok) throw new Error('豆包合成失败，HTTP ' + response.status + '，请核对调用记录')
  const result = await response.json()
  const quantity = result.usage?.duration_ms
  const metered = Number.isFinite(quantity) && quantity > 0
  const requestId = response.headers.get('x-request-id') || result.id
  update({
    requestId: typeof requestId === 'string' ? requestId : undefined,
    ...(metered ? { quantity, basis: 'provider' } : {}),
  })
  const audios = result.content?.audios
  const audio = Array.isArray(audios) ? audios[0] : audios
  const bytes = await download(audio?.url, maxAudioBytes)
  const duration = await mp3Duration(bytes)
  if (!metered) update({ quantity: Math.round(duration * 1000), basis: 'file' })
  const subtitles = result.content?.subtitles
  let times: Timing[] = []
  const jsonlUrl = subtitleUrl(subtitles, 'jsonl')
  if (jsonlUrl) {
    times = await download(jsonlUrl, 4 * 1024 * 1024)
      .then((data) => jsonlTimes(data.toString(), pages, duration))
      .catch(() => [])
  }
  const srtUrl = subtitleUrl(subtitles, 'srt')
  if (!times.length && srtUrl) {
    times = await download(srtUrl, 2 * 1024 * 1024)
      .then((data) => srtTimes(data.toString(), pages, duration))
      .catch(() => [])
  }
  for (const [suffix, data] of [['.mp3', bytes], ['.json', JSON.stringify(times)]] as const) {
    const temp = file + randomUUID()
    writeFileSync(temp, data, { mode: 0o600 })
    renameSync(temp, file + suffix)
  }
  update({ completed: true })
  return { bytes, duration, times }
}
