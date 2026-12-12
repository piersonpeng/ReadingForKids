import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { stories } from '../content/library'
import { realStory } from '../content/realStory'
import { findSpokenWord } from '../content/words'
import { createFakeAudio } from '../test/fakeAudio'
import { Finish } from './Finish'

const fixture = stories.find((story) => story.fixture)!

test('celebrates and counts the story', () => {
  render(<Finish story={realStory} finishedCount={1} onBackToShelf={() => {}} onWholeStory={() => {}} audio={createFakeAudio()} />)
  expect(screen.getByRole('heading', { name: '读完啦！' })).toBeInTheDocument()
  expect(screen.getByText('已读 1 本')).toBeInTheDocument()
})

test('lists the new words with their meanings', () => {
  render(<Finish story={realStory} finishedCount={1} onBackToShelf={() => {}} onWholeStory={() => {}} audio={createFakeAudio()} />)
  expect(screen.getByRole('heading', { name: '新单词' })).toBeInTheDocument()
  expect(screen.getByText('toothbrush')).toBeInTheDocument()
  expect(screen.getByText('牙膏')).toBeInTheDocument()
  expect(screen.getAllByRole('button', { name: /^听 / })).toHaveLength(2)
})

test('a speaker plays the word from the page it is spoken on', async () => {
  const audio = createFakeAudio()
  render(<Finish story={realStory} finishedCount={1} onBackToShelf={() => {}} onWholeStory={() => {}} audio={audio} />)
  await userEvent.click(screen.getByRole('button', { name: '听 toothpaste' }))
  const spoken = findSpokenWord(realStory, 'toothpaste')!
  expect(audio.src).toBe(spoken.audioUrl)
  expect(audio.currentTime).toBe(spoken.start)
})

test('offers the whole story only when every page has audio', () => {
  const { rerender } = render(<Finish story={realStory} finishedCount={1} onBackToShelf={() => {}} onWholeStory={() => {}} audio={createFakeAudio()} />)
  expect(screen.getByRole('button', { name: '全文跟读' })).toBeInTheDocument()
  rerender(<Finish story={fixture} finishedCount={1} onBackToShelf={() => {}} onWholeStory={() => {}} audio={createFakeAudio()} />)
  expect(screen.queryByRole('button', { name: '全文跟读' })).not.toBeInTheDocument()
})

test('a story with no new words shows no list', () => {
  render(<Finish story={fixture} finishedCount={1} onBackToShelf={() => {}} onWholeStory={() => {}} audio={createFakeAudio()} />)
  expect(screen.queryByRole('heading', { name: '新单词' })).not.toBeInTheDocument()
})

test('the buttons lead on', async () => {
  const onBackToShelf = vi.fn()
  const onWholeStory = vi.fn()
  render(<Finish story={realStory} finishedCount={1} onBackToShelf={onBackToShelf} onWholeStory={onWholeStory} audio={createFakeAudio()} />)
  await userEvent.click(screen.getByRole('button', { name: '全文跟读' }))
  expect(onWholeStory).toHaveBeenCalledOnce()
  await userEvent.click(screen.getByRole('button', { name: '回书架' }))
  expect(onBackToShelf).toHaveBeenCalledOnce()
})
