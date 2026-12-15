import { randomUUID } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { z } from 'zod'
import { maxAudioBytes, voiceSchema, type Track } from '../src/narration.ts'
import type { Catalog, Item } from '../src/catalog.ts'
import { mp3Duration, paragraphTimes, synthesize } from './narration.ts'

type Send = (status: number, body: unknown) => void
const options = z.object({
  storyId: z.string(),
  revision: z.number().int().nonnegative(),
  voice: voiceSchema,
  speed: z.number().min(0.5).max(2).default(0.9),
  starts: z.array(z.number()).max(100).default([]),
})
function removeFiles(dir: string, id: string) {
  for (const ext of ['mp3', 'json']) {
    const file = join(dir, id + '.' + ext)
    try {
      if (existsSync(file)) unlinkSync(file)
    } catch {
      console.warn('清理旧音频失败', id)
    }
  }
}

// Only the audio endpoints may attach a file. A catalog save may change
// metadata, but it must never move a recording between stories.
export function preserveTracks(previous: Catalog, next: Catalog) {
  const old = new Map(previous.stories.map((s) => [s.id, s]))
  for (const item of next.stories) {
    const original = old.get(item.id)
    if (original?.tracks && JSON.stringify(original.pages) === JSON.stringify(item.pages))
      item.tracks = original.tracks
    else delete item.tracks
  }
}

export function cleanTracks(dir: string, previous: Catalog, next: Catalog) {
  const keep = new Set(next.stories.flatMap((s) => s.tracks?.map((t) => t.id) ?? []))
  for (const s of previous.stories)
    for (const t of s.tracks ?? []) if (!keep.has(t.id)) removeFiles(dir, t.id)
}

export function serveAudio(
  req: IncomingMessage,
  res: ServerResponse,
  dir: string,
  path: string,
  data: Catalog,
  admin: boolean,
  send: Send,
) {
  const match = /^\/api\/audio\/([a-f0-9-]{36})\.(mp3|json)$/.exec(path)
  const owner = match && data.stories.find((s) => s.tracks?.some((t) => t.id === match[1]))
  if (!match || !owner || (!owner.published && !admin)) return send(404, { error: '找不到录音' })
  const track = owner.tracks!.find((t) => t.id === match[1])!
  const json = match[2] === 'json'
  const file = join(dir, track.id + '.' + match[2])
  if (!existsSync(file)) return send(404, { error: '找不到录音文件' })
  res.setHeader('Content-Type', json ? 'application/json' : 'audio/mpeg')
  res.setHeader('Cache-Control', owner.published ? 'private, no-cache' : 'private, no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  let start = 0,
    end = track.bytes - 1
  if (!json) {
    res.setHeader('Accept-Ranges', 'bytes')
    const range = req.headers.range
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range)
      if (m?.[1]) {
        start = Number(m[1])
        if (m[2]) end = Math.min(end, Number(m[2]))
      } else start = Math.max(0, track.bytes - Number(m?.[2]))
      if (!m || start > end) {
        res.writeHead(416, { 'Content-Range': 'bytes */' + track.bytes })
        return res.end()
      }
      res.statusCode = 206
      res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + track.bytes)
    }
    res.setHeader('Content-Length', end - start + 1)
  }
  if (req.method === 'HEAD') return res.end()
  const stream = createReadStream(file, json ? {} : { start, end })
  stream.on('error', () => res.destroy())
  res.on('close', () => stream.destroy())
  stream.pipe(res)
}

async function uploadedAudio(bytes: Buffer, starts: number[], count: number) {
  const duration = await mp3Duration(bytes)
  return { bytes, duration, times: paragraphTimes(starts, count, duration) }
}

export function audioWriter(
  dir: string,
  env: Record<string, string>,
  read: () => Catalog,
  commit: (prev: Catalog, next: Catalog) => void,
) {
  let busy = false
  return async (req: IncomingMessage, path: string, send: Send) => {
    if (busy) return send(409, { error: '正在处理另一条录音，请稍后再试' })
    busy = true
    try {
      const upload = path === '/api/audio/upload'
      const mime = req.headers['content-type']?.split(';')[0]
      if (mime !== (upload ? 'audio/mpeg' : 'application/json'))
        return send(415, { error: '请检查请求格式' })
      const chunks: Buffer[] = []
      let size = 0
      for await (const chunk of req) {
        const bytes = Buffer.from(chunk)
        size += bytes.length
        if (size > (upload ? maxAudioBytes : 8192))
          return send(413, { error: '音频最大 16 MiB，参数最大 8 KiB' })
        chunks.push(bytes)
      }
      const body = Buffer.concat(chunks)
      const params = new URL(req.url!, 'http://localhost').searchParams
      const input = options.safeParse(
        upload
          ? {
              storyId: params.get('storyId'),
              voice: params.get('voice'),
              revision: params.has('revision') ? Number(params.get('revision')) : undefined,
              starts: params.getAll('start').map(Number),
            }
          : JSON.parse(body.toString()),
      )
      if (!input.success) return send(400, { error: '请检查故事、音色、语速和时间轴' })
      const { storyId, revision, voice, speed, starts } = input.data
      const data = read()
      if (data.revision !== revision) return send(409, { error: '内容已更新，请刷新后重试' })
      const story = data.stories.find((s) => s.id === storyId)
      if (!story) return send(404, { error: '请先保存故事' })
      const tracks = story.tracks?.filter((t) => t.voice !== voice) ?? []
      function save(item: Item, tracks: Track[], current: Catalog) {
        const updated = { ...item, tracks }
        const next = {
          ...current,
          revision: current.revision + 1,
          stories: current.stories.map((s) => (s.id === storyId ? updated : s)),
        }
        commit(current, next)
        return next
      }
      if (path === '/api/audio/delete') {
        if (!story.tracks || tracks.length === story.tracks.length)
          return send(404, { error: '找不到录音' })
        return send(200, save(story, tracks, data))
      }
      const { bytes, duration, times } = upload
        ? await uploadedAudio(body, starts, story.pages.length)
        : await synthesize(env, story.pages, voice, speed)
      const current = read()
      const item = current.stories.find((s) => s.id === storyId)
      if (
        !item ||
        item.published !== story.published ||
        JSON.stringify(item.tracks) !== JSON.stringify(story.tracks) ||
        JSON.stringify(item.pages) !== JSON.stringify(story.pages)
      )
        return send(409, { error: '故事状态已变更，本次录音未保存，请刷新后核对' })
      const track: Track = {
        id: randomUUID(),
        voice,
        bytes: bytes.length,
        duration,
        source: upload ? 'upload' : 'minimax',
        speed: upload ? undefined : speed,
        timing: times.length ? (times[0].words.length ? 'word' : 'paragraph') : 'none',
      }
      mkdirSync(dir, { recursive: true, mode: 0o700 })
      let next: Catalog
      try {
        writeFileSync(join(dir, track.id + '.mp3'), bytes, { mode: 0o600, flag: 'wx' })
        writeFileSync(join(dir, track.id + '.json'), JSON.stringify(times), { mode: 0o600, flag: 'wx' })
        next = save(item, [...tracks, track], current)
      } catch (e) {
        removeFiles(dir, track.id)
        throw e
      }
      send(200, next)
    } finally {
      busy = false
    }
  }
}
