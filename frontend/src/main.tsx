import { restoreProgress } from './progress/sync'
import { loadProgress } from './progress/progress'
import type { PublicUser } from './screens/AccountControl'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import '@fontsource/nunito/800.css'
import './styles.css'
import './web.css'

const container = document.getElementById('root')
if (!container) {
  throw new Error('Missing #root element')
}

const root = createRoot(container)
if (!location.hash) location.hash = '#home'
async function load() {
  try {
    const [res, session] = await Promise.all([
      fetch('/api/library'),
      fetch('/api/auth/me').then((response) => response.json()).catch(() => ({ user: null })),
    ])
    if (!res.ok) throw new Error()
    const data = await res.json()
    const user = session.user as PublicUser | null
    const progress = user ? await restoreProgress(user.id).catch(() => undefined) : loadProgress()
    root.render(
      <StrictMode>
        <App initial={data} restored={progress} sync initialUser={user} />
      </StrictMode>,
    )
  } catch {
    root.render(
      <main className="empty">
        <p>书架连接失败</p>
        <button onClick={load}>重新加载</button>
      </main>,
    )
  }
}
void load()
