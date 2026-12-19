import { randomUUID } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { z } from 'zod'

const imageModels = ['MiniMax-H3-Image', 'MiniMax-H3-Image-Highspeed'] as const
export const imageProviderInfo = (env: Record<string, string>) => ({
  configured: !!(env.LLM_API_KEY || env.MINIMAX_API_KEY || env.minimax),
  model: imageModels.includes(env.MINIMAX_IMAGE_MODEL as typeof imageModels[number])
    ? env.MINIMAX_IMAGE_MODEL!
    : 'MiniMax-H3-Image',
})

const requestSchema = z.object({
  model: z.enum(['MiniMax-H3-Image', 'MiniMax-H3-Image-Highspeed']).optional(),
  prompt: z.string().trim().min(1).max(32000),
})

export async function generateImage(
  env: Record<string, string>,
  directory: string,
  input: unknown,
) {
  const { prompt, model } = requestSchema.parse(input)
  const apiKey = env.LLM_API_KEY || env.MINIMAX_API_KEY || env.minimax
  if (!apiKey) throw new Error('请在服务端 .env 配置 MiniMax 图片生成密钥')
  const selectedModel = model || imageProviderInfo(env).model
  const response = await fetch('https://api.minimax.io/v1/images/generations', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: selectedModel,
      prompt,
      size: '1024x1024',
      output_format: 'jpeg',
      response_format: 'b64_json',
    }),
    signal: AbortSignal.timeout(600000),
  })
  const result = await response.json().catch(() => ({})) as {
    data?: { b64_json?: string; error?: { message?: string } }[]
    request_id?: string
    usage?: { generated_images?: number }
    base_resp?: { status_msg?: string }
    error?: { message?: string; type?: string; http_code?: string }
  }
  if (!response.ok) {
    const statusHint: Record<number, string> = {
      400: '请求参数无效',
      401: 'API Key 无效或未获授权',
      402: '账户余额或额度不足',
      403: '账号没有使用该模型的权限',
      429: '请求频率超限，请稍后重试',
    }
    const detail = result.error?.message || result.base_resp?.status_msg || result.data?.find((entry) => entry.error?.message)?.error?.message
    const summary = detail || statusHint[response.status] || '请检查 MiniMax 服务状态、密钥、账户额度和模型权限'
    throw new Error(`MiniMax 图片生成失败（HTTP ${response.status}）：${summary}`)
  }
  const image = result.data?.find((entry) => entry.b64_json)
  if (!image?.b64_json) throw new Error(result.data?.[0]?.error?.message || '图片生成失败，请稍后重试')
  const filename = randomUUID() + '.jpeg'
  mkdirSync(directory, { recursive: true })
  writeFileSync(resolve(directory, filename), Buffer.from(image.b64_json, 'base64'), { mode: 0o600 })
  return {
    url: `/api/images/${filename}`,
    requestId: result.request_id ?? null,
    generatedImages: result.usage?.generated_images ?? 1,
  }
}
