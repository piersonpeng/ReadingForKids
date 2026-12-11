import type { AudioLike } from '../audio/audioLike'

export interface FakeAudio extends AudioLike {
  /** Moves the playhead. */
  setTime(seconds: number): void
  /** Finishes the clip: the element stops and tells its listeners. */
  finish(): void
  /** How many `'ended'` listeners are attached right now. */
  readonly listenerCount: number
  /** How many times `play()` has been called. */
  readonly playCount: number
  /** How many times `src` has been assigned. */
  readonly srcAssignments: number
}

export interface FakeAudioOptions {
  /** The browser refuses to play. */
  failPlay?: boolean
  /**
   * Report `src` the way a real element does: resolved against the document,
   * so it never reads back as the string that was assigned.
   */
  resolveSrc?: boolean
}

/**
 * An audio element that behaves like the real one without making any noise,
 * so screens that play audio can be tested in jsdom.
 */
export function createFakeAudio(options?: FakeAudioOptions): FakeAudio {
  let listeners: Array<() => void> = []
  let assignedSrc = ''
  let srcAssignments = 0
  let playCount = 0

  const audio: FakeAudio = {
    get src(): string {
      // A real element resolves its src against the document, so the url it
      // reports back is never the one that was assigned to it.
      return options?.resolveSrc
        ? new URL(assignedSrc, 'http://localhost/').href
        : assignedSrc
    },
    set src(value: string) {
      assignedSrc = value
      srcAssignments += 1
    },
    currentTime: 0,
    paused: true,

    get listenerCount(): number {
      return listeners.length
    },

    get playCount(): number {
      return playCount
    },

    get srcAssignments(): number {
      return srcAssignments
    },

    play(): Promise<void> {
      playCount += 1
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
