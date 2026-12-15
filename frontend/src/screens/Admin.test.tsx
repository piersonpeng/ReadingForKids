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
  fireEvent.change(screen.getByLabelText('通用提示词'), { target: { value: '用一个问题开头。' } })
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
