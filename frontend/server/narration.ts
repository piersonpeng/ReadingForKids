import type { AudioCosts } from './audioCosts.ts'
import type { Item } from '../src/catalog.ts'
import { parseBuffer } from 'music-metadata'
import { z } from 'zod'
import { maxAudioBytes, type Voice, type Timing, voicePresetSchema } from '../src/narration.ts'

export async function mp3Duration(bytes: Buffer, joined = false) {
  if (!joined && bytes.length > maxAudioBytes) throw new Error('音频不能超过 16 MiB')
  const result = await parseBuffer(
    bytes,
    { mimeType: 'audio/mpeg' },
    {
      duration: true,
      skipCovers: true,
    },
  ).catch(() => null)
  const format = result?.format
  if (
    !format?.codec?.match(/^MPEG .*Layer 3$/) ||
    !format.duration ||
    !Number.isFinite(format.duration) ||
    format.duration <= 0
  )
    throw new Error('无法读取 MP3，请检查文件格式和时长')
  return format.duration
}

export function paragraphTimes(starts: number[], count: number, duration: number): Timing[] {
  if (!starts.length) return []
  if (
    starts.length !== count ||
    starts.some((v, i) => !Number.isFinite(v) || v < 0 || v >= duration || (i > 0 && v <= starts[i - 1]))
  )
    throw new Error('请按顺序填写每段的起始秒数，且不能超过录音时长')
  return starts.map((start, i) => ({ start, end: starts[i + 1] ?? duration, words: [] }))
}

const stamp = z.object({ time_begin: z.number().nonnegative(), time_end: z.number().positive() })
const subtitles = z.array(
  stamp.extend({
    text: z.string(),
    timestamped_words: z.array(stamp.extend({ word: z.string() })).nullish(),
  }),
)
const letters = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

// Walk the original text in order, so repeated words, punctuation and split
// contractions keep their offsets. Never invent timings for unmatched text.
export function align(pages: string[], raw: unknown, duration: number): Timing[] {
  const parsed = subtitles.safeParse(raw)
  if (!parsed.success) return []
  const segments = parsed.data
  const words = segments.flatMap((s) => (s.timestamped_words ?? []).map((w) => ({ ...w, text: w.word })))
  function match(items: typeof segments, byWord: boolean): Timing[] {
    const spans = items.filter((i) => letters(i.text))
    let index = 0,
      last = 0
    const times: Timing[] = []
    for (const page of pages) {
      const pageWords: Timing['words'] = []
      for (const text of byWord ? page.split(/\s+/) : [page]) {
        const token = letters(text)
        if (!token) continue
        let value = ''
        const start = spans[index]?.time_begin / 1000
        while (value.length < token.length) {
          const part = spans[index++]
          if (
            !part ||
            part.time_begin / 1000 < last - 0.001 ||
            part.time_end <= part.time_begin ||
            part.time_end / 1000 > duration + 0.2
          )
            return []
          value += letters(part.text)
          last = Math.min(part.time_end / 1000, duration)
        }
        if (value !== token || last <= start) return []
        pageWords.push({ text, start, end: last })
      }
      if (!pageWords.length) return []
      times.push({ start: pageWords[0].start, end: last, words: byWord ? pageWords : [] })
    }
    return index === spans.length ? times : []
  }
  const aligned = match(words, true)
  return aligned.length ? aligned : match(segments, false)
}

async function getSubtitles(link: string) {
  const url = new URL(link)
  if (url.protocol !== 'https:') return
  const response = await fetch(url, { signal: AbortSignal.timeout(15000), redirect: 'error' })
  if (response.ok) return response.json()
}

export async function synthesize(
  env: Record<string, string>,
  pages: string[],
  voice: Voice | z.infer<typeof voicePresetSchema>,
  speed: number,
  costs: AudioCosts,
  story: Item,
) {
  const key = env.TTS_API_KEY || env.MINIMAX_API_KEY || env.minimax
  if (!key) throw new Error('请在根目录 .env 配置 TTS_API_KEY 或 MINIMAX_API_KEY 并重启服务')
  const text = pages.join('\n')
  if (text.length >= 10000) throw new Error('生成音频需要少于 10000 个字符，请缩短正文或上传 MP3')
  const model = env.TTS_MODEL || 'speech-2.8-hd'
  const update = costs.begin(story, 'minimax', model)
  const response = await fetch(env.TTS_URL || 'https://api.minimax.cn/v1/t2a_v2', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
    signal: AbortSignal.timeout(180000),
    redirect: 'error',
    body: JSON.stringify({
      model,
      text,
      stream: false,
      output_format: 'hex',
      language_boost: 'English',
      subtitle_enable: true,
      subtitle_type: 'word',
      voice_setting: {
        voice_id:
          voice === 'female'
            ? 'English_Graceful_Lady'
            : voice === 'male'
              ? 'English_Gentle-voiced_man'
              : voice,
        speed,
        vol: 1,
        pitch: 0,
      },
      audio_setting: { sample_rate: 32000, bitrate: 64000, format: 'mp3', channel: 1 },
    }),
  }).catch(() => {
    throw new Error('语音服务连接失败或超时，未自动重试，请先核对调用记录')
  })
  if (!response.ok) throw new Error('语音服务请求失败，HTTP ' + response.status)
  const result = await response.json()
  if (result.base_resp?.status_code !== 0)
    throw new Error(
      'MiniMax 语音合成失败，错误码 ' +
        (result.base_resp?.status_code ?? '未知') +
        '，请检查密钥、模型和余额',
    )
  const count = result.extra_info?.usage_characters
  const metered = Number.isFinite(count) && count >= 0
  update({
    quantity: metered ? count : text.length, basis: metered ? 'provider' : 'text',
    requestId: typeof result.trace_id === 'string' ? result.trace_id : undefined,
  })
  const hex = result.data?.audio
  if (
    typeof hex !== 'string' ||
    !hex ||
    hex.length > maxAudioBytes * 2 ||
    hex.length % 2 ||
    !/^[a-f0-9]+$/i.test(hex)
  )
    throw new Error('语音服务未返回有效的 MP3 或文件超过 16 MiB')
  const bytes = Buffer.from(hex, 'hex')
  const duration = await mp3Duration(bytes)
  const raw = result.data.subtitle_file
    ? await getSubtitles(result.data.subtitle_file).catch(() => undefined)
    : result.data.subtitles
  update({ completed: true })
  return { bytes, duration, times: align(pages, raw, duration) }
}
