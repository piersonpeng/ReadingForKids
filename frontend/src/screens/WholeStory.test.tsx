import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import { realStory } from '../content/realStory'
import { createFakeAudio } from '../test/fakeAudio'
import { WholeStory } from './WholeStory'

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn()
})

test('stacks a subtitle placeholder for every sentence and no pictures', () => {
  render(<WholeStory story={realStory} onClose={() => {}} audio={createFakeAudio()} />)
  for (const [index] of realStory.pages.entries()) {
    expect(screen.getByTestId(`whole-page-${index}`).querySelector('.whole-skeleton')).toBeInTheDocument()
  }
  expect(screen.queryByRole('img')).not.toBeInTheDocument()
})

test('starts with subtitles hidden and lets the listener show them', async () => {
  render(<WholeStory story={realStory} onClose={() => {}} audio={createFakeAudio()} />)
  const pages = screen.getByTestId('whole-page-0').parentElement!
  const toggle = screen.getByRole('switch', { name: '显示字幕' })
  expect(toggle).toHaveAttribute('aria-checked', 'false')
  expect(pages).toHaveAttribute('aria-hidden', 'true')
  await userEvent.click(toggle)
  expect(screen.getByRole('switch', { name: '隐藏字幕' })).toHaveAttribute('aria-checked', 'true')
  expect(pages).toHaveAttribute('aria-hidden', 'false')
})

test('plays from the first page and carries on without stopping', async () => {
  const audio = createFakeAudio()
  render(<WholeStory story={realStory} onClose={() => {}} audio={audio} />)
  await userEvent.click(screen.getByRole('button', { name: '播放全文' }))
  expect(screen.getByTestId('whole-page-0')).toHaveClass('whole-page-playing')
  expect(audio.src).toBe(realStory.pages[0].audioUrl)
  expect(screen.getByText('1 / 8')).toBeInTheDocument()
  audio.finish()
  await waitFor(() => expect(audio.src).toBe(realStory.pages[1].audioUrl))
  expect(screen.getByTestId('whole-page-1')).toHaveClass('whole-page-playing')
  expect(screen.getByText('2 / 8')).toBeInTheDocument()
  expect(audio.paused).toBe(false)
})

test('marks the sentence and the word being read', async () => {
  const audio = createFakeAudio()
  render(<WholeStory story={realStory} onClose={() => {}} audio={audio} />)
  await userEvent.click(screen.getByRole('switch', { name: '显示字幕' }))
  await userEvent.click(screen.getByRole('button', { name: '播放全文' }))
  audio.setTime(realStory.pages[0].words[4].start + 0.05)
  const first = screen.getByTestId('whole-page-0')
  await waitFor(() => expect(within(first).getByRole('button', { name: 'toothbrush' })).toHaveAttribute('aria-current', 'true'))
  expect(first).toHaveAttribute('aria-current', 'true')
})

test('stops at the end of the last page', async () => {
  const audio = createFakeAudio()
  render(<WholeStory story={realStory} onClose={() => {}} audio={audio} />)
  await userEvent.click(screen.getByRole('button', { name: '播放全文' }))
  for (let index = 1; index < realStory.pages.length; index += 1) {
    audio.finish()
    await waitFor(() => expect(audio.src).toBe(realStory.pages[index].audioUrl))
  }
  audio.finish()
  await waitFor(() => expect(screen.getByRole('button', { name: '播放全文' })).toBeInTheDocument())
})

test('tapping a word stops the story and opens its meaning', async () => {
  const audio = createFakeAudio()
  render(<WholeStory story={realStory} onClose={() => {}} audio={audio} />)
  await userEvent.click(screen.getByRole('switch', { name: '显示字幕' }))
  await userEvent.click(screen.getByRole('button', { name: '播放全文' }))
  await userEvent.click(within(screen.getByTestId('whole-page-6')).getByRole('button', { name: 'toothpaste' }))
  expect(screen.getByRole('button', { name: '播放全文' })).toBeInTheDocument()
  expect(screen.getByRole('dialog', { name: 'toothpaste' })).toBeInTheDocument()
})

test('closing leaves the screen', async () => {
  const onClose = vi.fn()
  render(<WholeStory story={realStory} onClose={onClose} audio={createFakeAudio()} />)
  await userEvent.click(screen.getByRole('button', { name: '关闭' }))
  expect(onClose).toHaveBeenCalledOnce()
})

test('the story stays stopped when the tapped word ends', async () => {
  const audio = createFakeAudio()
  render(<WholeStory story={realStory} onClose={() => {}} audio={audio} />)
  await userEvent.click(screen.getByRole('switch', { name: '显示字幕' }))
  await userEvent.click(screen.getByRole('button', { name: '播放全文' }))
  await userEvent.click(within(screen.getByTestId('whole-page-6')).getByRole('button', { name: 'toothpaste' }))
  expect(audio.src).toBe(realStory.pages[6].audioUrl)
  await act(async () => {
    audio.finish()
  })
  expect(audio.src).toBe(realStory.pages[6].audioUrl)
  expect(screen.getByRole('button', { name: '播放全文' })).toBeInTheDocument()
})

test('playing again after a word starts from the first page', async () => {
  const audio = createFakeAudio()
  render(<WholeStory story={realStory} onClose={() => {}} audio={audio} />)
  await userEvent.click(screen.getByRole('switch', { name: '显示字幕' }))
  await userEvent.click(screen.getByRole('button', { name: '播放全文' }))
  await userEvent.click(within(screen.getByTestId('whole-page-6')).getByRole('button', { name: 'toothpaste' }))
  await userEvent.click(screen.getByTestId('sheet-backdrop'))
  await userEvent.click(screen.getByRole('button', { name: '播放全文' }))
  expect(audio.src).toBe(realStory.pages[0].audioUrl)
})
