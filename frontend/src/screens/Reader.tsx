import { Headphones, Volume2, Pause, ChevronLeft, ChevronRight, Check } from 'lucide-react'
import { useSpeech } from '../audio/useSpeech'
import { storyArt } from '../components/Cover'
import { type PointerEvent, useMemo, useRef, useState, useEffect, Fragment } from 'react'
import type { AudioLike } from '../audio/audioLike'
import { usePlayer } from '../audio/usePlayer'
import { StoryText } from '../components/StoryText'
import { WordSheet } from '../components/WordSheet'
import { findWordEntry, layoutWords, wordIndexAt, type DisplayWord } from '../content/words'
import type { Story } from '../types'

export interface ReaderProps {
  story: Story
  rate?: number
  controls?: React.ReactNode
  initialPage: number
  onWholeStory?(): void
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

export function Reader({
  story,
  rate,
  controls,
  initialPage,
  onPageChange,
  onFinish,
  onExit,
  audio,
  onWholeStory,
}: ReaderProps) {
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
  const [chosen, setChosen] = useState<{ word: DisplayWord; index: number } | null>(null)
  const [loop, setLoop] = useState(false)
  const player = usePlayer(audio, undefined, rate)
  const speech = useSpeech()
  const playing = player.playing || speech.index >= 0
  const play = player.play
  const pause = () => {
    player.pause()
    speech.stop()
  }

  const words = useMemo(() => story.pages.map((p) => layoutWords(p.text, p.words, story.words)), [story])
  const first = storyArt(story)
  const second =
    total >= 6 ? [...story.pages].reverse().find((p) => p.imageUrl && p.imageUrl !== first) : null
  const current = useRef<HTMLDivElement>(null)
  const article = useRef<HTMLElement>(null)
  const jump = useRef(true)
  const latest = useRef(onPageChange)
  latest.current = onPageChange
  useEffect(() => {
    if (jump.current) {
      jump.current = false
      if (pageIndex === 0) article.current?.scrollIntoView?.({ block: 'start' })
      else current.current?.scrollIntoView?.({ block: 'nearest' })
    }
  }, [pageIndex])
  useEffect(() => {
    // Only scrolling the article should advance the bookmark, never the initial layout.
    if (playing || chosen) return
    function track() {
      const items = article.current?.querySelectorAll<HTMLElement>('[data-paragraph]')
      if (!items?.length) return
      const line = window.innerHeight * 0.44
      let index = -1
      items.forEach((el, i) => {
        const rect = el.getBoundingClientRect()
        if (rect.top <= line && rect.bottom > line) index = i
      })
      if (index > pageIndex && window.scrollY > 0) {
        setPageIndex(index)
        latest.current(index)
      }
    }
    window.addEventListener('scroll', track, { passive: true })
    return () => window.removeEventListener('scroll', track)
  }, [playing, chosen, pageIndex])

  /** Where the finger went down, so the drag can be read as a swipe. */
  const dragStart = useRef<{ x: number; y: number } | null>(null)

  const turnTo = (index: number) => {
    pause()
    jump.current = true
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

  function select(i: number) {
    if (i === pageIndex) return
    pause()
    setPageIndex(i)
    onPageChange(i)
  }
  function listen(i: number) {
    if (playing && i === pageIndex) {
      pause()
      return
    }
    select(i)
    const p = story.pages[i]
    if (p.audioUrl) play({ url: p.audioUrl, from: p.from, to: p.to, loop })
    else speech.say([p.text])
  }
  const clip = useMemo(() => {
    if (!chosen) return null
    const url = story.pages[chosen.index].audioUrl
    const { start, end } = chosen.word
    return url && start !== null && end !== null ? { url, from: start, to: end } : null
  }, [chosen, story])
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

      <article
        className="reader-page"
        ref={article}
        data-testid="reader-page"
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
      >
        {controls}
        {story.recording && story.pages.some((p) => p.audioUrl) && (
          <div className="narration-controls">
            <button
              aria-pressed={loop}
              onClick={() => {
                pause()
                setLoop(!loop)
              }}
            >
              单段循环{loop ? '已开启' : ''}
            </button>
          </div>
        )}
        {first && (
          <img
            className="illustration"
            width="420"
            height={story.coverUrl ? 310 : 273}
            src={first}
            alt=""
          />
        )}
        {story.pages.map((p, i) => {
          const active = pageIndex === i
          const speaking = playing && active
          return (
            <Fragment key={i}>
              {i === Math.ceil(total / 2) && second?.imageUrl && (
                <img
                  className="illustration"
                  width="420"
                  height="310"
                  src={second.imageUrl}
                  alt=""
                  loading="lazy"
                />
              )}
              <div
                className="passage"
                data-paragraph={i}
                ref={active ? current : null}
                aria-current={active ? 'step' : undefined}
              >
                <button
                  className="paragraph-play"
                  title={(speaking ? '暂停' : '朗读') + '第 ' + (i + 1) + ' 段'}
                  aria-label={(speaking ? '暂停' : '朗读') + '第 ' + (i + 1) + ' 段'}
                  onClick={() => listen(i)}
                  disabled={!p.audioUrl && !speech.supported}
                >
                  {speaking ? <Pause size={18} /> : <Volume2 size={18} />}
                </button>
                <StoryText
                  text={p.text}
                  words={words[i]}
                  activeIndex={speaking ? wordIndexAt(words[i], player.currentTime) : -1}
                  onWordTap={(word) => {
                    pause()
                    select(i)
                    setChosen({ word, index: i })
                  }}
                />
              </div>
            </Fragment>
          )
        })}
      </article>
      {player.failed && <p role="alert">录音加载失败，请刷新页面重试。</p>}
      {speech.error && <p role="alert">{speech.error}</p>}
      {total > 0 && (
        <footer className="reader-bottom">
          <button
            className="reader-button"
            aria-label="上一段"
            title="上一段"
            onClick={goBack}
            disabled={!pageIndex}
          >
            <ChevronLeft size={20} />
          </button>
          {onWholeStory && (
            <button className="listen-all" onClick={onWholeStory}>
              <Headphones size={18} />
              全文跟读
            </button>
          )}
          <button className="reader-button reader-play" onClick={goForward}>
            {pageIndex === total - 1 ? (
              <>
                <Check size={18} />
                读完了
              </>
            ) : (
              <>
                下一段
                <ChevronRight size={18} />
              </>
            )}
          </button>
        </footer>
      )}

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
