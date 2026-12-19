import type { Story } from '../types'
import { label, type Catalog } from '../catalog'
import { realStory } from './realStory'
import { glossary, readingWords } from './dictionary'

export function publishedStories(data: Catalog): Story[] {
  return data.stories
    .filter((s) => s.published)
    .map((s) => {
      const book = data.books.find((b) => b.id === s.bookId)!
      const unit = book.units.find((u) => u.position === s.position)!
      const dictionary = glossary(book, unit.position, s.words)
      const used = new Set(readingWords(s.pages))
      const recorded =
        s.id === realStory.id && s.pages.join('\n') === realStory.pages.map((p) => p.text).join('\n')
      const translations = new Map(s.translations?.map(({ text, zh }) => [text, zh]))
      const pages = recorded
        ? realStory.pages
        : s.pages.map((text) => ({ text, words: [], duration: null, audioUrl: null, imageUrl: null }))
      return {
        id: s.id,
        tracks:s.tracks,
        title: s.title,
        fixture: false,
        course: {
          publisher: book.publisher,
          gradeLevel: book.gradeLevel,
          term: book.term,
          sequence: data.books.indexOf(book),
          title: label(book),
        },
        unitTitle: unit.title,
        unitPosition: s.position,
        coverUrl: recorded ? realStory.coverUrl : s.coverUrl ?? null,
        pages: pages.map((page, index) => ({
          ...page,
          imageUrl: recorded ? page.imageUrl : s.illustrations?.find((image) => image.page === index)?.url ?? null,
          translationZh: translations.get(page.text),
        })),
        words: [...dictionary].filter(([key]) => used.has(key)).map(([, entry]) => entry),
      }
    })
}
