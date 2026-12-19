import type { Speaker, Track } from './narration.ts'

export type Passage = { text: string; dialogue: boolean; name?: string }
const verb = '(?:said|says|asked|asks|answered|answers|replied|replies|cried|cries|shouted|shouts|whispered|whispers|called|calls|yelled|yells|laughed|laughs|exclaimed|exclaims|added|adds|suggested|suggests)'
const subject = "([A-Z][a-z]+(?:[-'][A-Z][a-z]+)?|[Ss]he|[Hh]e|[Ii]t|[Tt]hey|[Ww]e|[Yy]ou|I)"
const tag = '(?:' + subject + '\\s+' + verb + '|' + verb + '\\s+' + subject + ')'
const introduction = new RegExp('(?:^|\\s)' + tag + '\\s*[,：:]$')
const attribution = new RegExp('^' + tag + '(?=[.,!?;:]|\\s|$)')
const continuation = new RegExp('^' + tag + '[.,]$')
const ambiguous = /^(?:she|he|it|they|we|you|i|the|this|that|then|who|someone|everyone|one)$/i

// Use only cues adjacent to this quote. A bare reporting clause between
// quotes may continue the same turn, but a new explicit attribution wins.
export function splitDialogue(page: string): Passage[] {
  const parts: Passage[] = []
  let cursor = 0
  function append(text: string, dialogue: boolean) {
    text = text.trim()
    if (text) parts.push({ text, dialogue })
  }
  for (const match of page.matchAll(/"[^"\n]+"|“[^”\n]+”/g)) {
    if (!/[\p{L}\p{N}]/u.test(match[0])) continue
    const before = page.slice(cursor, match.index)
    if (parts.length && before && !/[\p{L}\p{N}]/u.test(before))
      parts[parts.length - 1].text += before.trimEnd()
    else append(before, false)
    append(match[0], true)
    cursor = match.index! + match[0].length
  }
  const tail = page.slice(cursor)
  if (parts.length && !/[\p{L}\p{N}]/u.test(tail)) parts[parts.length - 1].text += tail.trimEnd()
  else append(tail, false)

  for (const [i, part] of parts.entries()) {
    if (!part.dialogue) continue
    const before = parts[i - 1]?.dialogue === false ? parts[i - 1].text : ''
    const after = parts[i + 1]?.dialogue === false ? parts[i + 1].text : ''
    const cue = before.match(introduction) ?? after.match(attribution)
    if (cue) {
      const name = cue[1] ?? cue[2]
      if (!ambiguous.test(name)) part.name = name
    } else if (parts[i - 2]?.dialogue && continuation.test(before)) {
      part.name = parts[i - 2].name
    }
  }
  return parts
}

export type Segment = NonNullable<Track['segments']>[number]
export function segmentSpeakers(segment: Segment): Speaker[] {
  if ('parts' in segment) return segment.parts
  return [{ id: segment.speakerId, name: segment.speakerName, voiceId: segment.voiceId }]
}

export function nextVoice(speakers: Speaker[]): Speaker['voiceId'] {
  const used = new Set(speakers.map((s) => s.voiceId))
  const options = ['cute_boy', 'English_radiant_girl', 'lovely_girl', 'Cute_Elf', 'Sweet_Girl', 'English_Gentle-voiced_man'] as const
  return options.find((voice) => !used.has(voice)) ?? 'Sweet_Girl'
}

export function prepareDialogue(pages: string[], saved: Segment[] = [], pageSpeakers: string[] = []) {
  const passages = pages.map(splitDialogue)
  const cast = new Map(saved.flatMap(segmentSpeakers).map((s) => [s.id, s]))
  if (!cast.has('narrator') && cast.size < 12)
    cast.set('narrator', { id: 'narrator', name: '旁白', voiceId: 'English_Graceful_Lady' })

  function add(name: string) {
    const existing = [...cast.values()].find((s) => s.name === name)
    if (existing) return existing.id
    if (cast.size >= 12 || name.length > 40) return ''
    let id = 'character'
    for (let n = 2; cast.has(id); n++) id = 'character-' + n
    const voiceId = nextVoice([...cast.values()])
    cast.set(id, { id, name, voiceId })
    return id
  }
  const assignments = passages.map((parts, page) => {
    const segment = saved.find((s) => s.pageStart === page)
    const previous = segment && segmentSpeakers(segment)
    if (previous?.length === parts.length) return previous.map((speaker) => speaker.id)
    return parts.map((part) => {
      if (!part.dialogue) return cast.has('narrator') ? 'narrator' : ''
      const planned = pageSpeakers[page]?.trim()
      const name = part.name ?? (planned ? planned : '')
      return name ? add(name) : ''
    })
  })
  if (cast.size === 1) add('角色一')
  return { passages, speakers: [...cast.values()], assignments }
}
