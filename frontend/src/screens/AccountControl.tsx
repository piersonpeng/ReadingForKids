import { useState } from 'react'
import type { FormEvent } from 'react'
export type PublicUser = { id: string; email: string; role: 'user' | 'admin' }

export function AccountControl({ user, changed }: { user: PublicUser | null; changed: (user: PublicUser | null) => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/auth/continue', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || '登录失败')
      await changed(data.user)
      setOpen(false)
      setPassword('')
    } catch (e) { setError(e instanceof Error ? e.message : '登录失败') }
    finally { setBusy(false) }
  }
  async function logout() {
    const response = await fetch('/api/auth/logout', { method: 'POST' })
    if (response.ok) await changed(null)
  }
  return (
    <div className="account-control">
      {user ? <><span>{user.role === 'admin' ? '管理员' : '已登录'} · {user.email}</span><button onClick={() => void logout()}>退出</button></> : <button onClick={() => { setOpen(!open); setError('') }}>登录 / 注册</button>}
      {open && !user && <div className="account-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false) }}>
        <form className="account-form" role="dialog" aria-modal="true" aria-labelledby="account-title" onSubmit={(event) => void submit(event)}>
          <button className="account-close" type="button" aria-label="关闭" onClick={() => setOpen(false)}>×</button>
          <span className="account-sprout" aria-hidden="true">✿</span>
          <h2 id="account-title">同步你的阅读进度</h2>
          <p>首次使用会自动创建账号，已有账号将直接登录。</p>
          <label>邮箱<input type="email" required maxLength={254} autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
          <label>密码<input type="password" required minLength={10} maxLength={200} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label>
          <small>密码至少 10 位。游客也可以直接阅读，进度会保存在当前设备。</small>
          {error && <span role="alert">{error}</span>}
          <button className="primary" disabled={busy}>{busy ? '请稍候…' : '登录 / 注册'}</button>
        </form>
      </div>}
    </div>
  )
}
