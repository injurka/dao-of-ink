import type { ProgressionRequirement, ProgressionStepData } from '@dao-of-ink/data'
import { getRosterLessonsUpToDayFrom, progressionActionIds, progressionPlan } from '@dao-of-ink/data/curriculum'
import { hasCompletedCampaignScene } from '../../economy/services/campaign-service'
import { CHAPTER_ZERO_HINTS } from '../value-objects/chapter-zero-hints'

/**
 * Прогресс по учебным шагам.
 *
 * Сохранение хранит только факты — ID выполненных действий и ID начатых шагов. Текущий шаг выводится из плана, а купленные знаки
 * хранятся среди известных знаков в инвентаре.
 */

export const PROGRESSION_VERSION = 5

export const FIRST_AMULET_ALREADY_LEARNED = 'guide:amulet-already-learned'

export interface ProgressionState {
  /** Версия правил переноса сохранения. */
  version: number
  completedActionIds: string[]
  /** Шаги, для которых подготовлены предусмотренные планом свитки и формулы. */
  startedStepIds: string[]
}

const knownActions = new Set(progressionActionIds())
const lateLessonCharacterIds = new Set(progressionPlan.filter(step => step.chapter >= 5).flatMap(step => step.newCharacters))

export function createProgressionState(): ProgressionState {
  return { version: PROGRESSION_VERSION, completedActionIds: [], startedStepIds: [] }
}

/** Сколько раз игрок выполнил каждое действие: смены повторения требуют второго раза. */
export function completedActionCounts(state: ProgressionState): ReadonlyMap<string, number> {
  const counts = new Map<string, number>()

  for (const id of state.completedActionIds)
    counts.set(id, (counts.get(id) ?? 0) + 1)

  return counts
}

export function isRequirementSatisfied(requirement: ProgressionRequirement, counts: ReadonlyMap<string, number>): boolean {
  const done = requirement.actions.reduce((sum, id) => sum + (counts.get(id) ?? 0), 0)

  return done >= (requirement.count ?? 1)
}

export function isStepComplete(step: ProgressionStepData, state: ProgressionState): boolean {
  const counts = completedActionCounts(state)

  return step.requirements.every(requirement => isRequirementSatisfied(requirement, counts))
}

/**
 * Текущий шаг — первый незавершённый по порядку плана.
 * Незакрытый шаг удерживает расписание: следующие знаки не появляются.
 */
export function currentProgressionStep(state: ProgressionState, plan: readonly ProgressionStepData[] = progressionPlan): ProgressionStepData | undefined {
  return plan.find(entry => !entry.optional && !isStepComplete(entry, state))
}

export function progressionChapter(state: ProgressionState, plan: readonly ProgressionStepData[] = progressionPlan): number {
  return currentProgressionStep(state, plan)?.chapter
    ?? plan[plan.length - 1]?.chapter
    ?? 1
}

/** Номер смены текущего шага; после плана — номер последней смены. */
export function currentProgressionShift(state: ProgressionState, plan: readonly ProgressionStepData[] = progressionPlan): number {
  return currentProgressionStep(state, plan)?.shift ?? plan[plan.length - 1]?.shift ?? 1
}

/** Последняя глава, которую ведут шаги, а не календарь. */
export function lastPlanChapter(plan: readonly ProgressionStepData[] = progressionPlan): number {
  return plan.reduce((max, entry) => Math.max(max, entry.chapter), 0)
}

/** Разделы, открытые завершёнными, начатыми и текущим шагом. */
export function openProgressionSections(state: ProgressionState, plan: readonly ProgressionStepData[] = progressionPlan): string[] {
  const current = currentProgressionStep(state, plan)

  return [...new Set(plan
    .filter(entry => entry === current || state.startedStepIds.includes(entry.id) || isStepComplete(entry, state))
    .flatMap(entry => entry.grants?.sections ?? []))]
}

export function isFreeSynthesisAvailable(step: ProgressionStepData | undefined, sections: readonly string[]): boolean {
  return (!step || step.chapter >= 2) && sections.includes('free-synthesis')
}

export function canSynthesizeProgressionCharacter(id: string, unlockedIds: readonly string[]): boolean {
  return !lateLessonCharacterIds.has(id) || unlockedIds.includes(id)
}

/** Выполнено ли конкретное действие. */
export function isProgressionActionDone(state: ProgressionState, actionId: string): boolean {
  return state.completedActionIds.includes(actionId)
}

/** Знаки, которые игрок ещё не получил, но уже может прописывать на текущем шаге. */
export function stepOpenCharacterIds(state: ProgressionState, plan: readonly ProgressionStepData[] = progressionPlan): string[] {
  const current = currentProgressionStep(state, plan)

  if (current?.id === 'ch0-step01')
    return [isProgressionActionDone(state, 'sell:R-shui') ? 'R-ri' : 'R-shui']

  return current?.newCharacters ?? []
}

export function getCharacterLessonOfferIds(
  step: ProgressionStepData | undefined,
  state: ProgressionState,
  unlockedCharacterIds: readonly string[],
  seenHints: readonly string[],
  day: number,
): string[] {
  if (step?.grants?.scroll)
    return []

  if (step?.chapter === 0 && step.shift === 1) {
    const soldWater = isProgressionActionDone(state, 'sell:R-shui')
    const ready = seenHints.includes(soldWater ? CHAPTER_ZERO_HINTS.resources : CHAPTER_ZERO_HINTS.welcome)
    const offered = soldWater ? 'R-ri' : 'R-shui'

    return ready && !unlockedCharacterIds.includes(offered) ? [offered] : []
  }

  const optionalOffers = step
    ? progressionPlan
        .filter(entry => entry.optional
          && !isStepComplete(entry, state)
          && (entry.chapter < step.chapter || (entry.chapter === step.chapter && entry.shift <= step.shift)))
        .flatMap(entry => entry.newCharacters)
    : []
  const offeredIds = step
    ? [...step.newCharacters, ...optionalOffers]
    : getRosterLessonsUpToDayFrom(day, lastPlanChapter() + 1).flatMap(lesson => lesson.characters)

  return [...new Set(offeredIds)].filter(id => !unlockedCharacterIds.includes(id))
}

/** Доступные для действия знаки: известные плюс знаки текущего шага. */
export function availableCharacterIds(state: ProgressionState, knownCharacterIds: readonly string[], plan: readonly ProgressionStepData[] = progressionPlan): string[] {
  return [...new Set([...knownCharacterIds, ...stepOpenCharacterIds(state, plan)])]
}

export function isCharacterAvailable(
  characterId: string,
  state: ProgressionState,
  knownCharacterIds: readonly string[],
  plan: readonly ProgressionStepData[] = progressionPlan,
): boolean {
  return availableCharacterIds(state, knownCharacterIds, plan).includes(characterId)
}

/**
 * Записать выполненное действие. Повтор и неизвестный план ID не меняют состояние.
 * Неизвестное действие — ошибка клиента, поэтому о ней сообщаем явно в dev-сборке.
 */
export function recordProgressionAction(state: ProgressionState, actionId: string): ProgressionState {
  // Неизвестный ID — ошибка клиента, а не игрока: состояние не портим, повтор ничего не ломает.
  if (!knownActions.has(actionId))
    return state

  // Повторное событие того же действия засчитывается (смена повторения), но двойной
  // вызов из одного и того же шага — нет: тот же ID подряд означает повторную отправку.
  if (state.completedActionIds.at(-1) === actionId)
    return state

  return { ...state, completedActionIds: [...state.completedActionIds, actionId], version: PROGRESSION_VERSION }
}

/** Текущий шаг, для которого ещё не подготовлены свиток или формула. */
export function stepAwaitingGrant(state: ProgressionState, plan: readonly ProgressionStepData[] = progressionPlan): ProgressionStepData | undefined {
  const current = currentProgressionStep(state, plan)

  if (!current || state.startedStepIds.includes(current.id))
    return undefined

  return current
}

export function markStepStarted(state: ProgressionState, stepId: string): ProgressionState {
  if (state.startedStepIds.includes(stepId))
    return state

  return { ...state, startedStepIds: [...state.startedStepIds, stepId] }
}

/** Глава пройдена, когда закрыты все её обязательные шаги. */
export function isChapterComplete(chapter: number, state: ProgressionState, plan: readonly ProgressionStepData[] = progressionPlan): boolean {
  return plan
    .filter(entry => entry.chapter === chapter && !entry.optional)
    .every(entry => isStepComplete(entry, state))
}

/** Сюжет пройден: последняя глава плана закрыта. */
export function isCampaignComplete(state: ProgressionState, plan: readonly ProgressionStepData[] = progressionPlan): boolean {
  return isChapterComplete(lastPlanChapter(plan), state, plan)
}

/**
 * Состояние, в котором главы до `chapter` включительно пройдены: каждое
 * требование закрыто первым вариантом действия с учётом кратности, шаги
 * помечены начатыми. Так игра открывает кампанию, если игрок пропустил обучение.
 */
export function completedChapterProgression(chapter: number, plan: readonly ProgressionStepData[] = progressionPlan): ProgressionState {
  const completedActionIds = plan
    .filter(entry => entry.chapter <= chapter && !entry.optional)
    .flatMap(entry => entry.requirements.flatMap(({ actions, count }) =>
      Array.from({ length: count ?? 1 }, () => actions[0]!)))
  const startedStepIds = plan.filter(entry => entry.chapter <= chapter).map(entry => entry.id)

  return { ...createProgressionState(), completedActionIds, startedStepIds }
}

/** Известные знаки и проведённые сделки из бывшего календаря глав 5–9. */
export function restoreLateCampaignActions(unlockedCharacterIds: readonly string[], completedOrderIds: readonly string[]): string[] {
  const known = new Set(unlockedCharacterIds)

  return progressionPlan
    .filter(step => step.chapter >= 5 && step.chapter <= 9)
    .flatMap(step => step.requirements.flatMap(requirement => requirement.actions))
    .filter((id) => {
      if (id.startsWith('trace:'))
        return known.has(id.slice('trace:'.length))

      return id.startsWith('visit:') && hasCompletedCampaignScene(completedOrderIds, id.slice('visit:'.length))
    })
}

export function getProgressionVisitorId(step: ProgressionStepData | undefined): string | undefined {
  return step?.requirements.flatMap(requirement => requirement.actions)
    .find(action => action.startsWith('visit:'))
    ?.slice('visit:'.length)
}

/** Старая Луна уже была получена до введения заказа на 日 и учебного обмена. */
export function restoreMoonTutorialActions(unlockedCharacterIds: readonly string[]): string[] {
  return unlockedCharacterIds.includes('R-yue')
    ? ['visit:NPC-farmer-day2-sun', 'lesson:R-yue']
    : []
}

/** Засчитать прежние амулеты как учебные действия, сохранив сами амулеты в исходном виде. */
export function restoreEarlyAmuletActions(completedActionIds: readonly string[]): string[] {
  const completed = new Set(completedActionIds)
  const restored: string[] = []

  if (['amulet:你喝水', 'amulet:你喝水吗', 'amulet:你喝茶吗'].some(id => completed.has(id)))
    restored.push(FIRST_AMULET_ALREADY_LEARNED)

  if (completed.has('amulet:你喝水吗'))
    restored.push('amulet:你买水吗')

  return restored.filter(id => !completed.has(id))
}

export interface LegacySaveFacts {
  unlockedCharacterIds: readonly string[]
  srsProgress: Readonly<Record<string, { repetitions: number, lastReviewedDay: number | null }>>
  completedScrollIds: readonly string[]
  completedOrderIds: readonly string[]
  craftedAmuletTexts: readonly string[]
  /** Сюжетная сцена первой сделки: подтверждает продажу первого знака. */
  firstTradeSceneId?: string
  day?: number
}

const COMPLETION_PREFIX = 'story:'

const TRACE_KINDS = new Set(['trace'])
const RECALL_KINDS = new Set(['recall'])
const SELL_KINDS = new Set(['sell'])
const SCROLL_KINDS = new Set(['scroll'])
const AMULET_KINDS = new Set(['amulet'])

/** Порог «воспроизведено по памяти»: две удачные попытки без подсказки. */
const INDEPENDENT_RECALL_REPETITIONS = 2

function actionKind(actionId: string): string {
  return actionId.slice(0, actionId.indexOf(':'))
}

function actionSubject(actionId: string): string {
  return actionId.slice(actionId.indexOf(':') + 1)
}

/**
 * Перенос старого календарного сохранения на шаги.
 *
 * Известный знак остаётся известным, пропись по
 * образцу закрывается уже известным знаком, повторение по памяти засчитывается только
 * по подтверждающей карточке SRS (иначе игроку предложат короткую проверку), сданные
 * свитки и амулеты переносятся по своим журналам. Новые карточки при переносе не выдаются:
 * знаки шагов, которые уже открыты, помечаются выданными.
 */
export function migrateProgressionFromLegacy(facts: LegacySaveFacts): ProgressionState {
  const known = new Set(facts.unlockedCharacterIds)
  const scrolls = new Set(facts.completedScrollIds)
  const amulets = new Set(facts.craftedAmuletTexts)
  const firstTradeDone = Boolean(facts.firstTradeSceneId)
    && facts.completedOrderIds.some(id => id.startsWith(`${COMPLETION_PREFIX}${facts.firstTradeSceneId}:`))

  const moonTutorialActions = new Set(restoreMoonTutorialActions(facts.unlockedCharacterIds))
  const earlyAmuletActions = new Set(restoreEarlyAmuletActions(facts.craftedAmuletTexts.map(text => `amulet:${text}`)))
  const completedActionIds = progressionActionIds().flatMap((id) => {
    if (moonTutorialActions.has(id) || earlyAmuletActions.has(id))
      return [id]

    const subject = actionSubject(id)
    const kind = actionKind(id)
    const card = facts.srsProgress[subject]
    const independentRecalls = card && card.lastReviewedDay !== null
      ? Math.max(0, Math.floor(card.repetitions))
      : 0

    if (id === 'lesson:R-ri')
      return known.has('R-ri') ? [id] : []

    if (id === 'guide:book-water')
      return firstTradeDone && known.has('R-ri') && (facts.day ?? 1) > 1 ? [id] : []

    if (TRACE_KINDS.has(kind))
      return known.has(subject) ? [id] : []

    if (RECALL_KINDS.has(kind)) {
      // Воспроизведение по памяти и «Прозрение» пишут в карточку repetitions ≥ 1;
      // самостоятельным считается только повтор без подсказки, поэтому первая запись шага
      // требует порога, а смены повторения добирают счётчик.
      if (independentRecalls < INDEPENDENT_RECALL_REPETITIONS)
        return []

      const recalls: string[] = []

      for (let index = 0; index < independentRecalls; index++)
        recalls.push(id)

      return recalls
    }

    if (kind === 'visit')
      return hasCompletedCampaignScene(facts.completedOrderIds, subject) ? [id] : []

    if (SELL_KINDS.has(kind))
      return firstTradeDone && known.has(subject) ? [id] : []

    if (SCROLL_KINDS.has(kind))
      return scrolls.has(subject) ? [id] : []

    if (AMULET_KINDS.has(kind))
      return amulets.has(subject) ? [id] : []

    return []
  })

  const startedStepIds = progressionPlan
    .filter(entry => !entry.grants?.scroll && !entry.grants?.formula
      && entry.newCharacters.length > 0 && entry.newCharacters.every(id => known.has(id)))
    .map(entry => entry.id)

  return { version: PROGRESSION_VERSION, completedActionIds, startedStepIds }
}
