import { z } from 'zod'

export const voices = { female: '女声', male: '男声', ensemble: '多人配音', doubao: '豆包故事剧' }
export const voiceSchema = z.enum(['female', 'male', 'ensemble', 'doubao'])
export type Voice = z.infer<typeof voiceSchema>
export const voicePresets = [
  { id: 'Sweet_Girl', name: 'Sweet Girl · 甜美女孩' },
  { id: 'cute_boy', name: 'Cute Boy · 可爱男童' },
  { id: 'lovely_girl', name: 'Lovely Girl · 萌萌女童' },
  { id: 'English_radiant_girl', name: 'Radiant Girl · 活泼女孩' },
  { id: 'Cute_Elf', name: 'Cute Elf · 可爱精灵' },
  { id: 'English_Graceful_Lady', name: 'Graceful Lady · 温柔女声' },
  { id: 'English_Gentle-voiced_man', name: 'Gentle-voiced Man · 温和男声' },
] as const
// Keep old recordings readable even if a preset is retired.
export const voicePresetSchema = z.enum(['English_Sweet_Girl', ...voicePresets.map((voice) => voice.id)])
export const speakerSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().trim().min(1).max(40),
  voiceId: voicePresetSchema,
})
export type Speaker = z.infer<typeof speakerSchema>
const clipSchema = z.object({
  id: z.uuid(),
  pageStart: z.number().int().nonnegative(),
  pageEnd: z.number().int().positive(),
  bytes: z.number().int().positive(),
  duration: z.number().positive(),
  timing: z.enum(['word', 'paragraph', 'none']),
})
export const segmentSchema = z.union([
  clipSchema.extend({ parts: z.array(speakerSchema).min(1).max(600) }),
  clipSchema.extend({
    speakerId: speakerSchema.shape.id,
    speakerName: speakerSchema.shape.name,
    voiceId: voicePresetSchema,
  }),
])
export const maxAudioBytes = 16 * 1024 * 1024
export const trackSchema = z.object({
  id: z.uuid(),
  voice: voiceSchema,
  segments: z.array(segmentSchema).max(100).optional(),
  source: z.enum(['upload', 'minimax', 'doubao']),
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
