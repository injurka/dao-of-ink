import type { LexemeData, PartOfSpeechData, StudyExample } from '@dao-of-ink/data'
import type { SpellFormulaId } from '@dao-of-ink/domain'
import { constructionLessons, dictionaryNotes, partOfSpeechLessons, partsOfSpeech } from '@dao-of-ink/data'
import { SPELL_FORMULAS } from '@dao-of-ink/domain'

export interface StudyLesson {
  title: string
  category: string
  chinese?: string
  pinyin?: string
  intro?: string
  steps?: readonly string[]
  sections?: readonly { title: string, text: string }[]
  examples?: readonly StudyExample[]
  featured?: StudyExample
}

const formulaById = new Map(SPELL_FORMULAS.map(formula => [formula.id, formula]))
const roleById = new Map(partsOfSpeech.map(role => [role.id, role]))

export function constructionLesson(id: SpellFormulaId, featured?: StudyExample): StudyLesson | undefined {
  const formula = formulaById.get(id)

  if (!formula)
    return featured ? { title: 'Фраза из журнала', category: 'Журнал фраз', featured } : undefined

  const lesson = constructionLessons[id]
  const examples = lesson.examples.filter(example =>
    example.chinese.replace(/[，。？！]/g, '') !== featured?.chinese.replace(/[，。？！]/g, ''))

  return {
    title: formula.title,
    category: featured ? 'Журнал фраз' : 'Грамматика',
    chinese: formula.chineseTitle,
    intro: lesson.when,
    steps: lesson.steps,
    examples,
    featured,
    sections: [{ title: 'На что обратить внимание', text: lesson.tip }],
  }
}

export function partOfSpeechLesson(role: PartOfSpeechData): StudyLesson | undefined {
  const lesson = partOfSpeechLessons[role.id]

  if (!lesson)
    return

  return {
    title: role.name,
    category: 'Части речи',
    chinese: role.chineseName,
    pinyin: role.pinyin,
    intro: role.description,
    sections: [
      { title: 'Когда использовать', text: lesson.when },
      { title: 'На что обратить внимание', text: lesson.tip },
    ],
    examples: lesson.examples,
  }
}

export function wordLesson(word: LexemeData): StudyLesson | undefined {
  const note = dictionaryNotes[word.form]
  const roles = word.pos.flatMap((id) => {
    const role = roleById.get(id === 'measure' ? 'measure_word' : id)

    return role ? [role] : []
  })
  const usage = word.note ?? note?.grammar
  const examples = note?.examples?.filter(example => example.chinese.includes(word.form)).slice(0, 3)

  if (!usage && !roles.length && !examples?.length)
    return

  return {
    title: word.gloss.lemma,
    category: 'Слово из Книги фраз',
    featured: { chinese: word.form, pinyin: word.pinyin, translation: word.gloss.lemma },
    sections: usage
      ? [{ title: 'Употребление', text: usage }]
      : roles.map(role => ({ title: role.name, text: role.description })),
    examples: examples?.map(({ chinese, pinyin, translation, note }) => ({ chinese, pinyin, translation, note })),
  }
}
