import { X } from 'lucide-react'
import { useSpeech } from '../audio/useSpeech'
/**
 * The sheet that comes up when a child taps a word.
 *
 * It shows the word, how to say it, what it means, and — for a word the
 * story has already taught — the bridge line that ties the new word to what
 * the child knows. The word is spoken the moment the sheet opens, and the
 * speaker says it again whenever the child asks.
 *
 * The audio element is the one the screen already owns; the sheet never
 * makes a second one. Stopping the sound when the sheet goes away is the
 * player's job.
 */

import { useEffect } from 'react'
import type { AudioLike } from '../audio/audioLike'
import { type Clip, usePlayer } from '../audio/usePlayer'
import type { WordEntry } from '../types'

export interface WordSheetProps {
  /** The word, as it is written on the page. */
  word: string
  /** What the story knows about the word; null when it knows nothing. */
  entry: WordEntry | null
  /** Where the word is spoken; null when there is no audio. */
  clip: Clip | null
  onClose(): void
  /** The audio element of the screen the sheet belongs to. */
  audio?: AudioLike
}

export function WordSheet({ word, entry, clip, onClose, audio }: WordSheetProps) {
  const { say, supported, error } = useSpeech()
  const player = usePlayer(audio)
  const { play } = player

  // The player is a new object every time it changes, so the effect is keyed
  // on the clip itself rather than on the player.
  const url = clip?.url
  const from = clip?.from
  const to = clip?.to

  useEffect(() => {
    if (url === undefined) {
      if (supported) say([word])
      return
    }
    play({ url, from, to })
  }, [url, from, to, play, say, supported, word])

  // A tap outside closes the sheet; Escape does too, for a keyboard or a
  // switch that cannot reach the backdrop.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  useEffect(() => {
    const prior = document.activeElement
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const modal = document.querySelector<HTMLElement>('.word-sheet')
    const buttons = modal?.querySelectorAll('button')
    buttons?.[0]?.focus({ preventScroll: true })
    function cycle(e: KeyboardEvent) {
      if (e.key !== 'Tab' || !buttons?.length) return
      e.preventDefault()
      const first = buttons[0],
        last = buttons[buttons.length - 1]
      ;(document.activeElement === first ? last : first).focus()
    }
    window.addEventListener('keydown', cycle)
    return () => {
      window.removeEventListener('keydown', cycle)
      document.body.style.overflow = overflow
      if (prior instanceof HTMLElement) prior.focus({ preventScroll: true })
    }
  }, [])
  return (
    <div className="word-sheet-layer">
      <div className="sheet-backdrop" data-testid="sheet-backdrop" onClick={onClose} />
      <div className="word-sheet" role="dialog" aria-modal="true" aria-label={word}>
        <button className="close-sheet" aria-label="关闭释义" onClick={onClose}>
          <X size={20} />
        </button>
        <p className="word-sheet-word">{word}</p>
        {entry && <p className="word-sheet-phonetic">{entry.phonetic}</p>}
        {entry && <p className="word-sheet-meaning">{entry.meaningZh}</p>}
        {entry?.hintZh && <p className="word-sheet-hint">{entry.hintZh}</p>}
        {!entry && <p>暂无中文释义</p>}
        {error && <p role="alert">{error}</p>}
        {(clip || supported) && (
          <button
            type="button"
            className="word-sheet-again"
            onClick={() => (clip ? play(clip) : say([word]))}
          >
            再听一遍
          </button>
        )}
      </div>
    </div>
  )
}
