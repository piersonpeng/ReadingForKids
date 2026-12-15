import { z } from 'zod'

export const voices = { female: '女声', male: '男声' }
export const voiceSchema = z.enum(['female', 'male'])
export type Voice = z.infer<typeof voiceSchema>
export const maxAudioBytes = 16 * 1024 * 1024
export const trackSchema = z.object({
  id: z.uuid(),
  voice: voiceSchema,
  source: z.enum(['upload', 'minimax']),
  speed: z.number().optional(),
  bytes: z.number().int().positive(),
  duration: z.number().positive(),
  timing: z.enum(['word', 'paragraph', 'none']),
})
export type Track = z.infer<typeof trackSchema>
export type Timing = {
  start: number
  end: number
  words: { text: string; start: number; end: number }[]
}
export const audioPath = (id: string) => '/api/audio/' + id + '.mp3'
