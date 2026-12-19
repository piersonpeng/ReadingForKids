import { audioCosts } from './audioCosts.ts'
import { audioWriter, serveAudio, cleanTracks, preserveTracks } from './audio.ts'
import { progressApi } from './progress.ts'
import { readFileSync, existsSync, writeFileSync, renameSync, mkdirSync } from 'node:fs'
import { resolve, dirname, basename } from 'node:path'
import { randomUUID } from 'node:crypto'
import type { Connect } from 'vite'
import { z } from 'zod'
import { catalogSchema, checkCatalog, publishedItems, refreshStoryReferences, seed, type Catalog } from '../src/catalog.ts'
import { generate, storyModelProviders } from './generate.ts'
import { authService } from './auth.ts'
import { generateImage, imageProviderInfo } from './images.ts'

export function api(
  env: Record<string, string>,
  file = resolve('../.reading/catalog.json'),
): Connect.NextHandleFunction {
  const read = () =>
    existsSync(file) ? checkCatalog(catalogSchema.parse(JSON.parse(readFileSync(file, 'utf8')))) : seed
  const dir = resolve(dirname(file), 'audio')
  const imageDir = resolve(dirname(file), 'images')
  function commit(previous: Catalog, updated: Catalog) {
    mkdirSync(dirname(file), { recursive: true })
    const tmp = file + '.' + randomUUID()
    writeFileSync(tmp, JSON.stringify(updated, null, 2), { mode: 0o600 })
    renameSync(tmp, file)
    cleanTracks(dir, previous, updated)
  }
  const costs = audioCosts(dirname(file), env)
  const auth = authService(dirname(file), env)
  const writeAudio = audioWriter(dir, env, read, commit, costs)
  return async (req, res, next) => {
    const path = req.url?.split('?')[0]
    if (!path?.startsWith('/api/')) return next()
    function send(status: number, data: unknown) {
      res.writeHead(status, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      })
      res.end(JSON.stringify(data))
    }
    try {
      if (path?.startsWith('/api/auth/')) return await auth.handle(req, res, path)
      const imageMatch = path?.match(/^\/api\/images\/([a-f0-9-]{36}\.jpeg)$/i)
      if (req.method === 'GET' && imageMatch) {
        const imagePath = resolve(imageDir, basename(imageMatch[1]))
        if (!existsSync(imagePath)) return send(404, { error: '图片不存在' })
        res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable' })
        res.end(readFileSync(imagePath))
        return
      }
      const user = await auth.authenticate(req)
      if (path === '/api/progress') {
        if (!user) return send(401, { error: '登录后才能同步阅读进度' })
        return await progressApi(req, res, resolve(dirname(file), 'progress'), user.id)
      }
      const data = read()
      if (req.method === 'GET' && path === '/api/library')
        return send(200, {
          revision: data.revision,
          books: data.books,
          stories: publishedItems(data.stories),
        })
      const validOrigin =
        req.headers['x-reading-admin'] === '1' &&
        (!req.headers.origin || new URL(req.headers.origin).host === req.headers.host)
      const authorized = validOrigin && user?.role === 'admin'
      if (path !== '/api/audio/costs' && path.startsWith('/api/audio/') && (req.method === 'GET' || req.method === 'HEAD'))
        return serveAudio(req, res, dir, path, data, authorized, send)
      if (!validOrigin) return send(403, { error: '管理请求来源无效' })
      if (!authorized) return send(401, { error: '需要管理员账号登录' })
      if (req.method === 'GET' && path === '/api/audio/costs') return send(200, costs.summary(data))
      if (req.method === 'GET' && path === '/api/generate/providers')
        return send(200, storyModelProviders(env))
      if (
        req.method === 'POST' &&
        ['/api/audio/draft', '/api/audio/quote', '/api/audio/doubao', '/api/audio/generate', '/api/audio/multi-generate', '/api/audio/upload', '/api/audio/delete'].includes(path)
      )
        return await writeAudio(req, path, send)
      if (req.method === 'GET' && path === '/api/admin')
        return send(200, {
          ...data,
          ...(req.headers['x-audio-costs'] === '1' ? { costs: costs.summary(data) } : {}),
          ...(req.headers['x-story-generation-providers'] === '1'
            ? { generationProviders: storyModelProviders(env) }
            : {}),
          ...(req.headers['x-story-generation-providers'] === '1'
            ? { imageProvider: imageProviderInfo(env) }
            : {}),
        })
      if (req.method !== 'POST' || !req.headers['content-type']?.startsWith('application/json'))
        return send(405, { error: '请求方式错误' })
      let body = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        body += chunk
        if (body.length > 4000000) return send(413, { error: '内容过大' })
      }
      const input = JSON.parse(body)
      if (input.revision !== data.revision) return send(409, { error: '内容已更新，请刷新页面后重试' })
      if (path === '/api/images/generate') return send(200, await generateImage(env, imageDir, input))
      if (path === '/api/audio/prices') {
        const rate = z.number().positive().max(1000000)
        costs.setPrices(z.object({ doubaoRate: rate, minimaxRate: rate.nullable() }).parse(input))
        return send(200, costs.summary(data))
      }
      if (path === '/api/audio/reconcile') {
        const { id, actual } = z.object({
          id: z.uuid(), actual: z.number().nonnegative().max(1000000),
        }).parse(input)
        costs.reconcile(id, actual)
        return send(200, costs.summary(data))
      }
      if (path === '/api/generate') {
        const book = data.books.find((b) => b.id === input.bookId)
        if (!book) throw new Error('教材不存在')
        return send(
          200,
          await generate(
            book,
            input.position,
            z.string().max(200).parse(input.theme),
            env,
            data.storySettings,
            data.stories.filter((story) => story.bookId === book.id),
            z.enum(['minimax', 'doubao']).default('minimax').parse(input.provider),
          ),
        )
      }
      if (path === '/api/admin') {
        const updated = catalogSchema.parse({ ...input, storySettings: input.storySettings ?? data.storySettings })
        refreshStoryReferences(data, updated)
        checkCatalog(updated)
        if (read().revision !== updated.revision)
          return send(409, { error: '内容已更新，请刷新页面后重试' })
        updated.revision++
        preserveTracks(data, updated)
        commit(data, updated)
        return send(200, updated)
      }
      send(404, { error: '未知地址' })
    } catch (e) {
      const msg =
        e instanceof z.ZodError
          ? '请检查教材、词义、句式和故事是否填写完整'
          : e instanceof SyntaxError
            ? '无法解析 JSON 数据'
            : e instanceof Error && !('code' in e)
              ? e.message
              : '请求失败，请检查服务配置和连接'
      send(400, { error: msg })
    }
  }
}
