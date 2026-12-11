/**
 * The sentence on a page, with its words.
 *
 * Every word is a button the child can tap, and the word being read is
 * marked with `aria-current` so the stylesheet can highlight it. When the
 * words cannot be tapped the page is a plain paragraph.
 */

import { Fragment } from 'react'
import type { DisplayWord } from '../content/words'

export interface StoryTextProps {
  text: string
  words: DisplayWord[]
  activeIndex: number                    // -1 when nothing is being read
  onWordTap?: (word: DisplayWord, index: number) => void
}

/**
 * A teaching word keeps its punctuation outside the button: the dotted
 * underline stops at the word itself, and the button is named for the word
 * alone rather than for the word and its full stop.
 */
function splitPunctuation(token: string): { word: string; punctuation: string } {
  const match = /^(.*?)([.,!?;:…]+)$/.exec(token)
  if (!match || match[1].length === 0) return { word: token, punctuation: '' }
  return { word: match[1], punctuation: match[2] }
}

export function StoryText({ text, words, activeIndex, onWordTap }: StoryTextProps) {
  if (!onWordTap || words.length === 0) {
    return <p className="story-text">{text}</p>
  }

  return (
    <p className="story-text">
      {words.map((word, index) => {
        const parts = word.extension
          ? splitPunctuation(word.text)
          : { word: word.text, punctuation: '' }

        return (
          <Fragment key={index}>
            <button
              type="button"
              className={word.extension ? 'extension' : undefined}
              aria-current={index === activeIndex ? 'true' : undefined}
              onClick={() => onWordTap(word, index)}
            >
              {parts.word}
            </button>
            {parts.punctuation}
            {index < words.length - 1 ? ' ' : ''}
          </Fragment>
        )
      })}
    </p>
  )
}
