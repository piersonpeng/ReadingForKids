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

function pages(texts: [string, string][]): Page[] {
  return texts.map(([text, translationZh]) => ({
    text,
    translationZh,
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
  text: [string, string][],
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
      ['I have a red bag.', '我有一个红书包。'],
      ['My bag is on the desk.', '我的书包在桌上。'],
      ['I put my book in the bag.', '我把书放进书包里。'],
      ['I take my bag to school.', '我带着书包去上学。'],
    ],
  ),
  fixture(
    'at-the-zoo',
    'At the Zoo',
    firstTerm,
    'Unit 2',
    2,
    [
      ['We go to the zoo today.', '我们今天去动物园。'],
      ['I see a big elephant.', '我看到一头大象。'],
      ['The monkey is very funny.', '那只猴子真逗。'],
      ['I like the pandas.', '我喜欢那些熊猫。'],
    ],
  ),
  fixture(
    'a-rainy-day',
    'A Rainy Day',
    firstTerm,
    'Unit 3',
    3,
    [
      ['It is a rainy day.', '今天下雨了。'],
      ['I put on my boots.', '我穿上雨靴。'],
      ['My dog runs in the water.', '我的狗在水里跑。'],
      ['We drink hot milk at home.', '我们在家喝热牛奶。'],
    ],
  ),
  fixture(
    'the-big-carrot',
    'The Big Carrot',
    secondTerm,
    'Unit 1',
    1,
    [
      ['I find a big carrot.', '我找到一根大胡萝卜。'],
      ['The carrot is orange.', '这根胡萝卜是橙色的。'],
      ['The rabbit wants the carrot.', '小兔子想要这根胡萝卜。'],
      ['We share the carrot.', '我们一起吃这根胡萝卜。'],
    ],
  ),
  fixture(
    'where-is-my-hat',
    'Where Is My Hat?',
    secondTerm,
    'Unit 1',
    1,
    [
      ['Where is my hat?', '我的帽子在哪儿？'],
      ['It is not on the bed.', '它不在床上。'],
      ['My hat is on the chair.', '我的帽子在椅子上。'],
      ['I put my hat on my head.', '我把帽子戴在头上。'],
    ],
  ),
  fixture(
    'sharing-toys',
    'Sharing Toys',
    secondTerm,
    'Unit 2',
    2,
    [
      ['I have a toy car.', '我有一辆玩具车。'],
      ['Tom has a red ball.', '汤姆有一个红球。'],
      ['We share the toys.', '我们一起玩这些玩具。'],
      ['We play together.', '我们一起玩。'],
    ],
  ),
]
