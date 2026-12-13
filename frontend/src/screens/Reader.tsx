/**
 * The reader: one page of the story at a time.
 *
 * The child can turn the page with the buttons at the bottom or with a swipe
 * across the page, listen to the page being read out loud, and tap a word to
 * find out what it means.
 */

import { type PointerEvent, useMemo, useRef, useState } from 'react'
import type { AudioLike } from '../audio/audioLike'
import { usePlayer } from '../audio/usePlayer'
import { Picture } from '../components/Picture'
import { StoryText } from '../components/StoryText'
import { WordSheet } from '../components/WordSheet'
import { findWordEntry, layoutWords, wordIndexAt, type DisplayWord } from '../content/words'
import type { Story } from '../types'

export interface ReaderProps {
  story: Story
  initialPage: number
  onPageChange(pageIndex: number): void
  onFinish(): void
  onExit(): void
  /** The audio element of the app; a new one is made when it is not given. */
  audio?: AudioLike
}

/** How far a finger has to travel sideways before the page turns. */
const SWIPE_DISTANCE = 60

/** The word as it is written on the page, without the punctuation after it. */
function bareWord(token: string): string {
  return token.replace(/[.,!?;:…]+$/, '')
}

export function Reader({ story, initialPage, onPageChange, onFinish, onExit, audio }: ReaderProps) {
  const total = story.pages.length
  /**
   * The page the reader opens on. The page it is given can point past the
   * last page, if the story was longer before, so it is clamped to the pages
   * this story has now.
   */
  const [pageIndex, setPageIndex] = useState(() =>
    Math.min(Math.max(initialPage, 0), Math.max(total - 1, 0)),
  )
  /** The word the child tapped, the one the sheet is about. */
  const [chosen, setChosen] = useState<DisplayWord | null>(null)
  const player = usePlayer(audio)
  const { playing, play, pause } = player

  const page = story.pages[pageIndex]

  /**
   * The words on the page, with the times they are spoken at. A page with no
   * audio has no timings, so it is shown as plain text.
   */
  const words = useMemo(
    () => (page && page.words.length > 0 ? layoutWords(page.text, page.words) : []),
    [page],
  )

  /** The word being read right now; -1 when the page is still. */
  const activeIndex = playing ? wordIndexAt(words, player.currentTime) : -1

  /** Where the finger went down, so the drag can be read as a swipe. */
  const dragStart = useRef<{ x: number; y: number } | null>(null)

  const turnTo = (index: number) => {
    pause()
    setPageIndex(index)
    onPageChange(index)
  }

  const goBack = () => {
    if (pageIndex <= 0) return
    turnTo(pageIndex - 1)
  }

  const goForward = () => {
    if (pageIndex >= total - 1) {
      onFinish()
      return
    }
    turnTo(pageIndex + 1)
  }

  const handlePointerDown = (event: PointerEvent) => {
    dragStart.current = { x: event.clientX, y: event.clientY }
  }

  /** The browser took the gesture for itself, so there is no drag to read. */
  const handlePointerCancel = () => {
    dragStart.current = null
  }

  /** A drag that is mostly sideways turns the page. */
  const handlePointerUp = (event: PointerEvent) => {
    const start = dragStart.current
    dragStart.current = null
    if (!start) return

    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (Math.abs(dx) <= SWIPE_DISTANCE || Math.abs(dx) <= Math.abs(dy)) return

    if (dx < 0) goForward()
    else goBack()
  }

  /** The page stops before the sheet comes up, so the two never speak at once. */
  const handleWordTap = (word: DisplayWord) => {
    pause()
    setChosen(word)
  }

  /** The play button reads the page from the beginning, every time. */
  const togglePlay = () => {
    if (playing) {
      pause()
      return
    }
    if (!page || page.audioUrl === null) return
    play({ url: page.audioUrl })
  }

  /** Where the chosen word is spoken, when it is spoken at all. */
  const clip = useMemo(() => {
    if (!chosen || !page || page.audioUrl === null) return null
    const { start, end } = chosen
    if (start === null || end === null) return null
    return { url: page.audioUrl, from: start, to: end }
  }, [chosen, page])

  return (
    <div className="reader">
      <header className="reader-top">
        <button type="button" className="reader-back" onClick={onExit}>
          返回书架
        </button>
        <h1 className="reader-title">{story.title}</h1>
        <p className="reader-count">
          {total === 0 ? 0 : pageIndex + 1} / {total}
        </p>
      </header>

      {page && (
        <>
          <div
            className="reader-page"
            data-testid="reader-page"
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
          >
            <Picture url={page.imageUrl} alt={page.text} />
            <StoryText
              text={page.text}
              words={words}
              activeIndex={activeIndex}
              onWordTap={handleWordTap}
            />
          </div>

          <div className="reader-bottom">
            <button
              type="button"
              className="reader-button"
              onClick={goBack}
              disabled={pageIndex === 0}
            >
              上一页
            </button>
            {page.audioUrl !== null && (
              <button type="button" className="reader-button reader-play" onClick={togglePlay}>
                {playing ? '暂停' : '播放'}
              </button>
            )}
            <button type="button" className="reader-button" onClick={goForward}>
              下一页
            </button>
          </div>
        </>
      )}

      {chosen && (
        <WordSheet
          word={bareWord(chosen.text)}
          entry={findWordEntry(story.words, chosen.text)}
          clip={clip}
          onClose={() => setChosen(null)}
          audio={audio}
        />
      )}
    </div>
  )
}
