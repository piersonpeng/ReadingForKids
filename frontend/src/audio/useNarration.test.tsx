import { afterEach, expect, test, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createFakeAudio } from '../test/fakeAudio'
import { realStory } from '../content/realStory'
import { Reader } from '../screens/Reader'
import { WholeStory } from '../screens/WholeStory'
import { useNarration } from './useNarration'
import type { Story } from '../types'

afterEach(() => vi.unstubAllGlobals())

test('one MP3 drives highlighting, word taps and resume, voice switch discards the other timing', async () => {
  const audio = createFakeAudio()
  const user = userEvent.setup()
  const story: Story = {
    ...realStory,
    pages: realStory.pages.slice(0, 2).map((p, i) => ({ ...p, text: i ? 'Hello Mia' : 'Hello Tom' })),
    tracks: [
      { id: 'female', source: 'minimax', voice: 'female', timing: 'word', duration: 6, bytes: 100 },
      { id: 'male', source: 'upload', voice: 'male', timing: 'none', duration: 8, bytes: 100 },
    ],
  }
  const times = [
    {
      start: 0,
      end: 2,
      words: [
        { text: 'Hello', start: 0, end: 1 },
        { text: 'Tom', start: 1, end: 2 },
      ],
    },
    {
      start: 3,
      end: 5,
      words: [
        { text: 'Hello', start: 3, end: 4 },
        { text: 'Mia', start: 4, end: 5 },
      ],
    },
  ]
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json(times)),
  )
  function Screen() {
    const data = useNarration(story)
    return (
      <WholeStory
        {...data}
        story={data.story!}
        key={data.story?.recording}
        audio={audio}
        onClose={() => {}}
      />
    )
  }
  render(<Screen />)
  await screen.findByText('1 / 2')
  await user.click(screen.getByRole('switch', { name: '显示字幕' }))
  await user.selectOptions(screen.getByLabelText('播放速度'), '0.75')
  await user.click(screen.getByText('播放全文'))
  expect(audio.playbackRate).toBe(0.75)
  expect(audio.src).toBe('/api/audio/female.mp3')
  audio.setTime(4.15)
  const mia = within(screen.getByTestId('whole-page-1')).getByText('Mia')
  await waitFor(() => expect(mia).toHaveAttribute('aria-current', 'true'))
  await user.click(mia)
  expect(audio.currentTime).toBe(4)
  await user.click(screen.getByLabelText('关闭释义'))
  await user.click(screen.getByText('播放全文'))
  expect(audio.currentTime).toBe(4.15)
  expect(audio.srcAssignments).toBe(1)
  await user.selectOptions(screen.getByLabelText('朗读音色'), 'male')
  expect(audio.paused).toBe(true)
  expect(screen.getByText('录音仅用于全文')).toBeVisible()
  await user.click(screen.getByText('播放全文'))
  expect(audio.src).toBe('/api/audio/male.mp3')
  expect(audio.currentTime).toBe(0)
  expect(fetch).toHaveBeenCalledTimes(1)
})

test('multi-speaker page clips play in story order and use each clip timeline', async () => {
  const audio = createFakeAudio()
  const user = userEvent.setup()
  const story: Story = {
    ...realStory,
    pages: realStory.pages.slice(0, 2).map((page, i) => ({ ...page, text: i ? 'Hello Mia' : 'Hello Tom' })),
    tracks: [{
      id: 'mixed-track', voice: 'ensemble', source: 'minimax', speed: 0.9, bytes: 200, duration: 4, timing: 'word',
      segments: [
        { id: 'segment-one', pageStart: 0, pageEnd: 1, speakerId: 'narrator', speakerName: '旁白', voiceId: 'Sweet_Girl', bytes: 100, duration: 2, timing: 'word' },
        { id: 'segment-two', pageStart: 1, pageEnd: 2, speakerId: 'rabbit', speakerName: '小兔', voiceId: 'Cute_Elf', bytes: 100, duration: 2, timing: 'word' },
      ],
    }],
  }
  vi.stubGlobal('fetch', vi.fn(async (url: string) => Response.json([
    { start: 0, end: 2, words: [{ text: 'Hello', start: 0, end: 1 }, { text: url.includes('one') ? 'Tom' : 'Mia', start: 1, end: 2 }] },
  ])))
  function Screen() {
    const data = useNarration(story)
    return <WholeStory {...data} story={data.story!} audio={audio} onClose={() => {}} />
  }
  render(<Screen />)
  await user.click(screen.getByRole('switch', { name: '显示字幕' }))
  await user.click(screen.getByRole('button', { name: '播放全文' }))
  expect(audio.src).toBe('/api/audio/segment-one.mp3')
  audio.finish()
  await waitFor(() => expect(audio.src).toBe('/api/audio/segment-two.mp3'))
  await user.click(within(screen.getByTestId('whole-page-1')).getByRole('button', { name: 'Mia' }))
  expect(audio.src).toBe('/api/audio/segment-two.mp3')
  expect(audio.currentTime).toBe(1)
})

test('a mixed paragraph loops as one recording even without word captions', async () => {
  const audio = createFakeAudio()
  const mia = { id: 'mia', name: 'Mia', voiceId: 'Sweet_Girl' } as const
  const narrator = { id: 'narrator', name: '旁白', voiceId: 'English_Graceful_Lady' } as const
  const story: Story = {
    ...realStory,
    pages: [{ ...realStory.pages[0], text: '"Of course," Mia said. "How many new books do you have?"' }],
    tracks: [{
      id: 'cast', voice: 'ensemble', source: 'minimax', bytes: 200, duration: 5, timing: 'paragraph',
      segments: [{
        id: 'joined', pageStart: 0, pageEnd: 1, parts: [mia, narrator, mia],
        bytes: 200, duration: 5, timing: 'paragraph',
      }],
    }],
  }
  vi.stubGlobal('fetch', vi.fn(async () => Response.json([])))
  function Screen() {
    const data = useNarration(story)
    return <Reader {...data} story={data.story!} initialPage={0} audio={audio}
      onPageChange={() => {}} onFinish={() => {}} onExit={() => {}} />
  }
  render(<Screen />)
  await userEvent.click(screen.getByRole('button', { name: '单段循环' }))
  await userEvent.click(screen.getByRole('button', { name: '播放当前句' }))
  expect(audio.src).toBe('/api/audio/joined.mp3')
  audio.finish()
  await waitFor(() => expect(audio.playCount).toBe(2))
  expect(audio.currentTime).toBe(0)
})
