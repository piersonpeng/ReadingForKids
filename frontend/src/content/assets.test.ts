import { expect, test } from 'vitest'
import { audioUrl, imageUrl } from './assets'

test('resolves pictures that are on disk', () => {
  expect(imageUrl('images/page-01.jpg')).toEqual(expect.any(String))
  expect(imageUrl('images/page-04.jpg')).toEqual(expect.any(String))
})

test('returns null for a picture that is not on disk', () => {
  expect(imageUrl('images/not-a-page.jpg')).toBeNull()
})

test('resolves the graceful lady clips and nothing else', () => {
  expect(audioUrl('audio/graceful-lady/page-01.mp3')).toEqual(expect.any(String))
  expect(audioUrl('audio/gentle-voiced-man/page-01.mp3')).toBeNull()
})
