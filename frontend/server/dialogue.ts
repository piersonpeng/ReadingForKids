import { execFile } from 'node:child_process'
import { appendFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import type { Timing } from '../src/narration.ts'
import { mp3Duration, type synthesize } from './narration.ts'

const run = promisify(execFile)
type Audio = Awaited<ReturnType<typeof synthesize>>

// Check before sending any paid requests, even if the first mixed page comes late.
export async function checkEncoder() {
  const encoders = await run('ffmpeg', ['-hide_banner', '-encoders'], { timeout: 10000 })
    .catch(() => null)
  if (!encoders?.stdout.includes('libmp3lame'))
    throw new Error('拼接录音需要服务器安装支持 libmp3lame 的 FFmpeg')
}

// Measure decoded samples instead of summing MP3 frame durations, which
// may include encoder delay and padding. Encode once per mixed paragraph.
export async function joinPassages(clips: Audio[], wholeStory = false): Promise<Audio> {
  if (clips.length === 1) return clips[0]
  const dir = await mkdtemp(join(tmpdir(), 'reading-dialogue-'))
  const input = join(dir, 'part.mp3')
  const pcm = join(dir, 'page.pcm')
  const output = join(dir, 'page.mp3')
  const raw = ['-f', 's16le', '-ar', '32000', '-ac', '1']
  const flags = ['-nostdin', '-v', 'error']
  const words: Timing['words'] = []
  const paragraphs: Timing[] = []
  let offset = 0
  try {
    for (const clip of clips) {
      await writeFile(input, clip.bytes)
      const { stdout } = await run('ffmpeg', [...flags, '-i', input, ...raw, 'pipe:1'], {
        encoding: 'buffer', maxBuffer: 32 * 1024 * 1024, timeout: 30000,
      })
      if (!stdout.length) throw new Error('空音频')
      await appendFile(pcm, stdout)
      const seconds = stdout.length / (32000 * 2)
      if (wholeStory) {
        for (const t of clip.times)
          paragraphs.push({ start: t.start + offset, end: Math.min(t.end, seconds) + offset, words: [] })
      }
      for (const word of clip.times[0]?.words ?? []) {
        if (word.start < seconds)
          words.push({ text: word.text, start: offset + word.start, end: offset + Math.min(seconds, word.end) })
      }
      offset += seconds
    }
    await run('ffmpeg', [...flags, ...raw, '-i', pcm, '-c:a', 'libmp3lame', '-b:a', '64k', output],
      { timeout: 30000 })
    const bytes = await readFile(output)
    const duration = await mp3Duration(bytes, wholeStory)
    if (wholeStory)
      return { bytes, duration, times: clips.every((clip) => clip.times.length) ? paragraphs : [] }
    const complete = clips.every((clip) => clip.times[0]?.words.length)
      && words.length === clips.reduce((n, clip) => n + clip.times[0].words.length, 0)
    return { bytes, duration, times: [{ start: 0, end: Math.min(offset, duration), words: complete ? words : [] }] }
  } catch {
    throw new Error('录音合并失败，请检查 FFmpeg 和合成音频')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
