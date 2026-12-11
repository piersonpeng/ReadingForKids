import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createAudio, type AudioLike } from './audioLike'

/** A piece of audio: a whole clip, or a span inside one. */
export interface Clip {
  url: string
  /** Where in the clip to start, in seconds. */
  from?: number
  /** Where in the clip to stop, in seconds. */
  to?: number
}

export interface Player {
  playing: boolean
  /** Which clip of the last `playAll` is loaded; 0 for a single clip. */
  clipIndex: number
  currentTime: number
  play(clip: Clip): void
  playAll(clips: Clip[]): void
  pause(): void
}

interface PlayerState {
  playing: boolean
  clipIndex: number
  currentTime: number
}

const AT_REST: PlayerState = { playing: false, clipIndex: 0, currentTime: 0 }

/**
 * One hook, one audio element, every kind of playback the app needs: a whole
 * page, a single word's span, or the whole story page after page.
 *
 * The state is read live rather than taken from a render, so a screen that
 * starts a clip and looks at the player in the same breath sees the truth.
 */
export function usePlayer(audio?: AudioLike): Player {
  const elementRef = useRef<AudioLike | null>(null)
  /** The element the screen brought, if it brought one. */
  const givenRef = useRef(audio)
  /** The clips still to play, in order. */
  const queueRef = useRef<Clip[]>([])
  /** Which clip of the queue is loaded. */
  const indexRef = useRef(0)
  /** The clip that is loaded right now. */
  const clipRef = useRef<Clip | null>(null)
  /** What the element is meant to be doing, whatever the screen has redrawn. */
  const playingRef = useRef(false)
  /** Counts the play attempts, so a late refusal cannot undo a newer clip. */
  const attemptRef = useRef(0)
  /** The frame that will look at the playhead next. */
  const frameRef = useRef<number | null>(null)

  /** What the player is doing right now. The truth lives here. */
  const live = useRef<PlayerState>(AT_REST)
  /** Only used to ask the screen to redraw when the player changes. */
  const [, redraw] = useState(0)

  const change = useCallback((next: Partial<PlayerState>) => {
    live.current = { ...live.current, ...next }
    redraw((count) => count + 1)
  }, [])

  /**
   * The one element this hook owns. It is made once and kept, so a screen
   * that hands over a new element on every render still plays on one.
   */
  const element = useCallback((): AudioLike => {
    if (!elementRef.current) elementRef.current = givenRef.current ?? createAudio()
    return elementRef.current
  }, [])

  const stopFrames = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current)
      frameRef.current = null
    }
  }, [])

  /** Look at the playhead, and stop at the end of the span. */
  const follow = useCallback(() => {
    frameRef.current = null
    if (!playingRef.current) return

    const audio = elementRef.current
    if (!audio) return

    const time = audio.currentTime
    const clip = clipRef.current

    if (clip && clip.to !== undefined && time >= clip.to) {
      audio.pause()
      playingRef.current = false
      change({ playing: false, currentTime: time })
      return
    }

    if (live.current.currentTime !== time) change({ currentTime: time })
    frameRef.current = requestAnimationFrame(follow)
  }, [change])

  const startFrames = useCallback(() => {
    stopFrames()
    frameRef.current = requestAnimationFrame(follow)
  }, [follow, stopFrames])

  const startClip = useCallback(
    (clip: Clip) => {
      const audio = element()
      const from = clip.from ?? 0

      if (audio.src !== clip.url) audio.src = clip.url
      audio.currentTime = from
      clipRef.current = clip
      playingRef.current = true

      const attempt = attemptRef.current + 1
      attemptRef.current = attempt

      change({ playing: true, clipIndex: indexRef.current, currentTime: from })
      startFrames()

      const refuse = () => {
        if (attemptRef.current !== attempt) return
        playingRef.current = false
        stopFrames()
        change({ playing: false })
      }

      try {
        audio.play().then(
          () => undefined,
          refuse,
        )
      } catch {
        refuse()
      }
    },
    [change, element, startFrames, stopFrames],
  )

  const play = useCallback(
    (clip: Clip) => {
      queueRef.current = [clip]
      indexRef.current = 0
      startClip(clip)
    },
    [startClip],
  )

  const playAll = useCallback(
    (clips: Clip[]) => {
      if (clips.length === 0) return
      queueRef.current = clips
      indexRef.current = 0
      startClip(clips[0])
    },
    [startClip],
  )

  const pause = useCallback(() => {
    playingRef.current = false
    stopFrames()
    elementRef.current?.pause()
    change({ playing: false })
  }, [change, stopFrames])

  /** The element finished a clip: carry on with the next one, or stop. */
  const handleEnded = useCallback(() => {
    const next = indexRef.current + 1
    const queue = queueRef.current

    if (next < queue.length) {
      indexRef.current = next
      startClip(queue[next])
      return
    }

    playingRef.current = false
    stopFrames()
    change({ playing: false })
  }, [change, startClip, stopFrames])

  useEffect(() => {
    const audio = element()
    audio.addEventListener('ended', handleEnded)

    return () => {
      audio.removeEventListener('ended', handleEnded)
      playingRef.current = false
      stopFrames()
      audio.pause()
      change({ playing: false })
    }
  }, [change, element, handleEnded, stopFrames])

  return useMemo<Player>(
    () => ({
      get playing() {
        return live.current.playing
      },
      get clipIndex() {
        return live.current.clipIndex
      },
      get currentTime() {
        return live.current.currentTime
      },
      play,
      playAll,
      pause,
    }),
    [live, pause, play, playAll],
  )
}
