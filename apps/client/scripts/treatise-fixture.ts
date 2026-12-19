import { allCharacters } from '@dao-of-ink/data'
import { completedChapterProgression, createInitialSrsCard } from '@dao-of-ink/domain'

console.log(JSON.stringify({
  progression: completedChapterProgression(9),
  unlockedCharacters: allCharacters.map(c => c.id),
  srsProgress: Object.fromEntries(allCharacters.map(({ id }) => [id, {
    ...createInitialSrsCard(id),
    repetitions: 4,
    intervalDays: 33,
    lastReviewedDay: 65,
    dueDay: 98,
  }])),
  shopShift: null,
  day: 67,
}))
