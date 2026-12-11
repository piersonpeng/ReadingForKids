/**
 * Hand-written stories that fill the shelf.
 *
 * They are fixtures: no pictures, no audio, no word list. Each page is one
 * short sentence in the everyday words a third-year child meets, so the
 * screens can be walked through before the real assets are ready.
 */

import type { Course, Page, Story } from '../types'

const firstTerm: Course = {
  publisher: '人教版',
  gradeLevel: '三年级',
  term: '上册',
  sequence: 5,
  title: '人教版 三年级 上册',
}

const secondTerm: Course = {
  publisher: '人教版',
  gradeLevel: '三年级',
  term: '下册',
  sequence: 6,
  title: '人教版 三年级 下册',
}

function pages(texts: string[]): Page[] {
  return texts.map((text) => ({
    text,
    imageUrl: null,
    audioUrl: null,
    duration: null,
    words: [],
  }))
}

function fixture(
  id: string,
  title: string,
  course: Course,
  unitTitle: string,
  unitPosition: number,
  text: string[],
): Story {
  return {
    id: `fixture-${id}`,
    title,
    coverUrl: null,
    course,
    unitTitle,
    unitPosition,
    pages: pages(text),
    words: [],
    fixture: true,
  }
}

export const fixtureStories: Story[] = [
  fixture(
    'my-red-bag',
    'My Red Bag',
    firstTerm,
    'Unit 2',
    2,
    [
      'I have a red bag.',
      'My bag is on the desk.',
      'I put my book in the bag.',
      'I take my bag to school.',
    ],
  ),
  fixture(
    'at-the-zoo',
    'At the Zoo',
    firstTerm,
    'Unit 2',
    2,
    [
      'We go to the zoo today.',
      'I see a big elephant.',
      'The monkey is very funny.',
      'I like the pandas.',
    ],
  ),
  fixture(
    'a-rainy-day',
    'A Rainy Day',
    firstTerm,
    'Unit 3',
    3,
    [
      'It is a rainy day.',
      'I put on my boots.',
      'My dog runs in the water.',
      'We drink hot milk at home.',
    ],
  ),
  fixture(
    'the-big-carrot',
    'The Big Carrot',
    secondTerm,
    'Unit 1',
    1,
    [
      'I find a big carrot.',
      'The carrot is orange.',
      'The rabbit wants the carrot.',
      'We share the carrot.',
    ],
  ),
  fixture(
    'where-is-my-hat',
    'Where Is My Hat?',
    secondTerm,
    'Unit 1',
    1,
    [
      'Where is my hat?',
      'It is not on the bed.',
      'My hat is on the chair.',
      'I put my hat on my head.',
    ],
  ),
  fixture(
    'sharing-toys',
    'Sharing Toys',
    secondTerm,
    'Unit 2',
    2,
    [
      'I have a toy car.',
      'Tom has a red ball.',
      'We share the toys.',
      'We play together.',
    ],
  ),
]
