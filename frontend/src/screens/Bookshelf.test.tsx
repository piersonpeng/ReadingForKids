import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { stories } from '../content/library'
import { realStory } from '../content/realStory'
import { finishStory, openStory, reachPage, type Progress } from '../progress/progress'
import { Bookshelf } from './Bookshelf'

const empty: Progress = { stories: {} }

test('shows how many stories have been read', () => {
  const { rerender } = render(<Bookshelf stories={stories} progress={empty} onOpen={() => {}} />)
  expect(screen.getByText('已读 0 本')).toBeInTheDocument()
  const progress = finishStory(openStory(empty, realStory.id, 1), realStory.id)
  rerender(<Bookshelf stories={stories} progress={progress} onOpen={() => {}} />)
  expect(screen.getByText('已读 1 本')).toBeInTheDocument()
})

test('lists every story under its volume', () => {
  render(<Bookshelf stories={stories} progress={empty} onOpen={() => {}} />)
  expect(screen.getByRole('heading', { name: '人教版 三年级 上册' })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: '人教版 三年级 下册' })).toBeInTheDocument()
  for (const story of stories) {
    expect(screen.getByRole('button', { name: new RegExp(story.title) })).toBeInTheDocument()
  }
})

test('marks the fixtures and leaves the real story unmarked', () => {
  render(<Bookshelf stories={stories} progress={empty} onOpen={() => {}} />)
  expect(screen.getAllByText('示例')).toHaveLength(6)
  expect(screen.getByRole('button', { name: /Brush Your Teeth/ })).not.toHaveTextContent('示例')
})

test('opens the story whose cover was tapped', async () => {
  const onOpen = vi.fn()
  render(<Bookshelf stories={stories} progress={empty} onOpen={onOpen} />)
  await userEvent.click(screen.getByRole('button', { name: /Brush Your Teeth/ }))
  expect(onOpen).toHaveBeenCalledWith(realStory.id)
})

test('has no keep-reading card before anything is opened', () => {
  render(<Bookshelf stories={stories} progress={empty} onOpen={() => {}} />)
  expect(screen.queryByRole('button', { name: '继续读' })).not.toBeInTheDocument()
})

test('the keep-reading card resumes the most recent unfinished story', async () => {
  const onOpen = vi.fn()
  let progress = openStory(empty, realStory.id, 1)
  progress = reachPage(progress, realStory.id, 3)
  render(<Bookshelf stories={stories} progress={progress} onOpen={onOpen} />)
  expect(screen.getByText('读到第 4 页，共 8 页')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '继续读' }))
  expect(onOpen).toHaveBeenCalledWith(realStory.id)
})

test('a finished story leaves the keep-reading card', () => {
  const progress = finishStory(openStory(empty, realStory.id, 1), realStory.id)
  render(<Bookshelf stories={stories} progress={progress} onOpen={() => {}} />)
  expect(screen.queryByRole('button', { name: '继续读' })).not.toBeInTheDocument()
})

test('the keep-reading card never points past the last page', () => {
  let progress = openStory(empty, realStory.id, 1)
  progress = reachPage(progress, realStory.id, 99)
  render(<Bookshelf stories={stories} progress={progress} onOpen={() => {}} />)
  expect(screen.getByText('读到第 8 页，共 8 页')).toBeInTheDocument()
})
