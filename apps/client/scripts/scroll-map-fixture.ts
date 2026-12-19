import { allCharacters, mysteryScrolls } from '@dao-of-ink/data'
import { completedChapterProgression } from '@dao-of-ink/domain'

const scrolls = mysteryScrolls.map(s => s.id)
const target = mysteryScrolls.find(s => s.char === '菜')!.id

console.log(JSON.stringify({
  progression: completedChapterProgression(9),
  unlockedCharacters: allCharacters.map(c => c.id),
  completedScrollIds: [...scrolls.filter(id => id !== target), target],
  ownedScrollIds: scrolls,
  revealedScrollMapIds: scrolls,
  completedScrollSolutions: {},
  shopShift: null,
  day: 67,
}))
