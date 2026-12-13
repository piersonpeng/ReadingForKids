import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { realStory } from '../content/realStory'
import { createFakeAudio } from '../test/fakeAudio'
import { WordSheet } from './WordSheet'

const toothbrush = realStory.words.find((entry) => entry.word === 'toothbrush')!
const clip = { url: 'page-01.mp3', from: 1.2, to: 2.2 }

test('shows the word, its sound, its meaning and the bridge line', () => {
  render(<WordSheet word="toothbrush" entry={toothbrush} clip={clip} onClose={() => {}} audio={createFakeAudio()} />)
  expect(screen.getByRole('dialog', { name: 'toothbrush' })).toBeInTheDocument()
  expect(screen.getByText(toothbrush.phonetic)).toBeInTheDocument()
  expect(screen.getByText('牙刷')).toBeInTheDocument()
  expect(screen.getByText(toothbrush.hintZh!)).toBeInTheDocument()
})

test('speaks the word as it opens, and again on request', async () => {
  const audio = createFakeAudio()
  render(<WordSheet word="toothbrush" entry={toothbrush} clip={clip} onClose={() => {}} audio={audio} />)
  expect(audio.src).toBe('page-01.mp3')
  expect(audio.currentTime).toBe(1.2)
  await userEvent.click(screen.getByRole('button', { name: '再听一遍' }))
  expect(audio.playCount).toBe(2)
})

test('tapping outside closes it', async () => {
  const onClose = vi.fn()
  render(<WordSheet word="toothbrush" entry={toothbrush} clip={clip} onClose={onClose} audio={createFakeAudio()} />)
  await userEvent.click(screen.getByTestId('sheet-backdrop'))
  expect(onClose).toHaveBeenCalledOnce()
})

test('Escape closes it', async () => {
  const onClose = vi.fn()
  render(<WordSheet word="toothbrush" entry={toothbrush} clip={clip} onClose={onClose} audio={createFakeAudio()} />)
  await userEvent.keyboard('{Escape}')
  expect(onClose).toHaveBeenCalledOnce()
})

test('a word with no entry shows only itself', () => {
  render(<WordSheet word="zzz" entry={null} clip={clip} onClose={() => {}} audio={createFakeAudio()} />)
  expect(screen.getByRole('dialog', { name: 'zzz' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '再听一遍' })).toBeInTheDocument()
})

test('a word with no audio has no speaker', () => {
  render(<WordSheet word="toothbrush" entry={toothbrush} clip={null} onClose={() => {}} audio={createFakeAudio()} />)
  expect(screen.queryByRole('button', { name: '再听一遍' })).not.toBeInTheDocument()
})
