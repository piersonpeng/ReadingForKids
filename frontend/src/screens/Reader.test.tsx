import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { realStory } from '../content/realStory'
import type { Story } from '../types'
import { createFakeAudio } from '../test/fakeAudio'
import { Reader } from './Reader'

const noop = () => {}
const firstParagraph = () =>
  within(screen.getByTestId('reader-page').querySelector<HTMLElement>('[data-paragraph="0"]')!)

function swipe(distanceX: number, distanceY = 0) {
  const area = screen.getByTestId('reader-page')
  fireEvent.pointerDown(area, { clientX: 200, clientY: 200 })
  fireEvent.pointerUp(area, { clientX: 200 - distanceX, clientY: 200 - distanceY })
}

test('opens on the page it was given', () => {
  render(
    <Reader
      story={realStory}
      initialPage={3}
      onPageChange={noop}
      onFinish={noop}
      onExit={noop}
      audio={createFakeAudio()}
    />,
  )
  expect(screen.getByTestId('reader-page').querySelectorAll('img')).toHaveLength(2)
  expect(screen.getByTestId('reader-page').querySelectorAll('.passage')).toHaveLength(8)
  expect(screen.getByText('4 / 8')).toBeInTheDocument()
  expect(screen.getByTestId('reader-page')).toHaveTextContent('Mom buys a red toothbrush.')
})

test('plays the page and marks the word being read', async () => {
  const audio = createFakeAudio()
  render(
    <Reader
      story={realStory}
      initialPage={0}
      onPageChange={noop}
      onFinish={noop}
      onExit={noop}
      audio={audio}
    />,
  )
  await userEvent.click(screen.getByRole('button', { name: '朗读第 1 段' }))
  expect(audio.src).toBe(realStory.pages[0].audioUrl)
  audio.setTime(realStory.pages[0].words[2].start + 0.05)
  await waitFor(() =>
    expect(firstParagraph().getByRole('button', { name: 'a' })).toHaveAttribute('aria-current', 'true'),
  )
})

test('turns the page and reports it', async () => {
  const onPageChange = vi.fn()
  render(
    <Reader
      story={realStory}
      initialPage={0}
      onPageChange={onPageChange}
      onFinish={noop}
      onExit={noop}
      audio={createFakeAudio()}
    />,
  )
  await userEvent.click(screen.getByRole('button', { name: '下一段' }))
  expect(screen.getByText('2 / 8')).toBeInTheDocument()
  expect(onPageChange).toHaveBeenCalledWith(1)
})

test('does not turn back past the first page', async () => {
  const onPageChange = vi.fn()
  render(
    <Reader
      story={realStory}
      initialPage={0}
      onPageChange={onPageChange}
      onFinish={noop}
      onExit={noop}
      audio={createFakeAudio()}
    />,
  )
  await userEvent.click(screen.getByRole('button', { name: '上一段' }))
  swipe(-120)
  expect(screen.getByText('1 / 8')).toBeInTheDocument()
  expect(onPageChange).not.toHaveBeenCalled()
})

test('finishes after the last page', async () => {
  const onFinish = vi.fn()
  render(
    <Reader
      story={realStory}
      initialPage={7}
      onPageChange={noop}
      onFinish={onFinish}
      onExit={noop}
      audio={createFakeAudio()}
    />,
  )
  await userEvent.click(screen.getByRole('button', { name: '读完了' }))
  expect(onFinish).toHaveBeenCalledOnce()
  expect(screen.getByText('8 / 8')).toBeInTheDocument()
})

test('a swipe turns the page, a short or diagonal drag does not', () => {
  const onPageChange = vi.fn()
  render(
    <Reader
      story={realStory}
      initialPage={0}
      onPageChange={onPageChange}
      onFinish={noop}
      onExit={noop}
      audio={createFakeAudio()}
    />,
  )
  swipe(30)
  swipe(120, 200)
  expect(onPageChange).not.toHaveBeenCalled()
  swipe(120)
  expect(onPageChange).toHaveBeenCalledWith(1)
})

test('a drag the browser cancelled does not turn the page later', () => {
  const onPageChange = vi.fn()
  render(
    <Reader
      story={realStory}
      initialPage={0}
      onPageChange={onPageChange}
      onFinish={noop}
      onExit={noop}
      audio={createFakeAudio()}
    />,
  )
  const area = screen.getByTestId('reader-page')
  fireEvent.pointerDown(area, { clientX: 200, clientY: 200 })
  fireEvent.pointerCancel(area)
  fireEvent.pointerUp(area, { clientX: 80, clientY: 200 })
  expect(onPageChange).not.toHaveBeenCalled()
  expect(screen.getByText('1 / 8')).toBeInTheDocument()
})

test('words remain tappable without a recording or a browser voice', () => {
  const partial: Story = {
    ...realStory,
    pages: realStory.pages.map((page, index) =>
      index === 1 ? { ...page, audioUrl: null, words: [] } : page,
    ),
  }
  render(
    <Reader
      story={partial}
      initialPage={1}
      onPageChange={noop}
      onFinish={noop}
      onExit={noop}
      audio={createFakeAudio()}
    />,
  )
  expect(screen.getByRole('button', { name: '朗读第 2 段' })).toBeDisabled()
  expect(screen.getAllByRole('button', { name: 'Tom' })[1]).toBeInTheDocument()
})

test('tapping a word stops the page and opens its meaning', async () => {
  const audio = createFakeAudio()
  render(
    <Reader
      story={realStory}
      initialPage={0}
      onPageChange={noop}
      onFinish={noop}
      onExit={noop}
      audio={audio}
    />,
  )
  await userEvent.click(screen.getByRole('button', { name: '朗读第 1 段' }))
  await userEvent.click(firstParagraph().getByRole('button', { name: 'toothbrush' }))
  expect(screen.getByRole('button', { name: '朗读第 1 段' })).toBeInTheDocument()
  expect(screen.getByRole('dialog', { name: 'toothbrush' })).toBeInTheDocument()
  expect(screen.getByText('牙刷')).toBeInTheDocument()
})

test('closing the sheet returns to the page', async () => {
  render(
    <Reader
      story={realStory}
      initialPage={0}
      onPageChange={noop}
      onFinish={noop}
      onExit={noop}
      audio={createFakeAudio()}
    />,
  )
  await userEvent.click(firstParagraph().getByRole('button', { name: 'toothbrush' }))
  await userEvent.click(screen.getByTestId('sheet-backdrop'))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('the back button leaves the reader', async () => {
  const onExit = vi.fn()
  render(
    <Reader
      story={realStory}
      initialPage={0}
      onPageChange={noop}
      onFinish={noop}
      onExit={onExit}
      audio={createFakeAudio()}
    />,
  )
  await userEvent.click(screen.getByRole('button', { name: '返回书架' }))
  expect(onExit).toHaveBeenCalledOnce()
})

test('opens on the last page when the page it was given is past the end', () => {
  render(
    <Reader
      story={realStory}
      initialPage={99}
      onPageChange={noop}
      onFinish={noop}
      onExit={noop}
      audio={createFakeAudio()}
    />,
  )
  expect(screen.getByText('8 / 8')).toBeInTheDocument()
})
