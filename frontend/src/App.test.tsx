import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi, afterEach } from 'vitest'
import { App } from './App'
import { realStory } from './content/realStory'

beforeEach(() => {
  localStorage.clear()
  window.history.replaceState({}, '', '/')
})
afterEach(() => vi.restoreAllMocks())

test('the Chinese welcome page introduces reading and its button opens the bookshelf', async () => {
  window.history.replaceState({}, '', '/#home')
  render(<App />)
  expect(screen.getByRole('heading', { name: /每天读一点/ })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('link', { name: '开始阅读' }))
  await waitFor(() => expect(screen.getByRole('heading', { name: '我的书架' })).toBeInTheDocument())
})

async function openTheStory() {
  await userEvent.click(screen.getByRole('button', { name: /Brush Your Teeth/ }))
}

async function readToTheEnd() {
  for (let index = 0; index < realStory.pages.length; index += 1) {
    await userEvent.click(
      screen.getByRole('button', { name: index === realStory.pages.length - 1 ? '读完了' : '下一段' }),
    )
  }
}

test('starts on the shelf with nothing read', () => {
  render(<App />)
  expect(screen.getByRole('heading', { name: '我的书架' })).toBeInTheDocument()
  expect(screen.getByText('已读 0 本')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: '管理中心' })).not.toBeInTheDocument()
})

test('only an administrator account sees the management center entry', () => {
  render(<App initialUser={{ id: '11111111-1111-4111-8111-111111111111', email: 'admin@example.com', role: 'admin' }} />)
  expect(screen.getByRole('link', { name: '管理中心' })).toBeInTheDocument()
})

test('opening a story shows the reader, and the shelf then offers to keep reading', async () => {
  render(<App />)
  await openTheStory()
  expect(screen.getByRole('progressbar', { name: '阅读进度' })).toHaveAttribute('value', '1')
  await userEvent.click(screen.getByRole('button', { name: '返回书架' }))
  expect(screen.getByRole('button', { name: '继续读' })).toBeInTheDocument()
})

test('resumes at the page the child reached', async () => {
  render(<App />)
  await openTheStory()
  await userEvent.click(screen.getByRole('button', { name: '下一段' }))
  await userEvent.click(screen.getByRole('button', { name: '下一段' }))
  await userEvent.click(screen.getByRole('button', { name: '返回书架' }))
  await userEvent.click(screen.getByRole('button', { name: '继续读' }))
  expect(screen.getByRole('progressbar', { name: '阅读进度' })).toHaveAttribute('value', '3')
})

test('finishing raises the count once, however often the story is read', async () => {
  render(<App />)
  await openTheStory()
  await readToTheEnd()
  expect(screen.getByRole('heading', { name: '读完啦！' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '回书架' }))
  expect(screen.getByText('已读 1 本')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '继续读' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: /Brush Your Teeth/ }))
  await readToTheEnd()
  await userEvent.click(screen.getByRole('button', { name: '回书架' }))
  expect(screen.getByText('已读 1 本')).toBeInTheDocument()
})

test('the whole story opens from the finish screen and closes back to it', async () => {
  render(<App />)
  await openTheStory()
  await readToTheEnd()
  await userEvent.click(screen.getByRole('button', { name: '全文跟读' }))
  expect(screen.getByText('Brush Your Teeth · 全文')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '关闭' }))
  expect(screen.getByRole('heading', { name: '读完啦！' })).toBeInTheDocument()
})

test('the reader plays the current passage without opening the whole story', async () => {
  render(<App />)
  await openTheStory()
  expect(screen.queryByRole('button', { name: '播放全文' })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '播放当前句' }))
  expect(screen.getByRole('heading', { name: 'Brush Your Teeth' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '暂停当前句' })).toBeInTheDocument()
})

test('the reader displays the saved translation for the selected passage without playing', async () => {
  render(<App />)
  await openTheStory()
  await userEvent.click(screen.getByRole('switch', { name: '中文翻译' }))
  expect(screen.getByText('汤姆有一把蓝色的牙刷。')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '播放当前句' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '播放当前句' }))
  expect(screen.getByText('汤姆有一把蓝色的牙刷。')).toBeInTheDocument()
})

test('progress is still there after the app is opened again', async () => {
  const { unmount } = render(<App />)
  await openTheStory()
  await userEvent.click(screen.getByRole('button', { name: '下一段' }))
  unmount()
  render(<App />)
  expect(screen.getByText('读到第 2 段，共 8 段')).toBeInTheDocument()
})

test('guest reading saves locally and never uploads progress', async () => {
  const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ stories: {} }))
  render(<App sync />)
  await openTheStory()
  expect(localStorage.getItem('readingforkids.progress.v1')).toContain(realStory.id)
  expect(fetch).not.toHaveBeenCalled()
})

test('signed-in reading uses an account-specific local cache and syncs to the server', async () => {
  const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ stories: {} }))
  const user = { id: '11111111-1111-4111-8111-111111111111', email: 'reader@example.com', role: 'user' as const }
  render(<App sync initialUser={user} />)
  await openTheStory()
  expect(localStorage.getItem('readingforkids.progress.user.' + user.id)).toContain(realStory.id)
  expect(fetch).toHaveBeenCalledWith('/api/progress', expect.objectContaining({ method: 'POST' }))
})
