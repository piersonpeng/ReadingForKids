import { expect, test } from 'vitest'
import { prepareDialogue, splitDialogue } from './dialogue'

test('a reporting clause is read by the narrator between two turns by Mia', () => {
  const page = '"Of course," Mia said. "How many new books do you have?"'
  const { passages, speakers, assignments } = prepareDialogue([page, '“Three,” said Ben.', 'Mia asked, “Really?”'])
  expect(passages[0]).toEqual([
    { text: '"Of course,"', dialogue: true, name: 'Mia' },
    { text: 'Mia said.', dialogue: false },
    { text: '"How many new books do you have?"', dialogue: true, name: 'Mia' },
  ])
  const names = new Map(speakers.map((s) => [s.id, s.name]))
  expect(assignments.map((ids) => ids.map((id) => names.get(id)))).toEqual([
    ['Mia', '旁白', 'Mia'], ['Ben', '旁白'], ['旁白', 'Mia'],
  ])
  expect(new Set(speakers.map((s) => s.voiceId)).size).toBe(3)
})

test('a second attribution wins over a continuation and pronouns stay unresolved', () => {
  const parts = splitDialogue('“It’s mine!” said Mia. “No,” Ben replied. “I found it.”')
  expect(parts.map((p) => p.name)).toEqual(['Mia', undefined, 'Ben', undefined, 'Ben'])
  const plan = prepareDialogue([
    'Ben asked, "May I have a look?"', '"The art corner!" she said, pointing at the books.',
    '"Find the book," it said.', '"Who?"', 'It was a notebook.', 'An unfinished “quote.',
  ])
  expect(plan.assignments).toEqual([
    ['narrator', 'character'], ['', 'narrator'], ['', 'narrator'], [''], ['narrator'], ['narrator'],
  ])
})
