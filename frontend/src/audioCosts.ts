export type Charge = {
  id: string
  storyId: string
  title: string
  time: string
  provider: 'doubao' | 'minimax'
  model: string
  requestId?: string
  quantity?: number
  rate: number | null
  actual?: number
  basis?: 'provider' | 'file' | 'text'
  completed?: boolean
}

export type Costs = {
  doubaoRate: number
  minimaxRate: number | null
  configured: boolean
  entries: Charge[]
  drafts: { storyId: string; prompts: string[] }[]
}

export const yuan = (value: number) => '¥' + value.toFixed(4).replace(/(\.\d\d)0{1,2}$/, '$1')
export function durationLabel(seconds: number) {
  const n = Math.ceil(seconds)
  return (n >= 60 ? Math.floor(n / 60) + ' 分 ' : '') + n % 60 + ' 秒'
}
export function chargeAmount(entry: Charge) {
  if (entry.actual !== undefined) return entry.actual
  if (entry.rate === null || entry.quantity === undefined) return null
  return entry.rate * entry.quantity / (entry.provider === 'doubao' ? 60000 : 10000)
}
export function totalCost(entries: Charge[]) {
  let actual = 0, calculated = 0, unknown = 0
  for (const entry of entries) {
    const value = chargeAmount(entry)
    if (value === null) unknown++
    else if (entry.actual !== undefined) actual += value
    else calculated += value
  }
  return { actual, calculated, unknown, sum: actual + calculated }
}

export const maxPrompt = 10000
const instructions = `为小学英语学习者制作一段生动的英语有声故事。使用自然美式英语，每分钟约 90 个单词。只朗读下方英文正文，逐字保留全部旁白和对白，不添加标题、说明或其他台词。
旁白用温暖、沉稳的成年女声。根据上下文为引号内的对白分配不同角色，孩子用清晰自然的童声。同一角色始终保持相同音色。引号外的提示语由旁白轻快带过。角色依剧情表现期待、迟疑或惊喜，重点词稍放慢，转折处短暂停顿。人声清晰，彼此不重叠。音效只在句间轻轻出现，不用背景音乐。

英文正文
`
export function estimateSeconds(pages: string[], speed = 1) {
  const words = pages.join(' ').match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0
  return Math.max(1, Math.ceil(words * 60 / (90 * speed)))
}

// Keep complete reading paragraphs together and leave room for acting notes.
export function promptGroups(pages: string[]) {
  const groups: string[][] = []
  for (const page of pages) {
    const last = groups.at(-1)
    if (!last || estimateSeconds([...last, page]) > 300 ||
        instructions.length + [...last, page].join('\n').length > 8000) groups.push([page])
    else last.push(page)
  }
  return groups.map((group) => ({
    pages: group, prompt: instructions + group.join('\n'), seconds: estimateSeconds(group),
  }))
}
