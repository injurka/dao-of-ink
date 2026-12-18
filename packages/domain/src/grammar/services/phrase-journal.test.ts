import type { PhraseJournalEntry, PhraseJournalRecord } from '../entities/amulet'
import { describe, expect, it } from 'bun:test'
import { addJournalRecord } from './phrase-journal'

const phrase: PhraseJournalRecord = {
  text: '你喝水',
  pinyin: 'ni3 he1 shui3',
  translation: 'Ты пьёшь воду.',
  formulaId: 'F-svo',
  formulaTitle: 'Простая фраза',
  characterIds: ['C-n-6', 'R-he', 'R-shui'],
  source: 'lesson',
}

describe('phrase journal', () => {
  it('combines repeated phrases and counts their sources separately', () => {
    const first = addJournalRecord([], phrase, 2)
    const second = addJournalRecord(first, phrase, 4)
    const updated = addJournalRecord(second, { ...phrase, source: 'free' }, 5)

    expect(updated).toHaveLength(1)
    expect(updated[0]).toMatchObject({ times: 3, firstDay: 2, lastDay: 5, sourceCounts: { lesson: 2, free: 1 } })
  })

  it('keeps earlier phrases after more than 500 unique records', () => {
    const saved = Array.from({ length: 500 }).reduce<PhraseJournalEntry[]>((journal, _, index) =>
      addJournalRecord(journal, { ...phrase, text: String(index) }, index + 1), [])
    const updated = addJournalRecord(saved, phrase, 501)

    expect(updated).toHaveLength(501)
    expect(updated.at(-1)?.text).toBe('0')
  })
})
