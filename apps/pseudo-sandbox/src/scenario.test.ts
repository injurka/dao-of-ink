import type { ProgressionStepData } from '@dao-of-ink/data'
import { getChapterSteps, progressionPlan } from '@dao-of-ink/data'
import {
  currentProgressionStep,
  getChapterZeroStage,
  isStepComplete,
} from '@dao-of-ink/domain'
import { describe, expect, it } from 'bun:test'
import { getTutorialVisitors, makeStepScenario, previewCombinations, previewShop } from './scenario'
import { buildTutorialRoute, TUTORIAL_STAGES, tutorialRoute } from './tutorial-scenario'

function frameStage(stage: string) {
  const frame = tutorialRoute.find(entry => entry.stage === stage)

  if (!frame)
    throw new Error(`Нет этапа ${stage}`)

  return frame
}

function preview(step: ProgressionStepData) {
  const sample = makeStepScenario(step)

  return previewShop({
    step,
    progression: sample.progression,
    day: sample.day,
    reputation: 10,
    characterIds: sample.characterIds,
    formulaIds: sample.formulaIds,
    completedScrollIds: sample.completedScrollIds,
    storyCount: sample.storyCount,
    storyCompletedToday: false,
  })
}

describe('маршрут главы 0', () => {
  it('выводит каждый этап из состояния домена, а не из списка', () => {
    expect(new Set(tutorialRoute.map(frame => frame.stage))).toEqual(new Set(TUTORIAL_STAGES))

    for (const frame of tutorialRoute) {
      expect(frame.step.chapter).toBe(0)
      expect(getChapterZeroStage(frame)).toBe(frame.stage)
    }

    expect(tutorialRoute[0]?.stage).toBe('welcome')
    expect(tutorialRoute.at(-1)?.stage).toBe('svo-assembly')
  })

  it('закрывает все требования главы 0 и упирается в главу 1', () => {
    const final = tutorialRoute.at(-1)!
    const sample = makeStepScenario(getChapterSteps(1)[0]!)

    expect(isStepComplete(final.step, final.progression)).toBeFalse()
    expect(currentProgressionStep(final.after.progression)?.id).toBe('ch1-step01')
    expect(sample.progression).toEqual(final.after.progression)
    expect(sample.completedScrollIds).toEqual(final.after.completedScrollIds)
  })

  it('показывает отдельные действия и их последствия на полке', () => {
    const addresses = tutorialRoute.map(frame => `${frame.step.id}/${frame.id}`)
    const sun = tutorialRoute.find(frame => frame.id === 'sun-order')!
    const moon = tutorialRoute.find(frame => frame.id === 'moon-barter')!
    const ming = frameStage('ming-scroll')
    const amulet = frameStage('svo-assembly')

    expect(new Set(addresses).size).toBe(tutorialRoute.length)
    expect(tutorialRoute[tutorialRoute.indexOf(sun) - 1]?.id).toBe('sun-order-write-R-ri')
    expect(sun.tablets['R-ri']).toBe(3)
    expect(sun.after.tablets['R-ri']).toBe(2)
    expect(moon.tablets['R-shui']).toBe(1)
    expect(moon.after.tablets).toMatchObject({ 'R-shui': 0, 'R-ri': 1 })
    expect(ming.after.tablets).toMatchObject({ 'R-ri': 0, 'R-yue': 0, 'C-ming': 1 })
    expect(amulet.after.tablets).toMatchObject({ 'R-ni': 0, 'R-mai': 0, 'R-shui': 0 })
    expect(amulet.after.craftedAmulets).toEqual(['你买水'])
  })

  it('ведёт каллиграфа и гостей по этапам обучения', () => {
    expect(getTutorialVisitors(frameStage('water-sale'))[0]?.id).toBe('NPC-farmer-day1')
    expect(getTutorialVisitors(frameStage('sun-order'))[0]?.id).toBe('NPC-farmer-day2-sun')
    expect(getTutorialVisitors(frameStage('svo-purchase'))[0]?.kind).toBe('merchant')
  })

  it('показывает сочетание 日 и 月 после получения Свитка Света', () => {
    const combinations = (stage: string) => {
      const frame = frameStage(stage)

      return previewCombinations(
        frame.step,
        frame.progression,
        frame.unlockedCharacters,
        [],
        frame,
      ).map(({ character }) => character.char)
    }

    expect(combinations('ming-purchase')).not.toContain('明')
    expect(combinations('ming-scroll')).toContain('明')
  })

  it('подхватывает правку плана без отдельного списка этапов', () => {
    const steps = getChapterSteps(0).map(step => step.id === 'ch0-step01'
      ? { ...step, title: 'Новое имя шага' }
      : step)
    const route = buildTutorialRoute(steps)

    expect(route.map(frame => frame.stage)).toEqual(tutorialRoute.map(frame => frame.stage))
    expect(route.find(frame => frame.stage === 'water-sale')?.step.title).toBe('Новое имя шага')
  })
})

describe('просмотр кампании', () => {
  it('не выдаёт формулу вопроса до первой прописи 吗', () => {
    const step = getChapterSteps(1).find(entry => entry.grants?.formula === 'F-question')!
    const next = getChapterSteps(1).at(-1)!

    expect(makeStepScenario(step).formulaIds).not.toContain('F-question')
    expect(makeStepScenario(next).formulaIds).toContain('F-question')
  })

  it('строит очередь и сочетания для каждого шага плана', () => {
    for (const step of progressionPlan) {
      const sample = makeStepScenario(step)
      const current = currentProgressionStep(sample.progression)
      const expected = progressionPlan.indexOf(step)

      expect(current ? progressionPlan.indexOf(current) : progressionPlan.length).toBeGreaterThanOrEqual(expected)

      const shop = preview(step)

      expect(shop.queue.length).toBeGreaterThan(0)
      expect(Array.isArray(previewCombinations(
        step,
        sample.progression,
        sample.characterIds,
        sample.completedScrollIds,
        undefined,
      ))).toBeTrue()
    }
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
    const dayTwo = previewShop({ ...input, day: 2 }).queue
    const dayThree = previewShop({ ...input, day: 3 }).queue

    expect(dayTwo.filter(visit => visit.kind === 'customer')).toHaveLength(5)
    expect(dayTwo.some(visit => visit.customer?.campaign)).toBeFalse()
    expect(dayThree.filter(visit => visit.name === 'Крестьянин Ли').map(visit => visit.id)).toEqual(['NPC-road-01-1'])
    expect(dayThree[0]?.customer?.kind).toBe('regular')
    expect(previewShop({ ...input, day: 2, characterIds: ['R-shui'] }).eligible.map(({ customer }) => customer.id)).toContain('NPC-farmer-01')
  })

  it('ставит обязательную встречу поздней главы в очередь по учебному шагу', () => {
    const step = getChapterSteps(5).find(item => item.requirements.some(req => req.actions.includes('visit:NPC-road-05-1')))!
    const initial = makeStepScenario(step)
    const input = { ...initial, step, reputation: 0, storyCompletedToday: false }

    expect(previewShop(input).queue[0]?.id).toBe('NPC-road-05-1')
    expect(previewShop({ ...input, storyCompletedToday: true }).queue.map(visit => visit.id)).not.toContain('NPC-road-05-1')
  })
})
