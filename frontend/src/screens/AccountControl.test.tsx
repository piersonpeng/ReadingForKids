import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { AccountControl } from './AccountControl'

test('offers one login and registration form that automatically creates new accounts', async () => {
  const user = userEvent.setup()
  const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
    ok: true,
    json: async () => ({ user: { id: '11111111-1111-4111-8111-111111111111', email: 'new@example.com', role: 'user' } }),
  } as Response)
  const changed = vi.fn(async () => {})
  render(<AccountControl user={null} changed={changed} />)
  await user.click(screen.getByRole('button', { name: '登录 / 注册' }))
  expect(screen.getByText('首次使用会自动创建账号，已有账号将直接登录。')).toBeInTheDocument()
  await user.type(screen.getByLabelText('邮箱'), 'new@example.com')
  await user.type(screen.getByLabelText('密码'), 'long-password-123')
  await user.click(screen.getByRole('dialog').querySelector('button.primary') as HTMLButtonElement)
  expect(fetchMock).toHaveBeenCalledWith('/api/auth/continue', expect.objectContaining({ method: 'POST' }))
  expect(changed).toHaveBeenCalledWith({ id: '11111111-1111-4111-8111-111111111111', email: 'new@example.com', role: 'user' })
})
