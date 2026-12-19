import { addJournalRecord, createStudyHistory, journalRecordFromAmulet, reviewMeaningCard, reviewSrsCard } from '@dao-of-ink/domain'
import { createInitialGameState, exportGame, parseBackup, scheduleFsrsRecall } from '@dao-of-ink/infrastructure'
import { expect, it } from 'bun:test'
import { gameStatePresets } from '~/04.features/dev-tools/model/game-state-presets'
import { tutorialSkipAmulets } from '~/04.features/onboarding/model/tutorial-skip'
import { useGameSlot } from './game-slot'

it('loads every built-in campaign stage without requiring new save fields', () => {
  const slot = useGameSlot()

  for (const { snapshot } of gameStatePresets) {
    slot.restoreState(parseBackup(exportGame(snapshot)))
    expect(slot.snapshot()).toEqual({ ...snapshot, shopShift: null, studyHistory: createStudyHistory() })
  }
})

it('round trips the learning maps, solutions, shift, phrases and mistakes through a portable snapshot', () => {
  const slot = useGameSlot()
  const state = createInitialGameState()
  const card = reviewMeaningCard(
    undefined,
    true,
    1,
    scheduleFsrsRecall,
    1000,
  )
  state.srsProgress['R-shui'] = reviewSrsCard(
    undefined,
    'R-shui',
    'again',
    1,
    scheduleFsrsRecall,
    1000,
  )
  state.meaningReviewProgress['R-shui'] = card
  state.wordReviewProgress.word = card
  state.wordReviewDays.word = 1
  state.studyHistory = { attempts: 3, correct: 2, mistakes: [{ kind: 'writing', id: 'R-shui', misses: 1, day: 1 }] }
  state.completedScrollSolutions.ming = {
    nodes: [{
      id: 'n',
      type: 'anchor',
      q: 0,
      r: 0,
      character: '日',
    }],
    connections: [{
      id: 'e',
      q1: 0,
      r1: 0,
      q2: 1,
      r2: 0,
      active: true,
    }],
    radius: 2,
    hexSize: 10,
    completedAt: 123,
  }
  state.craftedAmulets = tutorialSkipAmulets()
  state.phraseJournal = addJournalRecord([], journalRecordFromAmulet(state.craftedAmulets[0]!), 1)
  state.shopShift = {
    day: 1,
    visitors: [],
    visitorIndex: 0,
    boughtToday: { ink: 1 },
    dayStats: {
      servedCount: 0,
      perfectCount: 0,
      dismissedCount: 0,
      copperEarned: 0,
      copperSpent: 12,
      reputationEarned: 0,
      dealsLog: [],
    },
  }
  slot.restoreState(state)
  const snapshot = slot.snapshot()
  slot.srsProgress.value = {}
  slot.phraseJournal.value = []
  expect(parseBackup(exportGame(structuredClone(snapshot)))).toEqual(state)
  expect(() => parseBackup(exportGame({ ...state, shopShift: { ...state.shopShift!, visitorIndex: 1 } }))).toThrow()
  expect(() => parseBackup(exportGame({ ...state, studyHistory: { ...state.studyHistory!, correct: 100 } }))).toThrow()
  expect(() => parseBackup(exportGame({ ...state, coins: -1 }))).toThrow()
})

it('returns reserved tablets once and keeps the final exam progress in a legacy save', () => {
  const slot = useGameSlot()
  const state = {
    ...createInitialGameState(),
    quantities: { 'R-shui': 2 },
    craftedAmulets: tutorialSkipAmulets().map(item => ({ ...item, thread: 'tide' })),
    courtyard: { trials: 3, garden: { signs: ['shore', 'lamp', 'tree'] } },
  }
  slot.restoreState(parseBackup(exportGame(state)))
  const copy = slot.snapshot()
  expect(copy).not.toHaveProperty('courtyard')
  expect(copy.craftedAmulets).toEqual(tutorialSkipAmulets())
  expect(copy.quantities).toEqual({ 'R-shui': 3, 'R-yue': 1, 'R-mu': 1 })
  expect(copy.progression.passAnswers).toBe(3)
  slot.restoreState(parseBackup(exportGame(copy)))
  expect(slot.snapshot()).toEqual(copy)
  expect(() => parseBackup(exportGame({ ...copy, progression: { ...copy.progression, passAnswers: 6 } }))).toThrow()
})
