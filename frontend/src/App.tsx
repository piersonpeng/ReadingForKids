/**
 * The app: the screen the child is on, the progress they have made, and the
 * one audio element every screen speaks through.
 *
 * Only one screen is mounted at a time, so the reader, the finish screen and
 * the whole story never hold the audio element at the same time.
 */

import { useRef, useState } from 'react'
import { createAudio, type AudioLike } from './audio/audioLike'
import { stories, storyById } from './content/library'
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
  | { name: 'whole'; storyId: string }

export function App() {
  const [screen, setScreen] = useState<Screen>({ name: 'shelf' })
  const [progress, setProgress] = useState<Progress>(() => loadProgress())
  /**
   * The progress as it is right now. The handlers read this, not the state
   * they were made with, so a change is never lost when two of them land in
   * the same tick.
   */
  const progressRef = useRef(progress)
  /** The one audio element the whole app speaks through. */
  const [audio] = useState<AudioLike>(() => createAudio())

  /** Writes the progress down and shows it. */
  const commit = (next: Progress) => {
    progressRef.current = next
    saveProgress(next)
    setProgress(next)
  }

  /** The child starts a story: stamp it as opened, and open the reader. */
  const openStoryFromShelf = (storyId: string) => {
    if (!storyById(storyId)) return
    commit(openStory(progressRef.current, storyId, Date.now()))
    setScreen({ name: 'reader', storyId })
  }

  /** The child turned to a page: keep how far they got. */
  const turnToPage = (storyId: string, pageIndex: number) => {
    commit(reachPage(progressRef.current, storyId, pageIndex))
  }

  /** The child reached the end of the story. */
  const finishTheStory = (storyId: string) => {
    commit(finishStory(progressRef.current, storyId))
    setScreen({ name: 'finish', storyId })
  }

  const story = screen.name === 'shelf' ? null : storyById(screen.storyId)

  /**
   * The screen the app is on. Only one of them is mounted at a time, so the
   * audio element is never held by two players at once.
   */
  function renderScreen() {
    if (screen.name === 'shelf' || story === null) {
      return (
        <Bookshelf
          stories={stories}
          progress={progress}
          onOpen={openStoryFromShelf}
        />
      )
    }

    if (screen.name === 'reader') {
      return (
        <Reader
          key={story.id}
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
          onWholeStory={() => setScreen({ name: 'whole', storyId: story.id })}
          audio={audio}
        />
      )
    }

    return (
      <WholeStory
        story={story}
        onClose={() => setScreen({ name: 'finish', storyId: story.id })}
        audio={audio}
      />
    )
  }

  return <div className="reading-column">{renderScreen()}</div>
}
