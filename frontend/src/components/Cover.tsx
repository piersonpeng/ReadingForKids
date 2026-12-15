import type { Story } from '../types'

export const covers = [
  'my-red-bag',
  'the-big-carrot',
  'a-rainy-day',
  'where-is-my-hat',
  'sharing-toys',
  'at-the-zoo',
  'banana',
]
export function storyArt(story: Story) {
  const slug = story.id.replace(/^fixture-/, '')
  return story.coverUrl || (covers.includes(slug) ? '/art/' + slug + '.webp' : null)
}
export function Cover({ story }: { story: Story }) {
  const url = storyArt(story) ?? '/art/reading.webp'
  return <img className="art" src={url} alt="" />
}
