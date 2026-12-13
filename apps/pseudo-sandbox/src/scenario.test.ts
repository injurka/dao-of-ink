import { getChapterSteps } from '@dao-of-ink/data'
import { isStepComplete } from '@dao-of-ink/domain'
import { describe, expect, it } from 'bun:test'
import { getTutorialVisitors, makeStepScenario, previewCombinations, previewShop } from './scenario'
import { tutorialRoute } from './tutorial-scenario'

describe('маршрут кампании в просмотрщике', () => {
  it('показывает каждый этап обучения, который распознаёт игра', () => {
    expect(tutorialRoute.map(frame => frame.stage)).toEqual(tutorialRoute.map(frame => frame.id))
    expect([...new Set(tutorialRoute.map(frame => frame.step.id))]).toEqual(getChapterSteps(0).map(step => step.id))
    expect(getTutorialVisitors(tutorialRoute.find(frame => frame.id === 'water-sale')!)[0]?.id).toBe('NPC-farmer-day1')
    expect(getTutorialVisitors(tutorialRoute.find(frame => frame.id === 'sun-order')!)[0]?.id).toBe('NPC-farmer-day2-sun')
    expect(getTutorialVisitors(tutorialRoute.find(frame => frame.id === 'svo-purchase')!)[0]?.kind).toBe('merchant')
  })

  it('показывает сочетание 日 и 月 после получения Свитка Света', () => {
    const combinations = (id: string) => {
      const frame = tutorialRoute.find(frame => frame.id === id)!

      return previewCombinations(
        frame.step,
        frame.progression,
        frame.unlockedCharacters,
        [],
        frame,
      )
        .map(({ character }) => character.char)
    }

    expect(combinations('ming-purchase')).not.toContain('明')
    expect(combinations('ming-scroll')).toContain('明')
  })

  it('различает сюжетный и обычный визиты Ли при переходе на новый день', () => {
    const step = getChapterSteps(1)[0]!
    const initial = makeStepScenario(step)
    const characterIds = ['R-shui', 'R-ri', 'R-yue', 'C-ming']
    const input = {
      ...initial,
      step,
      characterIds,
      formulaIds: [],
      reputation: 10,
      storyCompletedToday: false,
    }

    expect(isStepComplete(step, initial.progression)).toBe(false)
    expect(previewShop({ ...input, day: 2 }).queue.map(visit => visit.name)).toEqual(['Садовница Мэй', 'Торговка Цай'])
    expect(previewShop({ ...input, day: 3 }).queue.map(visit => visit.name)).toEqual(['Крестьянин Ли', 'Писец Фан'])
    expect(previewShop({ ...input, day: 2, characterIds: ['R-shui'] }).eligible.map(({ customer }) => customer.id)).toEqual(['NPC-farmer-01'])
  })

  it('ставит обязательную встречу поздней главы в очередь по учебному шагу', () => {
    const step = getChapterSteps(5)[2]!
    const initial = makeStepScenario(step)
    const input = { ...initial, step, reputation: 0, storyCompletedToday: false }

    expect(previewShop(input).queue[0]?.id).toBe('NPC-road-05-1')
    expect(previewShop({ ...input, storyCompletedToday: true }).queue.map(visit => visit.id)).not.toContain('NPC-road-05-1')
  })
})
