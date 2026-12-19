import { Volume2, Pause, ChevronLeft, ChevronRight, Check, Repeat2 } from 'lucide-react'
import { useSpeech } from '../audio/useSpeech'
import { storyArt } from '../components/Cover'
import { useMemo, useRef, useState, useEffect, Fragment } from 'react'
import type { AudioLike } from '../audio/audioLike'
import { usePlayer } from '../audio/usePlayer'
import { StoryText } from '../components/StoryText'
import { WordSheet } from '../components/WordSheet'
import { findWordEntry, layoutWords, wordIndexAt, type DisplayWord } from '../content/words'
import type { Story } from '../types'

export interface ReaderProps {
  story: Story
  controls?: React.ReactNode
  initialPage: number
  onPageChange(pageIndex: number): void
  onFinish(): void
  onExit(): void
  /** The audio element of the app; a new one is made when it is not given. */
  audio?: AudioLike
}

/** The word as it is written on the page, without the punctuation after it. */
function bareWord(token: string): string {
  return token.replace(/[.,!?;:…]+$/, '')
}

export function Reader({
  story,
  controls,
  initialPage,
  onPageChange,
  onFinish,
  onExit,
  audio,
}: ReaderProps) {
  const total = story.pages.length
  const hasParagraphAudio = story.pages.some((p) => p.audioUrl)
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
  const [listeningIndex, setListeningIndex] = useState<number | null>(null)
  const [loop, setLoop] = useState(false)
  const [showTranslation, setShowTranslation] = useState(false)
  const player = usePlayer(audio)
  const speech = useSpeech()
  const playing = player.playing || speech.index >= 0
  const speakingCurrent = playing && listeningIndex === pageIndex
  const pause = () => {
    player.pause()
    speech.stop()
    setListeningIndex(null)
  }

  const words = useMemo(() => story.pages.map((p) => layoutWords(p.text, p.words, story.words)), [story])
  const first = storyArt(story)
  const second = total >= 6
    ? [...story.pages].reverse().find((p) => p.imageUrl && p.imageUrl !== first && !p.imageUrl.startsWith('/api/images/'))
    : null
  const current = useRef<HTMLDivElement>(null)
  const article = useRef<HTMLElement>(null)
  const jump = useRef(true)
  const jumpOffset = useRef<number | null>(null)
  const latest = useRef(onPageChange)
  latest.current = onPageChange
  useEffect(() => {
    if (jump.current) {
      jump.current = false
      if (pageIndex === 0) article.current?.scrollIntoView?.({ block: 'start' })
      else current.current?.scrollIntoView?.({ block: 'center' })
      jumpOffset.current = window.scrollY
    }
  }, [pageIndex])
  useEffect(() => {
    if (chosen) return
    function track() {
      // A jump already selected its destination, even if the browser could not center it.
      if (window.scrollY === jumpOffset.current) return
      jumpOffset.current = null
      const items = article.current?.querySelectorAll<HTMLElement>('[data-paragraph]')
      if (!items?.length) return

      const line = window.innerHeight * 0.44
      let index = -1
      let nearest = Infinity
      items.forEach((el, i) => {
        const rect = el.getBoundingClientRect()
        if (rect.bottom <= 0 || rect.top >= window.innerHeight || rect.height <= 0) return
        const distance = Math.max(rect.top - line, line - rect.bottom, 0)
        if (distance < nearest) {
          index = i
          nearest = distance
        }
      })
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight
      if (index >= 0 && maxScroll > 0 && window.scrollY >= maxScroll - 1) index = items.length - 1
      if (index >= 0 && index !== pageIndex) {
        setPageIndex(index)
        latest.current(index)
      }
    }
    window.addEventListener('scroll', track, { passive: true })
    return () => window.removeEventListener('scroll', track)
  }, [chosen, pageIndex])

  const turnTo = (index: number, autoPlay = false) => {
    jump.current = true
    select(index)
    if (autoPlay) startListening(index)
    else pause()
  }

  const goBack = () => {
    if (pageIndex <= 0) return
    turnTo(pageIndex - 1)
  }

  const goForward = () => {
    if (pageIndex >= total - 1) {
      pause()
      onFinish()
      return
    }
    turnTo(pageIndex + 1, true)
  }

  function select(i: number) {
    if (i === pageIndex) return
    setPageIndex(i)
    onPageChange(i)
  }
  function listen(i: number) {
    if (playing && i === listeningIndex) {
      pause()
      return
    }
    select(i)
    startListening(i)
  }

  function startListening(i: number) {
    pause()
    const p = story.pages[i]
    if (!p || (!p.audioUrl && !speech.supported)) return
    setListeningIndex(i)
    if (p.audioUrl) player.play({ url: p.audioUrl, from: p.from, to: p.to, loop })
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
        {total > 0 && (
          <div className="reader-progress-row">
            <progress
              className="reader-progress"
              aria-label="阅读进度"
              aria-valuetext={`第 ${pageIndex + 1} 段，共 ${total} 段`}
              value={pageIndex + 1}
              max={total}
            />
            <span className="reader-count" aria-hidden="true">
              第 {pageIndex + 1} 段 · 共 {total} 段
            </span>
            <button
              type="button"
              className="reader-translation-switch"
              role="switch"
              aria-checked={showTranslation}
              onClick={() => setShowTranslation((shown) => !shown)}
            >
              中文翻译 <span aria-hidden="true">{showTranslation ? '开' : '关'}</span>
            </button>
          </div>
        )}
      </header>

      <article className="reader-page" ref={article} data-testid="reader-page">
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
          const speaking = playing && i === listeningIndex
          return (
            <Fragment key={i}>
              {i === Math.ceil(total / 2) && second?.imageUrl && (
                <img className="illustration" width="420" height="310" src={second.imageUrl} alt="" loading="lazy" />
              )}
              <div
                className="passage"
                data-paragraph={i}
                ref={active ? current : null}
                aria-current={active ? 'step' : undefined}
              >
                <div className="passage-content">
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
                  {showTranslation && active && (
                    <p lang="zh-Hans" className="passage-translation">
                      {p.translationZh || '这一段暂无中文译文'}
                    </p>
                  )}
                </div>
              </div>
              {p.imageUrl?.startsWith('/api/images/') && p.imageUrl !== first && (
                <img
                  className="illustration passage-illustration"
                  width="420"
                  height="310"
                  src={p.imageUrl}
                  alt=""
                  loading="lazy"
                />
              )}
            </Fragment>
          )
        })}
      </article>
      {player.failed && <p role="alert">录音加载失败，请刷新页面重试。</p>}
      {speech.error && <p role="alert">{speech.error}</p>}
      {total > 0 && (
        <footer className="reader-bottom">
          {(controls || hasParagraphAudio) && (
            <div className="reader-audio-settings" aria-label="朗读设置">
              {controls}
            </div>
          )}
          <div className="reader-navigation">
            <button className="reader-button" onClick={goBack} disabled={!pageIndex}>
              <ChevronLeft size={18} />
              上一段
            </button>
            {hasParagraphAudio && (
              <button
                type="button"
                className="reader-loop"
                aria-label="单段循环"
                aria-pressed={loop}
                title={loop ? '关闭单段循环' : '开启单段循环'}
                onClick={() => {
                  pause()
                  setLoop(!loop)
                }}
              >
                <Repeat2 size={18} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              className="reader-listen"
              onClick={() => (playing ? pause() : listen(pageIndex))}
              disabled={!playing && !story.pages[pageIndex]?.audioUrl && !speech.supported}
            >
              {playing ? <Pause size={18} /> : <Volume2 size={18} />}
              {playing ? (speakingCurrent ? '暂停当前句' : '暂停朗读') : '播放当前句'}
            </button>
            <button className={`reader-button${pageIndex === total - 1 ? ' reader-play' : ''}`} onClick={goForward}>
              {pageIndex === total - 1 ? <><Check size={18} />读完了</> : <>下一段<ChevronRight size={18} /></>}
            </button>
          </div>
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
