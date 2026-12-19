import { allCharacters, customers, progressionPlan } from '@dao-of-ink/data'
import { completedChapterProgression, createCraftedAmulet, finalGuest, validateAmuletLayout } from '@dao-of-ink/domain'

const plan = progressionPlan.filter(s => s.id !== 'ch9-step06')
const known = [...new Set(plan.flatMap(s => s.newCharacters))]
const guest = customers.find(c => c.id === finalGuest)!
const ids = [...guest.studyLine!.target].map(c => allCharacters.find(x => x.char === c)!.id)
const validation = validateAmuletLayout(ids, 'F-conditional')
const letter = createCraftedAmulet(
  validation,
  ids,
  66,
  'final-letter',
)

if (!letter)
  throw new Error(validation.sageFeedback)

console.log(JSON.stringify({
  completedOrderIds: customers.filter(c => c.campaign && c.id !== finalGuest).map(c => `story:${c.id}:1`),
  progression: completedChapterProgression(9, plan),
  day: 66,
  coins: 225,
  unlockedCharacters: known,
  quantities: Object.fromEntries(known.map(id => [id, 3])),
  ownedFormulaIds: [...new Set(plan.flatMap(s => s.grants?.formula ?? []).concat(['F-svo']))],
  craftedAmulets: [letter],
  shopShift: null,
}))
