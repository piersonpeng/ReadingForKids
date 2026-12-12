/**
 * The whole story: every page of the book, stacked in order.
 *
 * The child can hear the whole story read out loud, page after page, and
 * watch the sentence being read light up as it goes. A word can still be
 * tapped to find out what it means; the story stops while the sheet is up,
 * and it does not start again on its own.
 */

import { useEffect, useMemo, useRef, useState } from 'react'
import type { AudioLike } from '../audio/audioLike'
import { usePlayer } from '../audio/usePlayer'
import { StoryText } from '../components/StoryText'
import { WordSheet } from '../components/WordSheet'
import { findWordEntry, layoutWords, wordIndexAt, type DisplayWord } from '../content/words'
import type { Story } from '../types'

export interface WholeStoryProps {
  story: Story
  onClose(): void
  /** The audio element of the app; a new one is made when it is not given. */
  audio?: AudioLike
}

/** The word as it is written on the page, without the punctuation after it. */
function bareWord(token: string): string {
  return token.replace(/[.,!?;:…]+$/, '')
}

export function WholeStory({ story, onClose, audio }: WholeStoryProps) {
  const player = usePlayer(audio)
  const { playing, clipIndex, currentTime, playAll, pause } = player

  const total = story.pages.length

  /**
   * The pages that can be read, each with the page it is in the story: the
   * clips are played in this order, so the clip the player is on says which
   * page is being read.
   */
  const readable = useMemo(
    () =>
      story.pages.flatMap((page, index) =>
        page.audioUrl === null ? [] : [{ page, index, audioUrl: page.audioUrl }],
      ),
    [story],
  )

  /** The words on every page, with the times they are spoken at. */
  const pageWords = useMemo(
    () => story.pages.map((page) => layoutWords(page.text, page.words)),
    [story],
  )

  /** The page being read: the one the loaded clip belongs to. */
  const activeIndex = readable[clipIndex]?.index ?? 0

  /** The word being read right now; -1 when the story is still. */
  const activeWord = playing ? wordIndexAt(pageWords[activeIndex] ?? [], currentTime) : -1

  /** The word the child tapped, and the page it is on. */
  const [chosen, setChosen] = useState<{ pageIndex: number; word: DisplayWord } | null>(null)

  /** The wrapper of the page being read, so it can be brought into view. */
  const activeWrapper = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    activeWrapper.current?.scrollIntoView?.({ block: 'center' })
  }, [activeIndex])

  /** The story stops before the sheet comes up, so the two never speak at once. */
  const handleWordTap = (pageIndex: number, word: DisplayWord) => {
    pause()
    setChosen({ pageIndex, word })
  }

  /** The button reads the whole story, or stops it where it is. */
  const togglePlay = () => {
    if (playing) {
      pause()
      return
    }
    if (readable.length === 0) return
    playAll(readable.map((item) => ({ url: item.audioUrl })))
  }

  /** Where the chosen word is spoken, on the page it was tapped. */
  const clip = useMemo(() => {
    if (!chosen) return null
    const page = story.pages[chosen.pageIndex]
    if (!page || page.audioUrl === null) return null
    const { start, end } = chosen.word
    if (start === null || end === null) return null
    return { url: page.audioUrl, from: start, to: end }
  }, [chosen, story])

  return (
    <div className="whole-story">
      <header className="whole-top">
        <h1 className="whole-title">{`${story.title} · 全文`}</h1>
        <button type="button" className="whole-close" aria-label="关闭" onClick={onClose}>
          关闭
        </button>
      </header>

      <div className="whole-pages">
        {story.pages.map((page, index) => (
          <div
            key={index}
            className="whole-page"
            data-testid={`whole-page-${index}`}
            aria-current={index === activeIndex ? 'true' : undefined}
            ref={index === activeIndex ? activeWrapper : undefined}
          >
            <StoryText
              text={page.text}
              words={pageWords[index]}
              activeIndex={index === activeIndex ? activeWord : -1}
              onWordTap={(word) => handleWordTap(index, word)}
            />
          </div>
        ))}
      </div>

      <div className="whole-bottom">
        <p className="whole-count">{`${activeIndex + 1} / ${total}`}</p>
        {readable.length > 0 && (
          <button
            type="button"
            className="whole-play"
            aria-label={playing ? '暂停' : '播放全文'}
            onClick={togglePlay}
          >
            {playing ? '暂停' : '播放全文'}
          </button>
        )}
      </div>

      {chosen && (
        <WordSheet
          word={bareWord(chosen.word.text)}
          entry={findWordEntry(story.words, chosen.word.text)}
          clip={clip}
          onClose={() => setChosen(null)}
          audio={audio}
        />
      )}
    </div>
  )
}
