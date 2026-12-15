import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

// jsdom has no media engine, so it answers every call to the audio element
// with a "not implemented" error. The tests never need to hear anything, and
// the player has its own tests against a fake element, so the media element
// is quiet here and the test output stays clean.
if (typeof window !== 'undefined') {
  window.HTMLMediaElement.prototype.pause = () => {}
  window.HTMLMediaElement.prototype.play = () => Promise.resolve()

  // Vitest does not enable globals here, so Testing Library cannot clean up
  // after itself; every test starts with an empty document.
  afterEach(() => {
    cleanup()
  })
}
