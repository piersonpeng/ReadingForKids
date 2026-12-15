import { useEffect, useState } from 'react'
import { audioPath, voices, type Voice, type Timing } from '../narration'
import { normaliseWord } from '../content/words'
import type { Story } from '../types'

// Load the selected story only. The shelf never downloads MP3s or timelines.
export function useNarration(original: Story | null) {
  const [voice, setVoice] = useState<Voice>('female')
  const [rate, setRate] = useState(1)
  const [timing, setTiming] = useState<{ id: string; times: Timing[] }>()
  const tracks = original?.tracks ?? []
  const track = tracks.find((t) => t.voice === voice) ?? tracks[0]
  useEffect(() => {
    if (!track || track.timing === 'none') return
    const controller = new AbortController()
    fetch('/api/audio/' + track.id + '.json', { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : []))
      .then((times) => {
        if (!controller.signal.aborted) setTiming({ id: track.id, times })
      })
      .catch(() => {
        if (!controller.signal.aborted) setTiming({ id: track.id, times: [] })
      })
    return () => controller.abort()
  }, [track])
  if (!original || !track) return { story: original, rate: 1, controls: null }
  const url = audioPath(track.id)
  const times = timing?.id === track.id ? timing.times : []
  const extensions = new Set(
    original.words.filter((w) => w.kind === 'extension').map((w) => normaliseWord(w.word)),
  )
  const story: Story = {
    ...original,
    recording: url,
    pages: original.pages.map((page, index) => {
      const timing = times[index]
      return {
        ...page,
        audioUrl: timing ? url : null,
        from: timing?.start,
        to: timing?.end,
        duration: timing ? timing.end - timing.start : null,
        words:
          timing?.words.map((word) => ({
            ...word,
            extension: extensions.has(normaliseWord(word.text)),
          })) ?? [],
      }
    }),
  }
  const controls = (
    <div className="narration-controls">
      {tracks.length === 1 ? (
        <span>{voices[track.voice]}录音</span>
      ) : (
        <select
          aria-label="朗读音色"
          value={track.voice}
          onChange={(e) => setVoice(e.target.value as Voice)}
        >
          {tracks.map((t) => (
            <option key={t.id} value={t.voice}>
              {voices[t.voice]}
            </option>
          ))}
        </select>
      )}
      <select aria-label="播放速度" value={rate} onChange={(e) => setRate(Number(e.target.value))}>
        {[0.75, 1, 1.25].map((n) => (
          <option key={n} value={n}>
            {n} ×
          </option>
        ))}
      </select>
      {times.length === 0 && (
        <small>
          {track.timing !== 'none' && timing?.id !== track.id ? '正在加载时间轴…' : '录音仅用于全文'}
        </small>
      )}
    </div>
  )
  return { story, rate, controls }
}
