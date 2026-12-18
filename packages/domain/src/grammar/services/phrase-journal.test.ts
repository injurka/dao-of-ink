import type { CraftedAmulet, PhraseJournalRecord } from '../entities/amulet'
import { describe, expect, it } from 'bun:test'
import { addJournalRecord, restorePhraseJournal } from './phrase-journal'

const phrase: PhraseJournalRecord = {
  text: '你喝水',
  pinyin: 'ni3 he1 shui3',
  translation: 'Ты пьёшь воду.',
  formulaId: 'F-svo',
  formulaTitle: 'Простая фраза',
  characterIds: ['C-n-6', 'R-he', 'R-shui'],
  source: 'lesson',
}

function amulet(id: string, createdAtDay: number): CraftedAmulet {
  return {
    ...phrase,
    id,
    createdAtDay,
    baseValueCopper: 55,
    withoutStencil: false,
  }
}

describe('phrase journal', () => {
  it('migrates duplicate amulets and keeps the separate sources on reload', () => {
    const restored = restorePhraseJournal([], [amulet('first', 2), amulet('second', 4)])

    expect(restored).toHaveLength(1)
    expect(restored[0]).toMatchObject({ times: 2, firstDay: 2, lastDay: 4, sourceCounts: { lesson: 2 } })

    const updated = addJournalRecord(restored, { ...phrase, source: 'free' }, 5)
    const reloaded = restorePhraseJournal(updated, [])

    expect(reloaded).toHaveLength(1)
    expect(reloaded[0]).toMatchObject({ times: 3, firstDay: 2, lastDay: 5, sourceCounts: { lesson: 2, free: 1 } })
  })

  it('keeps earlier phrases after more than 500 unique records', () => {
    const saved = Array.from({ length: 500 }).reduce<ReturnType<typeof restorePhraseJournal>>((journal, _, index) =>
      addJournalRecord(journal, { ...phrase, text: String(index) }, index + 1), [])
    const updated = addJournalRecord(saved, phrase, 501)

    expect(updated).toHaveLength(501)
    expect(updated.at(-1)?.text).toBe('0')
  })

  it('repairs legacy journal entries saved without sourceCounts', () => {
    const legacy = [{
      ...phrase,
      times: 3,
      firstDay: 2,
      lastDay: 7,
    }]
    const restored = restorePhraseJournal(legacy, [])

    expect(restored).toHaveLength(1)
    expect(restored[0]).toMatchObject({ times: 3, firstDay: 2, lastDay: 7, sourceCounts: { lesson: 3 } })
  })
})
