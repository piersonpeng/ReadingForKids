import { z } from 'zod'

const detail = z.string().trim().min(1).max(400)
const word = z.string().trim().min(1).max(160)
const speaker = z.string().trim().min(1).max(40)
export const outlineSchema = z.object({
  storyIdea: detail,
  setting: detail,
  characters: z.array(z.object({ name: speaker, wants: detail })).min(2).max(3),
  opening: detail,
  beats: z.array(detail).min(1).max(8),
  keyDialogue: z.array(z.object({ speaker, line: detail, effect: detail })).min(2).max(5)
    .refine((lines) => new Set(lines.map((line) => line.speaker.toLowerCase())).size >= 2),
  ending: detail,
  targetWords: z.array(word).min(1).max(3),
  reviewWords: z.array(z.object({ position: z.number().int().positive(), word })).max(2),
  newWords: z.array(word.regex(/^[a-z]+(?:['’-][a-z]+)*$/i)).max(3),
})
export type Outline = z.infer<typeof outlineSchema>
export const editorialIssues = z.array(z.object({
  line: z.number().int().min(0).max(100),
  message: detail,
})).max(30)
export const englishSchema = z.object({
  title: word.regex(/[a-z]/i),
  pages: z.array(z.string().trim().min(1).max(600).regex(/[a-z]/i).regex(/^[^\n\r\p{Script=Han}]+$/u)).min(1).max(100),
})
export const generationSchema = z.object({
  outline: outlineSchema,
  status: z.enum(['passed', 'edited', 'retained', 'unavailable', 'stale']),
  issues: editorialIssues,
  warnings: z.array(detail).max(20),
  original: englishSchema.optional(),
  speakers: z.array(z.string().max(40)).max(100).optional(),
})
export type Generation = z.infer<typeof generationSchema>

// Match a word or phrase within a single reading line, never across a page break.
const canonical = (text: string) => (text.toLowerCase().replaceAll('’', "'").match(/[a-z]+(?:'[a-z]+)*|\d+/g) ?? []).join(' ')
export function hasWord(pages: string[], word: string) {
  const key = canonical(word)
  return !!key && pages.some((line) => (' ' + canonical(line) + ' ').includes(' ' + key + ' '))
}
