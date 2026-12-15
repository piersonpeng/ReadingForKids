import { loadProgress, mergeProgress, saveProgress, type Progress } from './progress'

async function exchange(progress?: Progress): Promise<Progress> {
  const response = await fetch('/api/progress', {
    method: progress ? 'POST' : 'GET',
    headers: { 'X-Reading-Progress': '1', 'Content-Type': 'application/json' },
    body: progress ? JSON.stringify(progress) : undefined,
    keepalive: !!progress && JSON.stringify(progress).length < 60000,
    signal: AbortSignal.timeout(5000),
  })
  if (!response.ok) throw new Error('阅读进度暂未同步')
  return response.json()
}

export async function restoreProgress() {
  const remote = await exchange()
  const merged = mergeProgress(remote, loadProgress())
  saveProgress(merged)
  if (JSON.stringify(merged) !== JSON.stringify(remote)) await exchange(merged)
  return merged
}
export async function syncStory(id: string, progress: Progress) {
  await exchange({ stories: { [id]: progress.stories[id] } })
}
