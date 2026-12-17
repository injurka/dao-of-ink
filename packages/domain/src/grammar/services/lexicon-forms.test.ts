import { lexicon } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'

const REQUIRED: Record<string, readonly string[]> = {
  noun: ['nom', 'gen', 'dat', 'acc'],
  verb: ['inf', 'infModal', 'pres1', 'pres2', 'pres3', 'pastM', 'pastF'],
  modal_verb: ['pres1', 'pres2', 'pres3'],
  adjective: ['predM', 'predF', 'predN', 'comp'],
  pronoun: ['nom', 'acc'],
  adverb: ['adv'],
  time_word: ['adv'],
}

const lexeme = (id: string) => lexicon.find(entry => entry.id === id)!

describe('lexicon gloss forms', () => {
  it('keeps the L01-1 batch readings, translations and Russian forms consistent', () => {
    expect(lexeme('L-c-820d')).toMatchObject({ form: '舍', pinyin: 'she4' })
    expect(lexeme('L-c-755c').gloss.forms.acc).toBe('домашний скот')
    expect(lexeme('L-c-9e64').gloss.forms.acc).toBe('журавля')
    expect(lexeme('L-w-9999-6c34').gloss.forms.acc).toBe('духи')
    expect(lexeme('L-a-9ad8-7ea7').gloss.forms).toMatchObject({
      predM: 'высший',
      predF: 'высшая',
      predN: 'высшее',
      comp: 'выше',
    })
    expect(lexeme('L-yi-chair').gloss).toMatchObject({
      lemma: 'стул',
      gender: 'm',
      forms: { nom: 'стул', gen: 'стула', dat: 'стулу', acc: 'стул' },
    })
    expect(lexeme('L-v-5f00-8f66').gloss).toMatchObject({
      lemma: 'вести машину',
      forms: { inf: 'вести машину', pres1: 'веду машину', pastF: 'вела машину' },
    })
    expect(lexeme('L-v-671f-5f85').gloss.forms).toMatchObject({ infModal: 'ожидать', fut1: 'буду ожидать' })
    expect(lexeme('L-v-671f-5f85').gloss.forms.completedM).toBeUndefined()
    expect(lexeme('L-v-9700-8981').gloss.forms).toMatchObject({ infModal: 'нуждаться', fut1: 'буду нуждаться' })
    expect(lexeme('L-v-9700-8981').gloss.forms.fut3).not.toBe('понадобится')
    expect(lexeme('L-w-51fa-5dee')).toMatchObject({
      form: '出差',
      pos: ['verb'],
      sem: ['travel'],
      gloss: { lemma: 'отправляться в командировку', forms: { inf: 'отправляться в командировку' } },
    })
  })

  it('describes every Russian form the glosser can ask for', () => {
    const missing: string[] = []

    for (const lexeme of lexicon) {
      for (const pos of lexeme.pos) {
        for (const form of (pos === 'adverb' && lexeme.sem.includes('negation') ? ['neg'] : REQUIRED[pos] ?? [])) {
          if (!lexeme.gloss.forms[form])
            missing.push(`${lexeme.id} (${lexeme.form}): ${form}`)
        }
      }
    }

    expect(missing).toEqual([])
  })
})
