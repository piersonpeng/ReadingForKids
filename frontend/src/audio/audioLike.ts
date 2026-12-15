/**
 * The part of an audio element the player needs. The real element and the
 * fake one used in the tests both answer to this, so screens can be tested
 * without a sound.
 */
export interface AudioLike {
  src: string
  playbackRate?: number
  currentTime: number
  paused: boolean
  play(): Promise<void>
  pause(): void
  addEventListener(type: 'ended', listener: () => void): void
  removeEventListener(type: 'ended', listener: () => void): void
}

/** A real audio element, ready to play a clip. */
export function createAudio(): AudioLike {
  return new Audio()
}
