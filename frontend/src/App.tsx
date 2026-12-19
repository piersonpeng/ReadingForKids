import { useNarration } from './audio/useNarration'
import { activateUser, restoreProgress, syncStory } from './progress/sync'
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
  saveUserProgress,
  loadUserProgress,
  type Progress,
} from './progress/progress'
import { Bookshelf } from './screens/Bookshelf'
import { Finish } from './screens/Finish'
import { Reader } from './screens/Reader'
import { WholeStory } from './screens/WholeStory'
import type { PublicUser } from './screens/AccountControl'
import { AccountControl } from './screens/AccountControl'
import { Welcome } from './screens/Welcome'

/** The screen the app is on. */
type Screen =
  | { name: 'shelf' }
  | { name: 'reader'; storyId: string }
  | { name: 'finish'; storyId: string }
  | { name: 'whole'; storyId: string; from: 'finish' | 'shelf' }

function route() {
  return ['home', 'admin', 'books', 'likes'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'shelf'
}
export function App({
  initial = seed,
  restored,
  sync = false,
  initialUser = null,
}: {
  initial?: Catalog
  restored?: Progress
  sync?: boolean
  initialUser?: PublicUser | null
}) {
  const [data, setData] = useState(initial)
  const [tab, setTab] = useState(route)
  const [user, setUser] = useState<PublicUser | null>(initialUser)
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
  const [progress, setProgress] = useState<Progress>(() => restored ?? (initialUser ? loadUserProgress(initialUser.id) : loadProgress()))
  const [offline, setOffline] = useState(sync && !!initialUser && !restored)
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
    if (user) {
      saveUserProgress(user.id, next)
      if (sync) void syncStory(id, next).catch(() => setOffline(true))
    } else saveProgress(next)
    progressRef.current = next
    setProgress(next)
  }

  async function changeUser(next: PublicUser | null) {
    if (next) {
      try {
        const merged = await activateUser(next.id, loadProgress())
        setUser(next)
        progressRef.current = merged
        setProgress(merged)
        setOffline(false)
      } catch {
        const local = mergeProgress(loadUserProgress(next.id), loadProgress())
        saveUserProgress(next.id, local)
        setUser(next)
        progressRef.current = local
        setProgress(local)
        setOffline(true)
      }
    } else {
      const guest = loadProgress()
      setUser(null)
      progressRef.current = guest
      setProgress(guest)
      setOffline(false)
      if (tab === 'admin') {
        location.hash = 'shelf'
        setTab('shelf')
      }
    }
  }

  async function retry() {
    try {
      if (!user) return
      const merged = mergeProgress(progressRef.current, await restoreProgress(user.id))
      progressRef.current = merged
      setProgress(merged)
      saveUserProgress(user.id, merged)
      setOffline(false)
    } catch {
      setOffline(true)
    }
  }
  useEffect(() => {
    if (!offline) return
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [offline, user])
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
    { showRate: screen.name !== 'reader' },
  )

  function renderScreen() {
    if (tab === 'home') return <Welcome user={user} onAuthChange={changeUser} />
    if (tab === 'admin') return user?.role === 'admin'
      ? <Admin user={user} onAuthChange={changeUser} onChange={setData} />
      : <main className="empty"><h1>管理中心</h1><p>{user ? '此账号没有管理员权限。' : '请登录管理员账号后使用管理中心。'}</p><AccountControl user={user} changed={changeUser} /><a href="#shelf">返回书架</a></main>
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
          user={user}
          onAuthChange={changeUser}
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
          story={story}
          initialPage={pageReached(progress, story.id)}
          onPageChange={(pageIndex) => turnToPage(story.id, pageIndex)}
          onFinish={() => finishTheStory(story.id)}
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
        rate={rate}
        onProgress={(i) => turnToPage(story.id, i)}
        onComplete={() => commit(finishStory(progressRef.current, story.id), story.id)}
        story={story}
        onClose={() =>
          setScreen(
            screen.from === 'shelf'
              ? { name: 'shelf' }
              : { name: 'finish', storyId: story.id },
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
