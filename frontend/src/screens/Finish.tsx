import { useSpeech } from '../audio/useSpeech'
/**
 * The finish screen: the story is over.
 *
 * It celebrates the story that was read, says how many books the child has
 * finished, and lists the words the story was going to teach — each one with
 * its sound, its meaning and the bridge line that ties it to what the child
 * already knows. A speaker beside every word says it the way the story says
 * it, from the page the word is spoken on.
 */

import { useMemo } from 'react'
import type { AudioLike } from '../audio/audioLike'
import { usePlayer } from '../audio/usePlayer'
import { hasCompleteAudio } from '../content/library'
import { findSpokenWord, type SpokenWord } from '../content/words'
import type { Story, WordEntry } from '../types'

export interface FinishProps {
  story: Story
  finishedCount: number
  onBackToShelf(): void
  onWholeStory(): void
  /** The audio element of the app; a new one is made when it is not given. */
  audio?: AudioLike
}

/**
 * One new word: the word itself, how to say it, what it means, and the line
 * that ties it to the words the child knows. The speaker is only there when
 * the story says the word out loud — a button that could never make a sound
 * would only disappoint.
 */
function NewWord({
  entry,
  spoken,
  onPlay,
}: {
  entry: WordEntry
  spoken: SpokenWord | null
  onPlay(spoken: SpokenWord): void
}) {
  const speech = useSpeech()
  return (
    <li className="finish-word">
      <div className="finish-word-info">
        <p className="finish-word-name">{entry.word}</p>
        <p className="finish-word-phonetic">{entry.phonetic}</p>
        <p className="finish-word-meaning">{entry.meaningZh}</p>
        {entry.hintZh !== null && <p className="finish-word-hint">{entry.hintZh}</p>}
      </div>
      {(spoken || speech.supported) && (
        <button
          type="button"
          className="finish-word-listen"
          onClick={() => (spoken ? onPlay(spoken) : speech.say([entry.word]))}
        >
          听 {entry.word}
        </button>
      )}
    </li>
  )
}

export function Finish({ story, finishedCount, onBackToShelf, onWholeStory, audio }: FinishProps) {
  const player = usePlayer(audio)
  const { play } = player

  /**
   * The words the story was going to teach, each with the place it is
   * spoken, when the story says it out loud at all. It is worked out once:
   * the player redraws the screen many times a second while a word is
   * playing, and the answer never changes.
   */
  const newWords = useMemo(
    () =>
      story.words
        .filter((entry) => entry.kind === 'extension')
        .map((entry) => ({ entry, spoken: findSpokenWord(story, entry.word) })),
    [story],
  )

  /** Says the word the way the story says it, from the page it is spoken on. */
  const sayWord = (spoken: SpokenWord) => {
    play({ url: spoken.audioUrl, from: spoken.start, to: spoken.end })
  }

  return (
    <div className="finish">
      <header className="finish-header">
        <h1 className="finish-title">读完啦！</h1>
        <p className="finish-story-title">{story.title}</p>
        <p className="finish-count">已读 {finishedCount} 本</p>
      </header>

      {newWords.length > 0 && (
        <section className="finish-words">
          <h2 className="finish-words-title">新单词</h2>
          <ul className="finish-word-list">
            {newWords.map(({ entry, spoken }) => (
              <NewWord key={entry.word} entry={entry} spoken={spoken} onPlay={sayWord} />
            ))}
          </ul>
        </section>
      )}

      <div className="finish-actions">
        {(story.recording || hasCompleteAudio(story) || window.speechSynthesis) && (
          <button type="button" className="finish-button finish-whole" onClick={onWholeStory}>
            全文跟读
          </button>
        )}
        <button type="button" className="finish-button" onClick={onBackToShelf}>
          回书架
        </button>
      </div>
    </div>
  )
}
