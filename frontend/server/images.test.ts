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

test.each([
  [401, { error: { type: 'authorized_error', message: 'Invalid API key', http_code: '401' } }, /HTTP 401.*Invalid API key/],
  [402, { error: { type: 'insufficient_balance_error', message: 'Insufficient balance', http_code: '402' } }, /HTTP 402.*Insufficient balance/],
  [403, {}, /HTTP 403.*账号没有使用该模型的权限/],
])('surfaces MiniMax HTTP error details for status %s', async (status, body, expected) => {
  const directory = mkdtempSync(join(tmpdir(), 'reading-images-error-'))
  globalThis.fetch = vi.fn(async () => new Response(JSON.stringify(body), { status })) as typeof fetch
  try {
    await expect(generateImage({ MINIMAX_API_KEY: 'test-secret' }, directory, { prompt: 'A friendly panda' }))
      .rejects.toThrow(expected)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

test('surfaces per-image safety failures from a successful HTTP response', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'reading-images-safety-'))
  globalThis.fetch = vi.fn(async () => new Response(JSON.stringify({
    data: [{ error: { code: '1027', message: 'output image failed content safety check' } }],
  }), { status: 200 })) as typeof fetch
  try {
    await expect(generateImage({ MINIMAX_API_KEY: 'test-secret' }, directory, { prompt: 'A friendly panda' }))
      .rejects.toThrow('output image failed content safety check')
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})
