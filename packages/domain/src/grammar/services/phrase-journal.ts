import type { CraftedAmulet, PhraseJournalEntry, PhraseJournalRecord } from '../entities/amulet'

export function journalRecordFromAmulet(amulet: CraftedAmulet): PhraseJournalRecord {
  const {
    text,
    pinyin,
    translation,
    formulaId,
    formulaTitle,
    characterIds,
  } = amulet

  return {
    text,
    pinyin,
    translation,
    formulaId,
    formulaTitle,
    characterIds,
    source: 'lesson',
  }
}

function counts(entry: PhraseJournalEntry) {
  return entry.sourceCounts ?? { [entry.source]: entry.times }
}

function combine(previous: PhraseJournalEntry, entry: PhraseJournalEntry): PhraseJournalEntry {
  const before = counts(previous)
  const added = counts(entry)
  const latest = entry.lastDay >= previous.lastDay ? entry : previous

  return {
    ...latest,
    times: previous.times + entry.times,
    firstDay: Math.min(previous.firstDay, entry.firstDay),
    lastDay: Math.max(previous.lastDay, entry.lastDay),
    sourceCounts: { lesson: (before.lesson ?? 0) + (added.lesson ?? 0), free: (before.free ?? 0) + (added.free ?? 0) },
  }
}

function atDay(record: PhraseJournalRecord, day: number): PhraseJournalEntry {
  return {
    ...record,
    characterIds: [...record.characterIds],
    times: 1,
    firstDay: day,
    lastDay: day,
    sourceCounts: { [record.source]: 1 },
  }
}

export function restorePhraseJournal(savedEntries: readonly PhraseJournalEntry[] | undefined, amulets: readonly CraftedAmulet[]): PhraseJournalEntry[] {
  const entries = savedEntries?.length
    ? savedEntries
    : amulets.map(amulet =>
        atDay(journalRecordFromAmulet(amulet), amulet.createdAtDay))
  const byText = new Map<string, PhraseJournalEntry>()

  for (const entry of entries) {
    const previous = byText.get(entry.text)

    byText.set(entry.text, previous
      ? combine(previous, entry)
      : { ...entry, characterIds: [...entry.characterIds], sourceCounts: { ...counts(entry) } })
  }

  return [...byText.values()].sort((a, b) => b.lastDay - a.lastDay)
}

export function addJournalRecord(entries: readonly PhraseJournalEntry[], record: PhraseJournalRecord, day: number): PhraseJournalEntry[] {
  const entry = atDay(record, day)
  const previous = entries.find(item => item.text === entry.text)

  return [previous ? combine(previous, entry) : entry, ...entries.filter(item => item.text !== entry.text)]
}
