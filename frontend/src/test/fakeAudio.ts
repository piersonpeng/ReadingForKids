import type { AudioLike } from '../audio/audioLike'

export interface FakeAudio extends AudioLike {
  /** Moves the playhead. */
  setTime(seconds: number): void
  /** Finishes the clip: the element stops and tells its listeners. */
  finish(): void
}

/**
 * An audio element that behaves like the real one without making any noise,
 * so screens that play audio can be tested in jsdom.
 */
export function createFakeAudio(options?: { failPlay?: boolean }): FakeAudio {
  let listeners: Array<() => void> = []

  const audio: FakeAudio = {
    src: '',
    currentTime: 0,
    paused: true,

    play(): Promise<void> {
      if (options?.failPlay) return Promise.reject(new Error('the browser refused to play'))
      audio.paused = false
      return Promise.resolve()
    },

    pause(): void {
      audio.paused = true
    },

    addEventListener(type: 'ended', listener: () => void): void {
      if (type === 'ended') listeners.push(listener)
    },

    removeEventListener(type: 'ended', listener: () => void): void {
      listeners = listeners.filter((known) => known !== listener)
    },

    setTime(seconds: number): void {
      audio.currentTime = seconds
    },

    finish(): void {
      audio.paused = true
      for (const listener of [...listeners]) listener()
    },
  }

  return audio
}
