import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { layoutWords } from '../content/words'
import { realStory } from '../content/realStory'
import { StoryText } from './StoryText'

const page = realStory.pages[7]                       // "Good night, Tom."
const words = layoutWords(page.text, page.words)

test('shows the sentence with its punctuation', () => {
  render(<StoryText text={page.text} words={words} activeIndex={-1} onWordTap={() => {}} />)
  expect(screen.getByRole('button', { name: 'Good' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'night,' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Tom.' })).toBeInTheDocument()
})

test('marks the word being read', () => {
  render(<StoryText text={page.text} words={words} activeIndex={1} onWordTap={() => {}} />)
  expect(screen.getByRole('button', { name: 'night,' })).toHaveAttribute('aria-current', 'true')
  expect(screen.getByRole('button', { name: 'Good' })).not.toHaveAttribute('aria-current')
})

test('marks the words the story is teaching', () => {
  const first = realStory.pages[0]
  render(<StoryText text={first.text} words={layoutWords(first.text, first.words)} activeIndex={-1} onWordTap={() => {}} />)
  expect(screen.getByRole('button', { name: 'toothbrush' })).toHaveClass('extension')
})

test('reports a tapped word and its position', async () => {
  const onWordTap = vi.fn()
  render(<StoryText text={page.text} words={words} activeIndex={-1} onWordTap={onWordTap} />)
  await userEvent.click(screen.getByRole('button', { name: 'night,' }))
  expect(onWordTap).toHaveBeenCalledWith(words[1], 1)
})

test('is plain text when words cannot be tapped', () => {
  render(<StoryText text="Hello there." words={[]} activeIndex={-1} />)
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
  expect(screen.getByText('Hello there.')).toBeInTheDocument()
})

test('keeps the punctuation of a teaching word on the page', () => {
  const first = realStory.pages[0]
  const { container } = render(
    <StoryText text={first.text} words={layoutWords(first.text, first.words)} activeIndex={-1} onWordTap={() => {}} />,
  )
  expect(container.textContent).toBe('Tom has a blue toothbrush.')
  expect(screen.getByRole('button', { name: 'toothbrush' })).toHaveTextContent('toothbrush')
})
