/**
 * The bookshelf: the first screen the child sees.
 *
 * It shows how many stories have been read, offers the story that was left
 * unfinished, and lays every story out under the textbook it comes from.
 */

import { Picture } from '../components/Picture'
import { volumes } from '../content/library'
import { finishedCount, pageReached, storyInProgress, type Progress } from '../progress/progress'
import type { Story } from '../types'

export interface BookshelfProps {
  stories: Story[]
  progress: Progress
  onOpen(storyId: string): void
}

/**
 * The card that offers the story the child was reading: where they got to,
 * and a button to carry on from there.
 */
function KeepReading({
  story,
  progress,
  onOpen,
}: {
  story: Story
  progress: Progress
  onOpen(storyId: string): void
}) {
  const total = story.pages.length
  // The stored page can point past the last page, if the story was longer
  // before, so it is clamped to the pages this story has now.
  const page = Math.min(pageReached(progress, story.id) + 1, Math.max(total, 1))

  return (
    <section className="keep-reading">
      <Picture url={story.coverUrl} alt={story.title} />
      <div className="keep-reading-text">
        <p className="keep-reading-title">{story.title}</p>
        <p className="keep-reading-page">
          读到第 {page} 页，共 {total} 页
        </p>
      </div>
      <button type="button" className="keep-reading-button" onClick={() => onOpen(story.id)}>
        继续读
      </button>
    </section>
  )
}

/** One cover on the shelf: the picture, the title, and the badge for a fixture. */
function Cover({ story, onOpen }: { story: Story; onOpen(storyId: string): void }) {
  return (
    <button type="button" className="cover" onClick={() => onOpen(story.id)}>
      <Picture url={story.coverUrl} alt={story.title} />
      <span className="cover-title">{story.title}</span>
      {story.fixture && <span className="cover-badge">示例</span>}
    </button>
  )
}

export function Bookshelf({ stories, progress, onOpen }: BookshelfProps) {
  const continuing = storyInProgress(progress, stories)

  return (
    <div className="bookshelf">
      <header className="bookshelf-header">
        <h1>我的书架</h1>
        <p className="bookshelf-count">已读 {finishedCount(progress, stories)} 本</p>
      </header>

      {continuing && <KeepReading story={continuing} progress={progress} onOpen={onOpen} />}

      {volumes(stories).map((volume) => (
        <section className="volume" key={volume.course.title}>
          <h2>{volume.course.title}</h2>
          <div className="shelf-grid">
            {volume.stories.map((story) => (
              <Cover key={story.id} story={story} onOpen={onOpen} />
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}
