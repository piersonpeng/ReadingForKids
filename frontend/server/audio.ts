import { digest, type AudioCosts } from './audioCosts.ts'
import { cacheKey, doubao, doubaoCache } from './doubao.ts'
import { maxPrompt, promptGroups } from '../src/audioCosts.ts'
import { checkEncoder, joinPassages } from './dialogue.ts'
import { splitDialogue } from '../src/dialogue.ts'
import { randomUUID } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { z } from 'zod'
import { maxAudioBytes, voiceSchema, speakerSchema, type Track } from '../src/narration.ts'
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
const multiOptions = z.object({
  storyId: z.string(),
  revision: z.number().int().nonnegative(),
  speed: z.number().min(0.5).max(2).default(0.9),
  speakers: z.array(speakerSchema).min(2).max(12),
  assignments: z.union([
    z.array(speakerSchema.shape.id).min(1).max(100),
    z.array(z.array(speakerSchema.shape.id).min(1).max(600)).min(1).max(100),
  ]),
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
    for (const t of s.tracks ?? [])
      if (!keep.has(t.id)) {
        removeFiles(dir, t.id)
        for (const segment of t.segments ?? []) removeFiles(dir, segment.id)
      }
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
  const owner = match && data.stories.find((s) => s.tracks?.some((t) =>
    t.id === match[1] || t.segments?.some((segment) => segment.id === match[1]),
  ))
  if (!match || !owner || (!owner.published && !admin)) return send(404, { error: '找不到录音' })
  const track = owner.tracks!.find((t) => t.id === match[1])
  const segment = track ? undefined : owner.tracks!.flatMap((t) => t.segments ?? []).find((s) => s.id === match[1])
  const json = match[2] === 'json'
  const file = join(dir, match[1] + '.' + match[2])
  if (!existsSync(file)) return send(404, { error: '找不到录音文件' })
  res.setHeader('Content-Type', json ? 'application/json' : 'audio/mpeg')
  res.setHeader('Cache-Control', owner.published ? 'private, no-cache' : 'private, no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  let start = 0,
    end = (track?.bytes ?? segment!.bytes) - 1
  if (!json) {
    res.setHeader('Accept-Ranges', 'bytes')
    const range = req.headers.range
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(range)
      if (m?.[1]) {
        start = Number(m[1])
        if (m[2]) end = Math.min(end, Number(m[2]))
      } else start = Math.max(0, (track?.bytes ?? segment!.bytes) - Number(m?.[2]))
      if (!m || start > end) {
        res.writeHead(416, { 'Content-Range': 'bytes */' + (track?.bytes ?? segment!.bytes) })
        return res.end()
      }
      res.statusCode = 206
      res.setHeader('Content-Range', 'bytes ' + start + '-' + end + '/' + (track?.bytes ?? segment!.bytes))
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
  costs: AudioCosts,
) {
  let busy = false
  return async (req: IncomingMessage, path: string, send: Send) => {
    if (busy) return send(409, { error: '正在处理另一条录音，请稍后再试' })
    busy = true
    try {
      const upload = path === '/api/audio/upload'
      const multi = path === '/api/audio/multi-generate'
      const seed = ['/api/audio/draft', '/api/audio/quote', '/api/audio/doubao'].includes(path)
      const mime = req.headers['content-type']?.split(';')[0]
      if (mime !== (upload ? 'audio/mpeg' : 'application/json'))
        return send(415, { error: '请检查请求格式' })
      const limit = upload ? maxAudioBytes : multi || seed ? 5 * 1024 * 1024 : 8192
      const chunks: Buffer[] = []
      let size = 0
      for await (const chunk of req) {
        const bytes = Buffer.from(chunk)
        size += bytes.length
        if (size > limit)
          return send(413, { error: multi || seed ? '配音参数最大 5 MiB' : '音频最大 16 MiB，参数最大 8 KiB' })
        chunks.push(bytes)
      }
      const body = Buffer.concat(chunks)
      const params = new URL(req.url!, 'http://localhost').searchParams
      const payload =
        upload
          ? {
              storyId: params.get('storyId'),
              voice: params.get('voice'),
              revision: params.has('revision') ? Number(params.get('revision')) : undefined,
              starts: params.getAll('start').map(Number),
            }
          : JSON.parse(body.toString())
      if (multi) {
        const input = multiOptions.safeParse(payload)
        if (!input.success) return send(400, { error: '请检查故事、角色、音色和语速' })
        const { storyId, revision, speed, speakers, assignments } = input.data
        const data = read()
        if (data.revision !== revision) return send(409, { error: '内容已更新，请刷新后重试' })
        const story = data.stories.find((s) => s.id === storyId)
        if (!story) return send(404, { error: '请先保存故事' })
        if (assignments.length !== story.pages.length) return send(400, { error: '每段故事都需要指定角色' })
        const speakerMap = new Map(speakers.map((speaker) => [speaker.id, speaker]))
        const used = new Set(assignments.flat())
        if (speakerMap.size !== speakers.length || [...used].some((id) => !speakerMap.has(id)))
          return send(400, { error: '角色配置无效，请检查角色名称和片段分配' })
        if (used.size < 2) return send(400, { error: '至少需要两位角色参与配音' })
        if (new Set([...used].map((id) => speakerMap.get(id)!.voiceId)).size < 2)
          return send(400, { error: '至少需要两种不同音色' })

        // Flat assignments are the original one-speaker-per-paragraph API.
        const groups = assignments.map((ids, page) => {
          const text = story.pages[page]
          if (typeof ids === 'string') return [{ text, speaker: speakerMap.get(ids)! }]
          const passages = splitDialogue(text)
          if (passages.length !== ids.length) throw new Error('片段与正文不匹配，请刷新后核对')
          return passages.map((part, i) => ({ text: part.text, speaker: speakerMap.get(ids[i])! }))
        })
        if (groups.some((parts) => parts.length > 1)) await checkEncoder()
        const generated = []
        for (const group of groups) {
          const clips = []
          for (const { text, speaker } of group)
            clips.push(await synthesize(env, [text], speaker.voiceId, speed, costs, story))
          generated.push(await joinPassages(clips))
        }
        const current = read()
        const item = current.stories.find((s) => s.id === storyId)
        if (
          !item ||
          item.published !== story.published ||
          JSON.stringify(item.tracks) !== JSON.stringify(story.tracks) ||
          JSON.stringify(item.pages) !== JSON.stringify(story.pages)
        )
          return send(409, { error: '故事状态已变更，本次录音未保存，请刷新后核对' })
        const segments = generated.map((g, page) => {
          const parts = groups[page].map(({ speaker }) => speaker)
          const first = parts[0]
          return {
            id: randomUUID(), pageStart: page, pageEnd: page + 1,
            ...(typeof assignments[page] === 'string'
              ? { speakerId: first.id, speakerName: first.name, voiceId: first.voiceId }
              : { parts }),
            bytes: g.bytes.length, duration: g.duration,
            timing: (g.times[0]?.words.length ? 'word' : 'paragraph') as Track['timing'],
          }
        })
        const track: Track = {
          id: randomUUID(), voice: 'ensemble', segments,
          source: 'minimax', speed,
          bytes: generated.reduce((sum, g) => sum + g.bytes.length, 0),
          duration: generated.reduce((sum, g) => sum + g.duration, 0),
          timing: segments.every((s) => s.timing === 'word') ? 'word' : 'paragraph',
        }
        const tracks = item.tracks?.filter((t) => t.voice !== 'ensemble') ?? []
        mkdirSync(dir, { recursive: true, mode: 0o700 })
        try {
          generated.forEach((g, i) => {
            writeFileSync(join(dir, segments[i].id + '.mp3'), g.bytes, { mode: 0o600, flag: 'wx' })
            writeFileSync(join(dir, segments[i].id + '.json'), JSON.stringify(g.times), { mode: 0o600, flag: 'wx' })
          })
          const next = {
            ...current,
            revision: current.revision + 1,
            stories: current.stories.map((s) => s.id === storyId ? { ...item, tracks: [...tracks, track] } : s),
          }
          commit(current, next)
          send(200, next)
        } catch (e) {
          for (const segment of segments) removeFiles(dir, segment.id)
          throw e
        }
        return
      }
      const input = options.safeParse(seed ? { ...payload, voice: 'doubao' } : payload)
      if (!input.success) return send(400, { error: '请检查故事、音色、语速和时间轴' })
      const { storyId, revision, voice, speed, starts } = input.data
      if (!seed && (voice === 'ensemble' || voice === 'doubao') && path !== '/api/audio/delete')
        return send(400, { error: '请使用对应的配音接口' })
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
      let recording
      if (seed) {
        const groups = promptGroups(story.pages)
        const parsed = z.array(z.string().trim().min(1).max(maxPrompt)).length(groups.length).safeParse(payload.prompts)
        if (!parsed.success) return send(400, { error: '请核对 Prompt 数量，每段须为 1 至 10000 字符' })
        const prompts = parsed.data
        if (path === '/api/audio/draft') {
          costs.saveDraft(story, prompts)
          return send(200, costs.summary(data))
        }
        const folder = join(dir, 'doubao')
        const jobs = groups.map(({ pages, seconds }, i) => {
          const prompt = prompts[i]
          const key = cacheKey(story, prompt, pages)
          return { pages, seconds, prompt, key, cached: doubaoCache(folder, key) }
        })
        const fresh = [...new Map(jobs.filter((job) => !job.cached).map((job) => [job.key, job])).values()]
        const seconds = fresh.reduce((sum, job) => sum + job.seconds, 0)
        const { doubaoRate } = costs.prices()
        const quote = digest([revision, jobs, doubaoRate])
        if (path === '/api/audio/quote')
          return send(200, { quote, calls: fresh.length, seconds, amount: seconds * doubaoRate / 60 })
        if (payload.confirmed !== true || payload.quote !== quote)
          return send(409, { error: '请重新核对费用并确认生成' })
        if (fresh.length && !env.ARK_API_KEY) return send(400, { error: '请在根目录 .env 配置 ARK_API_KEY 并重启服务' })
        costs.saveDraft(story, prompts)
        if (groups.length > 1) await checkEncoder()
        const clips = []
        for (const job of jobs)
          clips.push(await doubao(folder, env, costs, story, job.pages, job.prompt, job.key, doubaoRate))
        recording = await joinPassages(clips, true)
      } else {
        recording = upload
          ? await uploadedAudio(body, starts, story.pages.length)
          : await synthesize(env, story.pages, voice, speed, costs, story)
      }
      const { bytes, duration, times } = recording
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
        source: upload ? 'upload' : seed ? 'doubao' : 'minimax',
        speed: upload || seed ? undefined : speed,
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
