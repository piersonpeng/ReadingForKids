import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { realStory } from '../content/realStory'
import type { Story } from '../types'
import { createFakeAudio } from '../test/fakeAudio'
import { Reader } from './Reader'

const noop = () => {}
const firstParagraph = () =>
  within(screen.getByTestId('reader-page').querySelector<HTMLElement>('[data-paragraph="0"]')!)

afterEach(() => vi.unstubAllGlobals())

function expectReadingPosition(paragraph: number) {
  const progress = screen.getByRole('progressbar', { name: '阅读进度' })
  expect(progress).toHaveAttribute('value', String(paragraph))
  expect(progress).toHaveAttribute('max', '8')
  expect(progress).toHaveAttribute('aria-valuetext', `第 ${paragraph} 段，共 8 段`)
}

function scrollToParagraph(index: number) {
  const line = window.innerHeight * 0.44
  const paragraphs = screen.getByTestId('reader-page').querySelectorAll('[data-paragraph]')
  paragraphs.forEach((paragraph, i) => {
    const y = line - 25 + (i - index) * 60
    paragraph.getBoundingClientRect = () => new DOMRect(0, y, 450, 50)
  })
  vi.stubGlobal('scrollY', (index + 1) * 60)
  fireEvent.scroll(window)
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
  expectReadingPosition(4)
  expect(screen.getByTestId('reader-page')).toHaveTextContent('Mom buys a red toothbrush.')
})

test('shows generated illustrations beside their story passages', () => {
  const story = {
    ...realStory,
    coverUrl: '/api/images/00000000-0000-4000-8000-000000000001.jpeg',
    pages: realStory.pages.map((page, index) => index === 2
      ? { ...page, imageUrl: '/api/images/00000000-0000-4000-8000-000000000002.jpeg' }
      : page),
  }
  render(<Reader story={story} initialPage={0} onPageChange={noop} onFinish={noop} onExit={noop} audio={createFakeAudio()} />)
  const generated = [...screen.getByTestId('reader-page').querySelectorAll('img')].filter((image) => image.src.includes('/api/images/'))
  expect(generated).toHaveLength(2)
  expect(generated[0]).toHaveAttribute('src', story.coverUrl)
  expect(generated[1]).toHaveAttribute('src', story.pages[2].imageUrl)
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
  await userEvent.click(screen.getByRole('button', { name: '播放当前句' }))
  expect(audio.src).toBe(realStory.pages[0].audioUrl)
  audio.setTime(realStory.pages[0].words[2].start + 0.05)
  await waitFor(() =>
    expect(firstParagraph().getByRole('button', { name: 'a' })).toHaveAttribute('aria-current', 'true'),
  )
})

test('plays the current paragraph after scrolling and can pause it from the footer', async () => {
  const audio = createFakeAudio()
  render(
    <Reader story={realStory} initialPage={0} onPageChange={noop}
      onFinish={noop} onExit={noop} audio={audio} />,
  )
  scrollToParagraph(3)
  expect(audio.playCount).toBe(0)
  await userEvent.click(screen.getByRole('button', { name: '播放当前句' }))
  expect(audio.src).toBe(realStory.pages[3].audioUrl)
  expect(audio.paused).toBe(false)
  await userEvent.click(screen.getByRole('button', { name: '暂停当前句' }))
  expect(audio.paused).toBe(true)
  expectReadingPosition(4)
})

test('plays the next paragraph immediately and goes back without playing', async () => {
  const onPageChange = vi.fn()
  const audio = createFakeAudio()
  render(
    <Reader
      story={realStory}
      initialPage={0}
      onPageChange={onPageChange}
      onFinish={noop}
      onExit={noop}
      audio={audio}
    />,
  )
  await userEvent.click(screen.getByRole('button', { name: '播放当前句' }))
  expect(audio.src).toBe(realStory.pages[0].audioUrl)
  await userEvent.click(screen.getByRole('button', { name: '下一段' }))
  expectReadingPosition(2)
  expect(onPageChange).toHaveBeenCalledWith(1)
  expect(audio.src).toBe(realStory.pages[1].audioUrl)
  expect(audio.playCount).toBe(2)
  expect(audio.paused).toBe(false)
  expect(screen.getByRole('button', { name: '暂停当前句' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: '上一段' }))
  expectReadingPosition(1)
  expect(onPageChange).toHaveBeenLastCalledWith(0)
  expect(audio.paused).toBe(true)
  expect(audio.playCount).toBe(2)
})

test('next plays only the destination span when the story shares one recording', async () => {
  const audio = createFakeAudio()
  const story = {
    ...realStory,
    pages: realStory.pages.map((p, i) => ({ ...p, audioUrl: '/story.mp3', from: i * 4, to: i * 4 + 3 })),
  }
  render(
    <Reader story={story} initialPage={0} onPageChange={noop}
      onFinish={noop} onExit={noop} audio={audio} />,
  )
  await userEvent.click(screen.getByRole('button', { name: '下一段' }))
  expect(audio.src).toBe('/story.mp3')
  expect(audio.currentTime).toBe(4)
  audio.setTime(7)
  await waitFor(() => expect(audio.paused).toBe(true))
  expect(audio.playCount).toBe(1)
  expectReadingPosition(2)
})

test('translations stay with the selected paragraph when paused or finished', async () => {
  const audio = createFakeAudio()
  const first = '第一段译文'
  const second = '第二段译文'
  const third = '第三段译文'
  const story = {
    ...realStory,
    pages: realStory.pages.map((page, i) => ({ ...page, translationZh: [first, second, third][i] })),
  }
  const user = userEvent.setup()
  render(
    <Reader story={story} initialPage={0} onPageChange={noop}
      onFinish={noop} onExit={noop} audio={audio} />,
  )
  const toggle = screen.getByRole('switch', { name: '中文翻译' })
  expect(toggle).not.toBeChecked()
  await user.click(screen.getByRole('button', { name: '播放当前句' }))
  expect(screen.queryByText(first)).not.toBeInTheDocument()
  await user.click(toggle)
  expect(toggle).toBeChecked()
  expect(firstParagraph().getByText(first)).toBeInTheDocument()
  expect(screen.queryByText(second)).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: '下一段' }))
  expect(screen.queryByText(first)).not.toBeInTheDocument()
  expect(screen.getByText(second)).toBeInTheDocument()
  act(() => audio.finish())
  expect(screen.getByText(second)).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: '播放当前句' }))
  await user.click(screen.getByRole('button', { name: '暂停当前句' }))
  expect(screen.getByText(second)).toBeInTheDocument()
  await user.click(toggle)
  expect(screen.queryByText(second)).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: '下一段' }))
  expect(screen.queryByText(third)).not.toBeInTheDocument()
  expect(audio.src).toBe(story.pages[2].audioUrl)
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
  expectReadingPosition(1)
  expect(onPageChange).not.toHaveBeenCalled()
})

test('finishes after the last page', async () => {
  const onFinish = vi.fn()
  const audio = createFakeAudio()
  render(
    <Reader
      story={realStory}
      initialPage={7}
      onPageChange={noop}
      onFinish={onFinish}
      onExit={noop}
      audio={audio}
    />,
  )
  await userEvent.click(screen.getByRole('button', { name: '播放当前句' }))
  await userEvent.click(screen.getByRole('button', { name: '读完了' }))
  expect(onFinish).toHaveBeenCalledOnce()
  expect(audio.paused).toBe(true)
  expect(audio.playCount).toBe(1)
  expectReadingPosition(8)
})

test('scrolling updates the reading position in both directions', () => {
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
  expect(onPageChange).not.toHaveBeenCalled()
  scrollToParagraph(3)
  expectReadingPosition(4)
  expect(onPageChange).toHaveBeenLastCalledWith(3)
  scrollToParagraph(1)
  expectReadingPosition(2)
  expect(onPageChange).toHaveBeenLastCalledWith(1)
})

test('dragging sideways does not change the reading position', () => {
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
  fireEvent.pointerUp(area, { clientX: 80, clientY: 200 })
  expect(onPageChange).not.toHaveBeenCalled()
  expectReadingPosition(1)
})

test('scrolling keeps the audio controls and word highlights on the paragraph being played', async () => {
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
  await userEvent.click(screen.getByRole('button', { name: '播放当前句' }))
  scrollToParagraph(3)
  expectReadingPosition(4)
  expect(screen.getByRole('button', { name: '暂停朗读' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '朗读第 1 段' })).not.toBeInTheDocument()
  audio.setTime(realStory.pages[0].words[2].start + 0.05)
  await waitFor(() =>
    expect(firstParagraph().getByRole('button', { name: 'a' })).toHaveAttribute('aria-current', 'true'),
  )
  await userEvent.click(screen.getByRole('button', { name: '暂停朗读' }))
  expect(audio.paused).toBe(true)
  expectReadingPosition(4)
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
  expect(screen.queryByRole('button', { name: '朗读第 2 段' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: '播放当前句' })).toBeDisabled()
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
  await userEvent.click(screen.getByRole('button', { name: '播放当前句' }))
  await userEvent.click(firstParagraph().getByRole('button', { name: 'toothbrush' }))
  expect(screen.getByRole('button', { name: '播放当前句' })).toBeInTheDocument()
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
  expectReadingPosition(8)
})
