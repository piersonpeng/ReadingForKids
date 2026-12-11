import { renderHook, waitFor } from '@testing-library/react'
import { expect, test } from 'vitest'
import { createFakeAudio } from '../test/fakeAudio'
import { usePlayer } from './usePlayer'

test('plays a clip from the start', () => {
  const audio = createFakeAudio()
  const { result } = renderHook(() => usePlayer(audio))
  result.current.play({ url: 'page-1.mp3' })
  expect(audio.src).toBe('page-1.mp3')
  expect(audio.currentTime).toBe(0)
  expect(result.current.playing).toBe(true)
})

test('plays a span and stops at its end', async () => {
  const audio = createFakeAudio()
  const { result } = renderHook(() => usePlayer(audio))
  result.current.play({ url: 'page-1.mp3', from: 1.2, to: 2 })
  expect(audio.currentTime).toBe(1.2)
  audio.setTime(2.05)
  await waitFor(() => expect(result.current.playing).toBe(false))
})

test('follows the playhead while playing', async () => {
  const audio = createFakeAudio()
  const { result } = renderHook(() => usePlayer(audio))
  result.current.play({ url: 'page-1.mp3' })
  audio.setTime(1.4)
  await waitFor(() => expect(result.current.currentTime).toBe(1.4))
})

test('pausing stops playback', () => {
  const audio = createFakeAudio()
  const { result } = renderHook(() => usePlayer(audio))
  result.current.play({ url: 'page-1.mp3' })
  result.current.pause()
  expect(audio.paused).toBe(true)
  expect(result.current.playing).toBe(false)
})

test('a finished clip stops the player', async () => {
  const audio = createFakeAudio()
  const { result } = renderHook(() => usePlayer(audio))
  result.current.play({ url: 'page-1.mp3' })
  audio.finish()
  await waitFor(() => expect(result.current.playing).toBe(false))
})

test('playAll carries on to the next clip and stops at the end', async () => {
  const audio = createFakeAudio()
  const { result } = renderHook(() => usePlayer(audio))
  result.current.playAll([{ url: 'page-1.mp3' }, { url: 'page-2.mp3' }])
  expect(result.current.clipIndex).toBe(0)
  audio.finish()
  await waitFor(() => expect(audio.src).toBe('page-2.mp3'))
  expect(result.current).toMatchObject({ clipIndex: 1, playing: true })
  audio.finish()
  await waitFor(() => expect(result.current.playing).toBe(false))
  expect(result.current.clipIndex).toBe(1)
})

test('playAll with nothing to play does nothing', () => {
  const audio = createFakeAudio()
  const { result } = renderHook(() => usePlayer(audio))
  result.current.playAll([])
  expect(result.current.playing).toBe(false)
})

test('a refused play leaves the player at rest', async () => {
  const audio = createFakeAudio({ failPlay: true })
  const { result } = renderHook(() => usePlayer(audio))
  result.current.play({ url: 'page-1.mp3' })
  await waitFor(() => expect(result.current.playing).toBe(false))
})

test('unmounting pauses the element', () => {
  const audio = createFakeAudio()
  const { result, unmount } = renderHook(() => usePlayer(audio))
  result.current.play({ url: 'page-1.mp3' })
  unmount()
  expect(audio.paused).toBe(true)
})
