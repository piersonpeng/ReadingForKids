import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { Picture } from './Picture'

test('shows the picture', () => {
  render(<Picture url="/page-01.jpg" alt="Tom holds a blue toothbrush" />)
  expect(screen.getByRole('img', { name: 'Tom holds a blue toothbrush' })).toHaveAttribute('src', '/page-01.jpg')
})

test('stands in for a picture that is missing', () => {
  render(<Picture url={null} alt="Tom uses the red toothbrush" />)
  const placeholder = screen.getByRole('img', { name: 'Tom uses the red toothbrush' })
  expect(placeholder).toHaveTextContent('暂无图片')
})
