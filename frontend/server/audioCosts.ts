import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Charge, Costs } from '../src/audioCosts.ts'
import type { Catalog, Item } from '../src/catalog.ts'

export const digest = (data: unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex')
type Book = {
  prices?: { doubaoRate: number; minimaxRate: number | null }
  entries: Charge[]
  drafts: { storyId: string; pagesHash: string; prompts: string[] }[]
}
function price(value: string | undefined, fallback: number | null) {
  return value?.trim() && Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : fallback
}

export function audioCosts(folder: string, env: Record<string, string>) {
  const file = join(folder, 'audio-costs.json')
  const defaults = {
    doubaoRate: price(env.DOUBAO_YUAN_PER_MINUTE, 1)!,
    minimaxRate: price(env.MINIMAX_YUAN_PER_10K_CHARS, null),
  }
  function read(): Book {
    return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { entries: [], drafts: [] }
  }
  function store(book: Book) {
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
    const temp = file + '.' + randomUUID()
    writeFileSync(temp, JSON.stringify(book), { mode: 0o600 })
    renameSync(temp, file)
  }
  return {
    prices() {
      return read().prices ?? defaults
    },
    setPrices(prices: NonNullable<Book['prices']>) {
      const book = read()
      book.prices = prices
      store(book)
    },
    summary(catalog: Catalog): Costs {
      const { entries, drafts, prices = defaults } = read()
      return {
        entries, ...prices, configured: !!env.ARK_API_KEY,
        drafts: drafts.filter((draft) => {
          const story = catalog.stories.find((s) => s.id === draft.storyId)
          return story && digest(story.pages) === draft.pagesHash
        }).map(({ storyId, prompts }) => ({ storyId, prompts })),
      }
    },
    saveDraft(story: Item, prompts: string[]) {
      const book = read()
      book.drafts = book.drafts.filter((d) => d.storyId !== story.id)
      book.drafts.push({ storyId: story.id, pagesHash: digest(story.pages), prompts })
      store(book)
    },
    reconcile(id: string, actual: number) {
      const book = read()
      const entry = book.entries.find((e) => e.id === id)
      if (!entry) throw new Error('找不到该笔费用')
      entry.actual = actual
      store(book)
    },
    // Reserve a row before contacting a paid service. A timeout or a restart
    // leaves an unresolved row for reconciliation instead of reporting zero.
    begin(story: Item, provider: Charge['provider'], model: string, quotedRate?: number) {
      const book = read()
      const { doubaoRate, minimaxRate } = book.prices ?? defaults
      const id = randomUUID()
      book.entries.unshift({
        id, storyId: story.id, title: story.title, time: new Date().toISOString(),
        provider, model, rate: provider === 'doubao' ? quotedRate ?? doubaoRate : minimaxRate,
      })
      store(book)
      return (patch: Partial<Pick<Charge, 'quantity' | 'requestId' | 'basis' | 'completed'>>) => {
        const current = read()
        const entry = current.entries.find((e) => e.id === id)!
        Object.assign(entry, patch)
        store(current)
      }
    },
  }
}
export type AudioCosts = ReturnType<typeof audioCosts>
