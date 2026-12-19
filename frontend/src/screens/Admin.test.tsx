import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi, afterEach } from 'vitest'
import { seed } from '../catalog'
import { Admin } from './Admin'
afterEach(() => vi.unstubAllGlobals())
test('a book with no units is selectable and the first unit unlocks generation without losing story edits', async () => {
  const book = { id: 'new', publisher: '新版', gradeLevel: '四年级', term: '上册', units: [] }
  const initial = { ...seed, books: [...seed.books, book] }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url, init) => Response.json(init.body ? JSON.parse(init.body) : initial)),
  )
  const user = userEvent.setup()
  render(<Admin onChange={() => {}} />)
  await user.selectOptions(await screen.findByLabelText('按教材筛选'), 'new')
  await user.click(screen.getByText('新建故事'))
  expect(screen.getByLabelText('教材版本')).toHaveValue('new')
  await user.selectOptions(screen.getByLabelText('教材版本'), 'pep1')
  await user.type(screen.getByLabelText('英文标题'), 'My Story')
  await user.selectOptions(screen.getByLabelText('教材版本'), 'new')
  await user.click(screen.getByText('添加首个单元'))
  fireEvent.change(screen.getByLabelText('单元名称'), { target: { value: 'Fruit' } })
  fireEvent.change(screen.getByLabelText(/^单词（/), { target: { value: 'apple：苹果' } })
  fireEvent.change(screen.getByLabelText(/^句式（/), { target: { value: 'I like ...' } })
  await user.click(screen.getByText('保存单元'))
  expect(await screen.findByDisplayValue('My Story')).toBeVisible()
  expect(screen.getByLabelText('目标单元')).toHaveValue('1')
  await user.click(screen.getByText('生成故事'))
  expect(screen.getByLabelText('教材版本')).toHaveValue('new')
  expect(screen.getByText('生成故事草稿')).toBeEnabled()
  expect(screen.getByLabelText('故事生成模型')).toHaveValue('minimax')
  await user.selectOptions(screen.getByLabelText('故事生成模型'), 'doubao')
  expect(screen.getByLabelText('故事生成模型')).toHaveValue('doubao')
})

test('sends the selected Doubao provider with the story generation request', async () => {
  const draft = { ...seed.stories[0], id: 'generated-draft', published: false }
  const request = vi.fn(async (url, init) => {
    if (url === '/api/generate') return Response.json({ draft, review: [] })
    return Response.json(init?.body ? { ...JSON.parse(init.body), revision: 1 } : seed)
  })
  vi.stubGlobal('fetch', request)
  const user = userEvent.setup()
  render(<Admin onChange={() => {}} />)
  await screen.findByLabelText('按教材筛选')
  await user.click(screen.getByText('生成故事'))
  await user.selectOptions(screen.getByLabelText('故事生成模型'), 'doubao')
  await user.click(screen.getByRole('button', { name: '生成故事草稿' }))
  expect(await screen.findByText('已保存草稿，请检查内容后发布')).toBeVisible()
  const generation = request.mock.calls.find(([url]) => url === '/api/generate')
  expect(JSON.parse(generation?.[1]?.body as string)).toMatchObject({ provider: 'doubao' })
})

test('pasted JSON is validated before preview and only saved on confirmation', async () => {
  const request = vi.fn(async (_url, init) => Response.json(init.body ? JSON.parse(init.body) : seed))
  vi.stubGlobal('fetch', request)
  const user = userEvent.setup()
  render(<Admin onChange={() => {}} />)
  await screen.findByLabelText('按教材筛选')
  await user.click(screen.getByText('教材管理'))
  await user.click(screen.getByText('新增或导入教材'))
  const input = screen.getByLabelText('教材 JSON 字符串')
  const submit = screen.getByText('导入 JSON')
  expect(submit).toBeDisabled()
  fireEvent.change(input, { target: { value: '{bad' } })
  await user.click(submit)
  expect(screen.getByRole('alert')).toHaveTextContent('JSON 语法错误')
  expect(input).toHaveValue('{bad')
  fireEvent.change(input, { target: { value: '{}' } })
  await user.click(submit)
  expect(screen.getByRole('alert')).toHaveTextContent('publisher')
  const book = { ...seed.books[0], publisher: '测试版' }
  fireEvent.change(input, { target: { value: JSON.stringify(book) } })
  await user.click(submit)
  expect(screen.queryByRole('alert')).toBeNull()
  expect(screen.getByLabelText('教材版本')).toHaveValue('测试版')
  expect(screen.getAllByLabelText('单元名称')).toHaveLength(book.units.length)
  expect(request).toHaveBeenCalledTimes(1)
  await user.click(screen.getByText('保存教材'))
  expect(await screen.findByText('测试版 三年级 上册')).toBeVisible()
  expect(request).toHaveBeenCalledTimes(2)
})

test('the editor shows unresolved words from a saved draft and updates them while editing', async () => {
  const draft = {
    ...seed.stories[0],
    title: 'Unknown words',
    pages: ['Mia smiles.'],
    words: [],
    published: false,
  }
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ ...seed, stories: [draft] })),
  )
  const user = userEvent.setup()
  render(<Admin onChange={() => {}} />)
  await user.click(await screen.findByText('编辑'))
  expect(screen.getByRole('status')).toHaveTextContent('mia、smiles')
  fireEvent.change(screen.getByLabelText(/^故事词典/), { target: { value: 'Mia：米娅\nsmiles：微笑' } })
  expect(screen.queryByText(/还没有中文释义/)).toBeNull()
})

test('the editor only saves translations tied to the current English passages', async () => {
  const draft = {
    ...seed.stories[0],
    pages: ['Mia smiles.', 'Tom waves.'],
    translations: [{ text: 'Mia smiles.', zh: '米娅笑了。' }],
    published: false,
  }
  const library = { ...seed, stories: [draft] }
  const request = vi.fn(async (_url, init) => Response.json(init.body ? JSON.parse(init.body) : library))
  vi.stubGlobal('fetch', request)
  const user = userEvent.setup()
  render(<Admin onChange={() => {}} />)
  await user.click(await screen.findByText('编辑'))
  await user.click(screen.getByText(/中文译文 ·/))
  expect(screen.getByLabelText(/第 1 段中文译文/)).toHaveValue('米娅笑了。')
  fireEvent.change(screen.getByLabelText(/第 2 段中文译文/), { target: { value: '汤姆挥挥手。' } })
  fireEvent.change(screen.getByLabelText(/故事正文/), { target: { value: 'Mia laughs.\nTom waves.' } })
  expect(screen.getByLabelText(/第 1 段中文译文/)).toHaveValue('')
  await user.click(screen.getByText('保存草稿'))
  expect(JSON.parse(request.mock.calls.at(-1)![1].body).stories[0].translations).toEqual([
    { text: 'Tom waves.', zh: '汤姆挥挥手。' },
  ])
})

test('generates and saves a local story cover with an explicit fee confirmation', async () => {
  const draft = { ...seed.stories[1], published: false, coverUrl: undefined }
  const initial = { ...seed, stories: [draft], imageProvider: { configured: true, model: 'MiniMax-H3-Image' } }
  const request = vi.fn(async (url, init) => {
    if (url === '/api/images/generate') return Response.json({ url: '/api/images/00000000-0000-4000-8000-000000000001.jpeg' })
    return Response.json(init?.body ? { ...JSON.parse(init.body), revision: 1 } : initial)
  })
  vi.stubGlobal('fetch', request)
  const confirm = vi.fn(() => true)
  vi.stubGlobal('confirm', confirm)
  const user = userEvent.setup()
  render(<Admin onChange={() => {}} />)
  await user.click(await screen.findByText('编辑'))
  await user.click(screen.getByRole('button', { name: '生成封面' }))
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining('可能产生模型费用'))
  expect(await screen.findByAltText('故事封面预览')).toHaveAttribute('src', '/api/images/00000000-0000-4000-8000-000000000001.jpeg')
  await user.click(screen.getByText('保存草稿'))
  const saved = request.mock.calls.filter(([url]) => url === '/api/admin').at(-1)
  expect(saved).toBeTruthy()
  expect(JSON.parse(saved?.[1]?.body as string).stories[0].coverUrl).toBe('/api/images/00000000-0000-4000-8000-000000000001.jpeg')
})

test('the settings tab edits a single grade and the generation preview uses the saved prompt', async () => {
  const book = { ...seed.books[0], id: 'fourth', gradeLevel: '四年级' }
  const initial = { ...seed, books: [...seed.books, book] }
  const request = vi.fn(async (_url, init) => Response.json(init.body ? JSON.parse(init.body) : initial))
  vi.stubGlobal('fetch', request)
  const user = userEvent.setup()
  render(<Admin onChange={() => {}} />)
  await screen.findByLabelText('按教材筛选')
  await user.click(screen.getByText('提示词设置'))
  await user.click(screen.getByText('四年级'))
  fireEvent.change(screen.getByLabelText('最少词数'), { target: { value: '200' } })
  await user.click(screen.getByText('保存设置'))
  expect(await screen.findByText(/下限不能大于上限/)).toBeVisible()
  expect(request).toHaveBeenCalledTimes(1)
  fireEvent.change(screen.getByLabelText('最少词数'), { target: { value: '95' } })
  fireEvent.change(screen.getByLabelText('英文创作提示词'), { target: { value: '用一个问题开头。' } })
  await user.click(screen.getByText('保存设置'))
  await screen.findByText('已保存')
  await user.click(screen.getByText('生成故事'))
  expect(screen.getByText(/三年级 · 55–80 词/)).toBeVisible()
  await user.selectOptions(screen.getByLabelText('教材版本'), 'fourth')
  expect(screen.getByText(/四年级 · 95–115 词/)).toBeVisible()
  await user.click(screen.getByText('预览完整提示词'))
  expect(screen.getByText(/用一个问题开头。/)).toHaveTextContent('95 至 115 个英文单词')
  expect(request).toHaveBeenCalledTimes(2)
})

test('save a draft and open narration, confirm once before sending saved story ID and voice', async () => {
  const initial = { ...seed, stories: [{ ...seed.stories[0], published: false }] }
  const request = vi.fn(async (url, init) => {
    if (url === '/api/admin')
      return Response.json(init.body ? { ...JSON.parse(init.body), revision: 1 } : initial)
    return Response.json({ error: '语音合成未完成' }, { status: 400 })
  })
  vi.stubGlobal('fetch', request)
  vi.stubGlobal('confirm', vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true))
  const user = userEvent.setup()
  render(<Admin onChange={() => {}} />)
  await user.click(await screen.findByText('编辑'))
  await user.click(screen.getByText('保存草稿并配音'))
  await user.click(await screen.findByText('男声 · 未添加'))
  await user.selectOptions(screen.getByLabelText('合成语速'), '0.85')
  await user.click(screen.getByText('生成音频'))
  expect(request).toHaveBeenCalledTimes(2)
  await user.click(screen.getByText('生成音频'))
  expect(await screen.findByRole('alert')).toHaveTextContent('语音合成未完成')
  expect(request.mock.calls[2][0]).toBe('/api/audio/generate')
  expect(JSON.parse(request.mock.calls[2][1].body)).toEqual({
    storyId: seed.stories[0].id,
    voice: 'male',
    speed: 0.85,
    revision: 1,
  })
})

test('assigns child-friendly voices to speakers and sends one role selection per paragraph', async () => {
  const initial = { ...seed, stories: [{ ...seed.stories[0], published: false }] }
  const request = vi.fn(async (url, init) => {
    if (url === '/api/admin')
      return Response.json(init.body ? { ...JSON.parse(init.body), revision: 1 } : initial)
    return Response.json({ error: '试听测试' }, { status: 400 })
  })
  vi.stubGlobal('fetch', request)
  vi.stubGlobal('confirm', vi.fn().mockReturnValue(true))
  const user = userEvent.setup()
  render(<Admin onChange={() => {}} />)
  await user.click(await screen.findByText('编辑'))
  await user.click(screen.getByText('保存草稿并配音'))
  await user.selectOptions(screen.getAllByLabelText('音色')[0], 'Sweet_Girl')
  await user.selectOptions(screen.getByLabelText(/第 2 段/), 'narrator')
  await user.selectOptions(screen.getByLabelText(/第 3 段/), 'character')
  await user.click(screen.getByText('生成多人配音'))
  expect(await screen.findByRole('alert')).toHaveTextContent('试听测试')
  const call = request.mock.calls.find(([url]) => url === '/api/audio/multi-generate')
  expect(call).toBeTruthy()
  const payload = JSON.parse(call![1].body)
  expect(payload.speakers[0]).toMatchObject({ name: '旁白', voiceId: 'Sweet_Girl' })
  expect(payload.assignments.slice(0, 3)).toEqual([['narrator'], ['narrator'], ['character']])
})

test('reviews mixed dialogue, corrects an unknown speaker and confirms the real number of requests', async () => {
  const pages = ['"Of course," Mia said. "How many new books do you have?"', '"Three," he said.']
  const initial = { ...seed, stories: [{ ...seed.stories[0], pages, published: false }] }
  const request = vi.fn(async (url, init) => {
    if (url === '/api/admin') return Response.json(initial)
    return Response.json({ error: '试听测试' }, { status: 400 })
  })
  vi.stubGlobal('fetch', request)
  const confirm = vi.fn().mockReturnValue(true)
  vi.stubGlobal('confirm', confirm)
  const user = userEvent.setup()
  render(<Admin onChange={() => {}} />)
  await user.click(await screen.findByText('音频'))
  const submit = screen.getByText('生成多人配音')
  expect(screen.getByLabelText(/第 1 段第 1 个片段/)).toHaveDisplayValue('Mia')
  expect(screen.getByLabelText(/第 1 段第 2 个片段/)).toHaveDisplayValue('旁白')
  expect(screen.getByLabelText(/第 1 段第 3 个片段/)).toHaveDisplayValue('Mia')
  expect(submit).toBeDisabled()
  await user.click(screen.getByText('添加角色'))
  const name = screen.getAllByLabelText('角色名称')[2]
  await user.clear(name)
  await user.type(name, 'Ben')
  await user.selectOptions(screen.getAllByLabelText('音色')[2], 'cute_boy')
  await user.selectOptions(screen.getByLabelText(/第 2 段第 1 个片段/), 'Ben')
  await user.click(submit)
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining('分 5 次'))
  const call = request.mock.calls.find(([url]) => url === '/api/audio/multi-generate')
  const payload = JSON.parse(call![1].body)
  const [narrator, mia, ben] = payload.speakers
  expect(ben.id.length).toBeLessThanOrEqual(40)
  expect(payload.assignments).toEqual([[mia.id, narrator.id, mia.id], [ben.id, narrator.id]])
})

test('the Doubao editor saves a free draft, previews the amount and only sends a confirmed quote', async () => {
  const story = { ...seed.stories[0], pages: ['"Of course," Mia said.'], published: false }
  const costs = { configured: true, entries: [], drafts: [], doubaoRate: 1, minimaxRate: null }
  const initial = { ...seed, stories: [story], costs }
  const request = vi.fn(async (url, init) => {
    const body = init.body && JSON.parse(init.body)
    if (url === '/api/admin') return Response.json(initial)
    if (url === '/api/audio/draft') return Response.json({
      ...costs, drafts: [{ storyId: story.id, prompts: body.prompts }],
    })
    if (url === '/api/audio/quote') return Response.json({ quote: 'quote-1', amount: 1.25, seconds: 75, calls: 1 })
    if (url === '/api/audio/doubao') return Response.json({ ...initial, revision: 1 })
    if (url === '/api/audio/costs') return Response.json({ ...costs, entries: [{
      storyId: story.id, id: 'one', provider: 'doubao', time: '2026-12-16T00:00:00Z',
      title: story.title, quantity: 64000, rate: 1, basis: 'provider', completed: true,
    }] })
    throw new Error('unexpected call')
  })
  const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true)
  vi.stubGlobal('fetch', request)
  vi.stubGlobal('confirm', confirm)
  const user = userEvent.setup()
  render(<Admin onChange={() => {}} />)
  await user.click(await screen.findByText('音频'))
  const field = screen.getByLabelText(/配音 Prompt 1/)
  expect((field as HTMLTextAreaElement).value).toContain(story.pages[0])
  const updated = '活泼一点。' + story.pages[0]
  fireEvent.change(field, { target: { value: updated } })
  await user.click(screen.getByText('保存 Prompt'))
  expect(await screen.findByText('已保存 Prompt，未调用语音服务')).toBeVisible()
  await user.click(screen.getByText('故事列表'))
  await user.click(screen.getByText('音频'))
  expect(screen.getByLabelText(/配音 Prompt 1/)).toHaveValue(updated)
  await user.click(screen.getByText('核对费用并生成音频'))
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining('1 分 15 秒，费用 ¥1.25'))
  expect(request.mock.calls.some(([url]) => url === '/api/audio/doubao')).toBe(false)
  await user.click(screen.getByText('核对费用并生成音频'))
  const paid = request.mock.calls.filter(([url]) => url === '/api/audio/doubao')
  expect(paid).toHaveLength(1)
  expect(JSON.parse(paid[0][1].body)).toMatchObject({ confirmed: true, quote: 'quote-1', prompts: [updated] })
  expect(await screen.findByText('本篇配音成本 · ¥1.0667')).toBeVisible()
  await user.click(screen.getByText('故事列表'))
  expect(screen.getByText('全部故事配音成本 · ¥1.0667')).toBeVisible()
})
