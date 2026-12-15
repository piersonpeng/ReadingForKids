import { restoreProgress } from './progress/sync'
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
async function load() {
  try {
    const [res, progress] = await Promise.all([
      fetch('/api/library'),
      restoreProgress().catch(() => undefined),
    ])
    if (!res.ok) throw new Error()
    const data = await res.json()
    root.render(
      <StrictMode>
        <App initial={data} restored={progress} sync />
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
