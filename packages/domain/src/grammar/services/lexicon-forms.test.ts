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

describe('lexicon gloss forms', () => {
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
