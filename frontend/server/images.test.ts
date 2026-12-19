// @vitest-environment node
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, expect, test, vi } from 'vitest'
import { generateImage, imageProviderInfo } from './images'

const originalFetch = globalThis.fetch
afterEach(() => { globalThis.fetch = originalFetch })

test('generates and stores an image locally without exposing the API key', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'reading-images-'))
  const imageBytes = Buffer.from('test-jpeg').toString('base64')
  globalThis.fetch = vi.fn(async (_input, init) => {
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer test-secret')
    const payload = JSON.parse(String(init?.body))
    expect(payload).toMatchObject({ model: 'MiniMax-H3-Image', response_format: 'b64_json' })
    return new Response(JSON.stringify({ data: [{ b64_json: imageBytes }], request_id: 'request-1' }), { status: 200 })
  }) as typeof fetch
  try {
    const result = await generateImage({ MINIMAX_API_KEY: 'test-secret' }, directory, { prompt: 'A friendly panda in a garden' })
    expect(result).toMatchObject({ url: expect.stringMatching(/^\/api\/images\/[a-f0-9-]{36}\.jpeg$/), requestId: 'request-1' })
    expect(existsSync(resolve(directory, result.url.split('/').at(-1)!))).toBe(true)
    expect(readFileSync(resolve(directory, result.url.split('/').at(-1)!)).toString()).toBe('test-jpeg')
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

test('reports image configuration using the server key and supported default model', () => {
  expect(imageProviderInfo({})).toEqual({ configured: false, model: 'MiniMax-H3-Image' })
  expect(imageProviderInfo({ minimax: 'secret', MINIMAX_IMAGE_MODEL: 'MiniMax-H3-Image-Highspeed' })).toEqual({
    configured: true,
    model: 'MiniMax-H3-Image-Highspeed',
  })
  expect(imageProviderInfo({ MINIMAX_IMAGE_MODEL: 'unknown' }).model).toBe('MiniMax-H3-Image')
})
