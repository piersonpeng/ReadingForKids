import { StrictMode } from 'react'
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

test('playing the same clip again does not load it again', () => {
  // A real element reads its `src` back as a resolved url, so the only way to
  // know a clip is already loaded is to remember what was asked for.
  const audio = createFakeAudio({ resolveSrc: true })
  const { result } = renderHook(() => usePlayer(audio))
  result.current.play({ url: 'page-1.mp3' })
  result.current.play({ url: 'page-1.mp3' })
  expect(audio.srcAssignments).toBe(1)
})

test('the same url played as a span seeks without loading again', () => {
  const audio = createFakeAudio({ resolveSrc: true })
  const { result } = renderHook(() => usePlayer(audio))
  result.current.play({ url: 'page-1.mp3' })
  result.current.play({ url: 'page-1.mp3', from: 4.5 })
  expect(audio.srcAssignments).toBe(1)
  expect(audio.currentTime).toBe(4.5)
})

test('playing a different clip loads it', () => {
  const audio = createFakeAudio({ resolveSrc: true })
  const { result } = renderHook(() => usePlayer(audio))
  result.current.play({ url: 'page-1.mp3' })
  result.current.play({ url: 'page-2.mp3' })
  expect(audio.srcAssignments).toBe(2)
  expect(audio.src).toBe('http://localhost/page-2.mp3')
})

test('a StrictMode remount leaves one listener and no playback of its own', () => {
  const audio = createFakeAudio()
  audio.paused = false // the element was already going when the screen mounted
  const { result, unmount } = renderHook(() => usePlayer(audio), { wrapper: StrictMode })

  expect(audio.listenerCount).toBe(1)
  expect(audio.playCount).toBe(0)
  expect(result.current.playing).toBe(false)
  expect(audio.paused).toBe(true) // the first cleanup paused the element

  // The listener that survived the remount is the live one.
  result.current.play({ url: 'page-1.mp3' })
  expect(result.current.playing).toBe(true)
  audio.finish()
  expect(result.current.playing).toBe(false)

  unmount()
  expect(audio.listenerCount).toBe(0)
})

test('the player hands out plain values rather than getters', () => {
  const audio = createFakeAudio()
  const { result } = renderHook(() => usePlayer(audio))
  const player = result.current

  const playing = Object.getOwnPropertyDescriptor(player, 'playing')
  expect(playing?.get).toBeUndefined()
  expect(playing?.value).toBe(false)

  player.play({ url: 'page-1.mp3' })
  expect(player.playing).toBe(true)
  expect(Object.getOwnPropertyDescriptor(player, 'playing')?.value).toBe(true)

  // The player handed out after the change is plain too.
  expect(Object.getOwnPropertyDescriptor(result.current, 'playing')?.get).toBeUndefined()
})

test('a screen redraws when the player changes', async () => {
  const audio = createFakeAudio()
  const seen: boolean[] = []
  const { result } = renderHook(() => {
    const player = usePlayer(audio)
    seen.push(player.playing)
    return player
  })

  result.current.play({ url: 'page-1.mp3' })
  await waitFor(() => expect(seen).toContain(true))
})

test('the player is rebuilt when a value changes', async () => {
  const audio = createFakeAudio()
  const { result } = renderHook(() => usePlayer(audio))
  const first = result.current

  result.current.play({ url: 'page-1.mp3' })
  await waitFor(() => expect(result.current).not.toBe(first))
  expect(result.current.playing).toBe(true)
})

test('a player asking for its own clip again loads it after another player took the element', () => {
  // Two players, one element: what the element has loaded is the element's
  // business, not one player's, so the first player must load its clip again
  // once the second player has taken the element.
  const audio = createFakeAudio({ resolveSrc: true })
  const first = renderHook(() => usePlayer(audio))
  const second = renderHook(() => usePlayer(audio))

  first.result.current.play({ url: 'page-1.mp3' })
  second.result.current.play({ url: 'page-2.mp3' })
  expect(audio.src).toBe('http://localhost/page-2.mp3')

  first.result.current.play({ url: 'page-1.mp3' })
  expect(audio.src).toBe('http://localhost/page-1.mp3')
  expect(audio.srcAssignments).toBe(3)
})

test('an ended from a clip another player started does not move this player on', async () => {
  const audio = createFakeAudio()
  const first = renderHook(() => usePlayer(audio))
  const second = renderHook(() => usePlayer(audio))

  first.result.current.playAll([{ url: 'page-1.mp3' }, { url: 'page-2.mp3' }])
  second.result.current.play({ url: 'page-3.mp3' })
  expect(audio.src).toBe('page-3.mp3')

  audio.finish()
  await waitFor(() => expect(second.result.current.playing).toBe(false))

  // The first player's queue is its own: the clip the other player started
  // ending does not carry it on to the next page.
  expect(first.result.current.clipIndex).toBe(0)
  expect(first.result.current.playing).toBe(true)
  expect(audio.src).toBe('page-3.mp3')
})

test('paragraph loop returns to its own start and stops on pause', async () => {
  const audio = createFakeAudio()
  const { result } = renderHook(() => usePlayer(audio))
  result.current.play({ url: 'story.mp3', from: 2, to: 3, loop: true })
  audio.setTime(3.02)
  await waitFor(() => expect(audio.currentTime).toBe(2))
  expect(result.current.playing).toBe(true)
  result.current.pause()
  audio.finish()
  expect(audio.paused).toBe(true)
})
