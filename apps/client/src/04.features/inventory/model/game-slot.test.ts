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
