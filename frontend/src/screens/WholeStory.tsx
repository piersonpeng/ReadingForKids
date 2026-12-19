import { useSpeech } from '../audio/useSpeech'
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
  rate?: number
  controls?: React.ReactNode
  story: Story
  onClose(): void
  onProgress?(index: number): void
  onComplete?(): void
  /** The audio element of the app; a new one is made when it is not given. */
  audio?: AudioLike
}

/** The word as it is written on the page, without the punctuation after it. */
function bareWord(token: string): string {
  return token.replace(/[.,!?;:…]+$/, '')
}

export function WholeStory({
  story,
  onClose,
  audio,
  onProgress,
  onComplete,
  controls,
  rate,
}: WholeStoryProps) {
  const resumeAt = useRef(0)
  const player = usePlayer(
    audio,
    () => {
      resumeAt.current = 0
      onComplete?.()
    },
    rate,
  )
  const { clipIndex, currentTime, playAll } = player
  const speech = useSpeech(onComplete)
  const playing = player.playing || speech.index >= 0
  const pause = () => {
    if (story.recording && player.playing) resumeAt.current = player.currentTime
    player.pause()
    speech.stop()
  }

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
    () => story.pages.map((page) => layoutWords(page.text, page.words, story.words)),
    [story],
  )

  /** The page being read: the one the loaded clip belongs to. */
  const synced = story.recording && readable.length === total
  const activeIndex =
    speech.index >= 0
      ? speech.index
      : synced
        ? story.pages.reduce((active, p, i) => ((p.from ?? 0) <= currentTime ? i : active), 0)
        : (readable[clipIndex]?.index ?? 0)

  const report = useRef(onProgress)
  report.current = onProgress
  useEffect(() => {
    if (playing && (!story.recording || synced)) report.current?.(activeIndex)
  }, [activeIndex, playing, story.recording, synced])

  /** The word being read right now; -1 when the story is still. */
  const activeWord = playing ? wordIndexAt(pageWords[activeIndex] ?? [], currentTime) : -1

  /** The word the child tapped, and the page it is on. */
  const [chosen, setChosen] = useState<{ pageIndex: number; word: DisplayWord } | null>(null)
  const [showSubtitles, setShowSubtitles] = useState(false)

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
    if (story.recording) return player.play({ url: story.recording, from: resumeAt.current })
    if (readable.length !== total) return speech.say(story.pages.map((p) => p.text))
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

      {controls}
      <div
        className={`whole-pages${showSubtitles ? '' : ' whole-subtitles-hidden'}`}
        aria-hidden={!showSubtitles}
        inert={!showSubtitles}
      >
        {story.pages.map((page, index) => (
          <div
            key={index}
            className={`whole-page${playing && index === activeIndex ? ' whole-page-playing' : ''}`}
            data-testid={`whole-page-${index}`}
            aria-current={index === activeIndex && (!story.recording || synced) ? 'true' : undefined}
            ref={index === activeIndex ? activeWrapper : undefined}
          >
            {showSubtitles ? (
              <StoryText
                text={page.text}
                words={pageWords[index]}
                activeIndex={index === activeIndex ? activeWord : -1}
                onWordTap={(word) => handleWordTap(index, word)}
              />
            ) : (
              <div className="whole-skeleton" aria-hidden="true">
                {Array.from({ length: Math.max(1, Math.ceil(page.text.length / 30)) }, (_, line) => (
                  <span
                    key={line}
                    className="whole-skeleton-line"
                    style={{ width: line === Math.ceil(page.text.length / 30) - 1 ? '62%' : `${86 - (line % 3) * 8}%` }}
                  />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="whole-bottom">
        <p className="whole-count">
          {story.recording && !synced ? '全文录音' : `${activeIndex + 1} / ${total}`}
        </p>
        <button
          type="button"
          className="whole-subtitles-toggle"
          role="switch"
          aria-checked={showSubtitles}
          onClick={() => setShowSubtitles((shown) => !shown)}
        >
          {showSubtitles ? '隐藏字幕' : '显示字幕'}
        </button>
        {player.failed && <span role="alert">录音加载失败，请刷新重试。</span>}
        {speech.error && <span role="alert">{speech.error}</span>}
        {(story.recording || readable.length > 0 || speech.supported) && (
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
