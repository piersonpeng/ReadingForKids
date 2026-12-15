import { seed } from '../catalog'
import { fireEvent } from '@testing-library/react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { stories } from '../content/library'
import { realStory } from '../content/realStory'
import { finishStory, openStory, reachPage, type Progress } from '../progress/progress'
import { Bookshelf } from './Bookshelf'

const empty: Progress = { stories: {} }

test('shows how many stories have been read', () => {
  const { rerender } = render(
    <Bookshelf
      tab="shelf"
      navigate={vi.fn()}
      books={seed.books}
      onListen={vi.fn()}
      stories={stories}
      progress={empty}
      onOpen={() => {}}
    />,
  )
  expect(screen.getByText('已读 0 本')).toBeInTheDocument()
  const progress = finishStory(openStory(empty, realStory.id, 1), realStory.id)
  rerender(
    <Bookshelf
      tab="shelf"
      navigate={vi.fn()}
      books={seed.books}
      onListen={vi.fn()}
      stories={stories}
      progress={progress}
      onOpen={() => {}}
    />,
  )
  expect(screen.getByText('已读 1 本')).toBeInTheDocument()
})

test('lists every story on the shelf', () => {
  render(
    <Bookshelf
      tab="shelf"
      navigate={vi.fn()}
      books={seed.books}
      onListen={vi.fn()}
      stories={stories}
      progress={empty}
      onOpen={() => {}}
    />,
  )
  for (const story of stories) {
    expect(screen.getByRole('button', { name: new RegExp(story.title) })).toBeInTheDocument()
  }
})

test('filters stories by textbook and unit', () => {
  render(
    <Bookshelf
      tab="books"
      navigate={vi.fn()}
      books={seed.books}
      onListen={vi.fn()}
      stories={stories}
      progress={empty}
      onOpen={() => {}}
    />,
  )
  fireEvent.click(screen.getByText('Unit 3'))
  expect(screen.getByText('A Rainy Day')).toBeVisible()
  expect(screen.queryByText('My Red Bag')).toBeNull()
  fireEvent.change(screen.getByLabelText('教材版本'), { target: { value: 'pep2' } })
  expect(screen.getByText('The Big Carrot')).toBeVisible()
})

test('opens the story whose cover was tapped', async () => {
  const onOpen = vi.fn()
  render(
    <Bookshelf
      tab="shelf"
      navigate={vi.fn()}
      books={seed.books}
      onListen={vi.fn()}
      stories={stories}
      progress={empty}
      onOpen={onOpen}
    />,
  )
  await userEvent.click(screen.getByRole('button', { name: /Brush Your Teeth/ }))
  expect(onOpen).toHaveBeenCalledWith(realStory.id)
})

test('has no keep-reading card before anything is opened', () => {
  render(
    <Bookshelf
      tab="shelf"
      navigate={vi.fn()}
      books={seed.books}
      onListen={vi.fn()}
      stories={stories}
      progress={empty}
      onOpen={() => {}}
    />,
  )
  expect(screen.queryByRole('button', { name: '继续读' })).not.toBeInTheDocument()
})

test('the keep-reading card resumes the most recent unfinished story', async () => {
  const onOpen = vi.fn()
  let progress = openStory(empty, realStory.id, 1)
  progress = reachPage(progress, realStory.id, 3)
  render(
    <Bookshelf
      tab="shelf"
      navigate={vi.fn()}
      books={seed.books}
      onListen={vi.fn()}
      stories={stories}
      progress={progress}
      onOpen={onOpen}
    />,
  )
  expect(screen.getByText('读到第 4 段，共 8 段')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '继续读' }))
  expect(onOpen).toHaveBeenCalledWith(realStory.id)
})

test('a finished story leaves the keep-reading card', () => {
  const progress = finishStory(openStory(empty, realStory.id, 1), realStory.id)
  render(
    <Bookshelf
      tab="shelf"
      navigate={vi.fn()}
      books={seed.books}
      onListen={vi.fn()}
      stories={stories}
      progress={progress}
      onOpen={() => {}}
    />,
  )
  expect(screen.queryByRole('button', { name: '继续读' })).not.toBeInTheDocument()
})

test('the keep-reading card never points past the last page', () => {
  let progress = openStory(empty, realStory.id, 1)
  progress = reachPage(progress, realStory.id, 99)
  render(
    <Bookshelf
      tab="shelf"
      navigate={vi.fn()}
      books={seed.books}
      onListen={vi.fn()}
      stories={stories}
      progress={progress}
      onOpen={() => {}}
    />,
  )
  expect(screen.getByText('读到第 8 段，共 8 段')).toBeInTheDocument()
})
