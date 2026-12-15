import { useCallback, useEffect, useRef, useState } from 'react'
import { createAudio, type AudioLike } from './audioLike'

/** A piece of audio: a whole clip, or a span inside one. */
export interface Clip {
  url: string
  /** Where in the clip to start, in seconds. */
  from?: number
  /** Where in the clip to stop, in seconds. */
  to?: number
  loop?: boolean
}

export interface Player {
  failed: boolean
  playing: boolean
  /** Which clip of the last `playAll` is loaded; 0 for a single clip. */
  clipIndex: number
  currentTime: number
  play(clip: Clip): void
  playAll(clips: Clip[]): void
  pause(): void
}

interface PlayerState {
  failed: boolean
  playing: boolean
  clipIndex: number
  currentTime: number
}

const AT_REST: PlayerState = { failed: false, playing: false, clipIndex: 0, currentTime: 0 }

/** What one audio element is holding, and who started it. */
interface ElementRecord {
  /** The url the element has loaded. */
  url: string
  /** The player that started the clip the element is holding; null when
   *  that player is gone. */
  owner: object | null
}

/**
 * One record per audio element, not per hook.
 *
 * Two players can share one element — a screen and its word sheet — and the
 * element holds one clip at a time. So the record of what the element has
 * loaded belongs to the element, and so does the record of who started it:
 * only that player moves on when the element ends.
 */
const elementRecords = new WeakMap<AudioLike, ElementRecord>()

/**
 * One hook, one audio element, every kind of playback the app needs: a whole
 * page, a single word's span, or the whole story page after page.
 *
 * The player is a plain object of plain values. It is kept in step with the
 * truth (which lives in a ref, because the element reports things from
 * outside React), and a fresh one is handed out whenever the player changes,
 * so a consumer that depends on the player as a whole redraws with it.
 */
export function usePlayer(audio?: AudioLike, onComplete?: () => void, rate = 1): Player {
  const speed = useRef(rate)
  speed.current = rate
  const completed = useRef(onComplete)
  completed.current = onComplete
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
  /** Counts the play attempts, so a late refusal cannot undo a newer one. */
  const attemptRef = useRef(0)
  /** The frame that will look at the playhead next. */
  const frameRef = useRef<number | null>(null)
  /** This hook's own name, as the owner of the element's loaded clip. */
  const ownerRef = useRef<object>({})

  /** The truth about the player. It lives outside React, because the element
   *  tells us things from outside React too. */
  const stateRef = useRef<PlayerState>(AT_REST)
  /** The player object the screen is holding right now. */
  const viewRef = useRef<Player | null>(null)
  /** Which version of the truth that object was built for. */
  const versionRef = useRef(0)
  /** Counts the changes. It only asks the screen to redraw. */
  const [version, setVersion] = useState(0)

  /**
   * Publish a change. The object the screen is holding is kept in step with
   * the truth, so a screen that looks at the player in the same breath as the
   * call that changed it sees the truth, and the screen is asked to redraw.
   */
  const change = useCallback((next: Partial<PlayerState>) => {
    const state = { ...stateRef.current, ...next }
    stateRef.current = state

    const view = viewRef.current
    if (view) {
      view.failed = state.failed
      view.playing = state.playing
      view.clipIndex = state.clipIndex
      view.currentTime = state.currentTime
    }

    setVersion((count) => count + 1)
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
      if (clip.loop) {
        audio.currentTime = clip.from ?? 0
        frameRef.current = requestAnimationFrame(follow)
        return
      }
      audio.pause()
      playingRef.current = false
      change({ playing: false, currentTime: time })
      return
    }

    if (stateRef.current.currentTime !== time) change({ currentTime: time })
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

      // A real element reports its `src` back resolved against the document,
      // so it never reads back as the string that was assigned to it. The
      // only way to know it already has this clip is to remember what was
      // last asked of this element — of the element, not of this hook, for
      // another hook may share it. Assigning `src` again would reload the
      // media from the start.
      const record = elementRecords.get(audio)
      if (!record || record.url !== clip.url) {
        audio.src = clip.url
      }

      // Whoever asks for a clip owns the element from here on, even when the
      // element already had it: the player that had it may have been a word
      // sheet speaking a word, and this player must be the one that moves on
      // when the element ends.
      elementRecords.set(audio, { url: clip.url, owner: ownerRef.current })

      audio.playbackRate = speed.current
      audio.currentTime = from
      clipRef.current = clip
      playingRef.current = true

      const attempt = attemptRef.current + 1
      attemptRef.current = attempt

      change({ failed: false, playing: true, clipIndex: indexRef.current, currentTime: from })
      startFrames()

      const refuse = () => {
        if (attemptRef.current !== attempt || !playingRef.current) return
        playingRef.current = false
        stopFrames()
        change({ playing: false, failed: true })
      }

      try {
        audio.play().then(() => undefined, refuse)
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
    const audio = elementRef.current
    if (!audio) return

    // Only the player that started the clip the element is holding moves on.
    // Another player may have taken the element over — a word sheet speaking
    // a word, say — and this player's queue must not be woken by an element
    // that is not its own.
    const record = elementRecords.get(audio)
    if (!record || record.owner !== ownerRef.current || !playingRef.current) return

    if (clipRef.current?.loop) {
      startClip(clipRef.current)
      return
    }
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
    completed.current?.()
  }, [change, startClip, stopFrames])

  useEffect(() => {
    if (playingRef.current) element().playbackRate = rate
  }, [element, rate])

  useEffect(() => {
    const audio = element()
    audio.addEventListener('ended', handleEnded)

    return () => {
      audio.removeEventListener('ended', handleEnded)
      playingRef.current = false
      stopFrames()
      audio.pause()
      change({ playing: false })

      // This player is gone, so it cannot own the element any more. The clip
      // the element holds stays loaded: another player asking for it must
      // not make the media load again.
      const record = elementRecords.get(audio)
      if (record && record.owner === ownerRef.current) {
        elementRecords.set(audio, { url: record.url, owner: null })
      }
    }
  }, [change, element, handleEnded, stopFrames])

  /**
   * The player the screen gets: plain values, no getters. It is the object
   * the screen is already holding while nothing has changed, and a new one
   * whenever the player changed, so `useEffect(..., [player])` redraws with
   * it.
   */
  const state = stateRef.current
  let view = viewRef.current
  if (!view || versionRef.current !== version) {
    view = {
      failed: state.failed,
      playing: state.playing,
      clipIndex: state.clipIndex,
      currentTime: state.currentTime,
      play,
      playAll,
      pause,
    }
    viewRef.current = view
    versionRef.current = version
  }

  return view
}
