import { useNarration } from './audio/useNarration'
import { restoreProgress, syncStory } from './progress/sync'
import { mergeProgress } from './progress/progress'
import { useEffect, useMemo } from 'react'
import { Admin } from './screens/Admin'
import { publishedStories } from './content/adapt'
import { seed, type Catalog } from './catalog'
/**
 * The app: the screen the child is on, the progress they have made, and the
 * one audio element every screen speaks through.
 *
 * Only one screen is mounted at a time, so the reader, the finish screen and
 * the whole story never hold the audio element at the same time.
 */

import { useRef, useState } from 'react'
import { createAudio, type AudioLike } from './audio/audioLike'
import {
  finishStory,
  finishedCount,
  loadProgress,
  openStory,
  pageReached,
  reachPage,
  saveProgress,
  type Progress,
} from './progress/progress'
import { Bookshelf } from './screens/Bookshelf'
import { Finish } from './screens/Finish'
import { Reader } from './screens/Reader'
import { WholeStory } from './screens/WholeStory'

/** The screen the app is on. */
type Screen =
  | { name: 'shelf' }
  | { name: 'reader'; storyId: string }
  | { name: 'finish'; storyId: string }
  | { name: 'whole'; storyId: string; from: 'reader' | 'finish' | 'shelf' }

function route() {
  return ['admin', 'books', 'likes'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'shelf'
}
export function App({
  initial = seed,
  restored,
  sync = false,
}: {
  initial?: Catalog
  restored?: Progress
  sync?: boolean
}) {
  const [data, setData] = useState(initial)
  const [tab, setTab] = useState(route)
  const stories = useMemo(() => publishedStories(data), [data])
  const storyById = (id: string) => stories.find((s) => s.id === id) ?? null
  useEffect(() => {
    function change() {
      setScreen({ name: 'shelf' })
      setTab(route())
    }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  const [selection, setSelection] = useState({ bookId: '', position: 0, filter: '全部故事', query: '' })
  const [screen, setScreen] = useState<Screen>({ name: 'shelf' })
  const [progress, setProgress] = useState<Progress>(() => restored ?? loadProgress())
  const [offline, setOffline] = useState(sync && !restored)
  /**
   * The progress as it is right now. The handlers read this, not the state
   * they were made with, so a change is never lost when two of them land in
   * the same tick.
   */
  const progressRef = useRef(progress)
  /** The one audio element the whole app speaks through. */
  const [audio] = useState<AudioLike>(() => createAudio())

  /** Writes the progress down and shows it. */
  const commit = (next: Progress, id: string) => {
    if (sync) void syncStory(id, next).catch(() => setOffline(true))
    progressRef.current = next
    saveProgress(next)
    setProgress(next)
  }

  async function retry() {
    try {
      const merged = mergeProgress(progressRef.current, await restoreProgress())
      progressRef.current = merged
      setProgress(merged)
      saveProgress(merged)
      setOffline(false)
    } catch {
      setOffline(true)
    }
  }
  useEffect(() => {
    if (!offline) return
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [offline])
  /** The child starts a story: stamp it as opened, and open the reader. */
  const openStoryFromShelf = (storyId: string) => {
    if (!storyById(storyId)) return
    commit(openStory(progressRef.current, storyId, Date.now()), storyId)
    setScreen({ name: 'reader', storyId })
  }

  /** The child turned to a page: keep how far they got. */
  const turnToPage = (storyId: string, pageIndex: number) => {
    commit(reachPage(progressRef.current, storyId, pageIndex), storyId)
  }

  /** The child reached the end of the story. */
  const finishTheStory = (storyId: string) => {
    commit(finishStory(progressRef.current, storyId), storyId)
    setScreen({ name: 'finish', storyId })
  }

  const { story, controls, rate } = useNarration(
    screen.name === 'shelf' ? null : storyById(screen.storyId),
  )

  function renderScreen() {
    if (tab === 'admin') return <Admin onChange={setData} />
    if (screen.name === 'shelf' || story === null) {
      return (
        <Bookshelf
          selection={selection}
          remember={setSelection}
          books={data.books}
          tab={tab}
          navigate={(t) => {
            location.hash = t
            setTab(t)
          }}
          onListen={(storyId) => {
            commit(openStory(progressRef.current, storyId, Date.now()), storyId)
            setScreen({ name: 'whole', storyId, from: 'shelf' })
          }}
          stories={stories}
          progress={progress}
          onOpen={openStoryFromShelf}
        />
      )
    }

    if (screen.name === 'reader') {
      return (
        <Reader
          key={story.recording ?? story.id}
          controls={controls}
          rate={rate}
          story={story}
          initialPage={pageReached(progress, story.id)}
          onPageChange={(pageIndex) => turnToPage(story.id, pageIndex)}
          onFinish={() => finishTheStory(story.id)}
          onWholeStory={() => setScreen({ name: 'whole', storyId: story.id, from: 'reader' })}
          onExit={() => setScreen({ name: 'shelf' })}
          audio={audio}
        />
      )
    }

    if (screen.name === 'finish') {
      return (
        <Finish
          story={story}
          finishedCount={finishedCount(progress, stories)}
          onBackToShelf={() => setScreen({ name: 'shelf' })}
          onWholeStory={() => setScreen({ name: 'whole', storyId: story.id, from: 'finish' })}
          audio={audio}
        />
      )
    }

    return (
      <WholeStory
        key={story.recording ?? story.id}
        controls={controls}
        rate={rate}
        onProgress={(i) => turnToPage(story.id, i)}
        onComplete={() => commit(finishStory(progressRef.current, story.id), story.id)}
        story={story}
        onClose={() =>
          setScreen(
            screen.from === 'shelf'
              ? { name: 'shelf' }
              : screen.from === 'finish'
                ? { name: 'finish', storyId: story.id }
                : { name: 'reader', storyId: story.id },
          )
        }
        audio={audio}
      />
    )
  }

  return (
    <div className={screen.name === 'shelf' || !story ? '' : 'reading-column'}>
      {offline && tab !== 'admin' && (
        <div className="sync-warning" role="status">
          进度暂未同步 <button onClick={retry}>重试</button>
        </div>
      )}
      {renderScreen()}
    </div>
  )
}
