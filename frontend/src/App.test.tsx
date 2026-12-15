import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test } from 'vitest'
import { App } from './App'
import { realStory } from './content/realStory'

beforeEach(() => localStorage.clear())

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
})

test('opening a story shows the reader, and the shelf then offers to keep reading', async () => {
  render(<App />)
  await openTheStory()
  expect(screen.getByText('1 / 8')).toBeInTheDocument()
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
  expect(screen.getByText('3 / 8')).toBeInTheDocument()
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

test('progress is still there after the app is opened again', async () => {
  const { unmount } = render(<App />)
  await openTheStory()
  await userEvent.click(screen.getByRole('button', { name: '下一段' }))
  unmount()
  render(<App />)
  expect(screen.getByText('读到第 2 段，共 8 段')).toBeInTheDocument()
})
