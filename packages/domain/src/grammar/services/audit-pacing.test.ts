import type { ChapterRosterData, CharacterData, CustomerData, ProgressionStepData } from '@dao-of-ink/data'
import { describe, expect, it } from 'bun:test'
import { auditPacing, pacingExitCode } from '../../../../data/scripts/audit-pacing'

function character(id: string, char: string, hskLevel: number | null): CharacterData {
  return {
    id,
    char,
    variants: [],
    pinyin: 'jia3',
    translation: 'фикстура',
    tier: 0,
    components: [],
    isStandaloneWord: true,
    themeGroupId: 'TG-abstract',
    etymology: 'проверочная фикстура',
    partOfSpeech: ['noun'],
    hskLevel,
    strokeCount: 1,
  }
}

function customer(id: string, target: string, campaign?: { chapter: number, scene: number, minDay: number }): CustomerData {
  return {
    id,
    name: 'Гость',
    role: 'Проверка',
    kind: campaign ? 'story' : 'regular',
    requestKind: 'character',
    icon: 'i-mdi-account',
    minReputation: 0,
    dialogue: '',
    successDialogue: '',
    bonusDialogue: '',
    rejectDialogue: '',
    requiredMeaningTags: [],
    acceptedItemIds: [],
    preferredItemIds: [],
    reward: { copper: 1, reputation: 0 },
    studyLine: { target, chinese: target, pinyin: 'jia3', translation: 'фикстура' },
    ...(campaign
      ? {
          campaign: {
            chapter: campaign.chapter,
            chapterTitle: 'Фикстура',
            scene: campaign.scene,
            sceneTitle: 'Сцена',
            minDay: campaign.minDay,
            portrait: 'farmer' as const,
          },
        }
      : {}),
  }
}

function roster(chapter: number, lessonDay: number, characterId: string): ChapterRosterData {
  return {
    chapter,
    title: 'Глава',
    fromDay: 1,
    toDay: 10,
    maxNewPerDay: 10,
    visitorsPerDay: 1,
    maxHskLevel: 9,
    merchantDays: null,
    lessons: [{ day: lessonDay, characters: [characterId] }],
  }
}

function planStep(
  chapter: number,
  shift: number,
  newCharacters: string[],
  actions: string[],
): ProgressionStepData {
  return {
    id: `ch${chapter}-step${String(shift).padStart(2, '0')}`,
    chapter,
    shift,
    title: 'Шаг',
    newCharacters,
    requirements: [{ actions }],
  }
}

interface AuditFixtureOptions {
  characters?: CharacterData[]
  rosters?: ChapterRosterData[]
  plan?: ProgressionStepData[]
}

function audit(fixtureCustomers: CustomerData[], options: AuditFixtureOptions = {}) {
  return auditPacing({
    characters: options.characters ?? [],
    chapterRosters: options.rosters ?? [],
    mysteryScrolls: [],
    merchantOffers: [],
    customers: fixtureCustomers,
    initialInventory: { quantities: {} },
    progressionPlan: options.plan ?? [],
  })
}

describe('Pacing audit fixtures (A02)', () => {
  it('passes clean baseline data without treating optional-study as an error', () => {
    const report = auditPacing()

    expect(report.errors).toEqual([])
    expect(report.storyGaps).toEqual([])
    expect(report.unbackedPractice).toEqual([])
    expect(report.optionalStudy).toHaveLength(240)
    expect(report.chapterScenes).toHaveLength(32)
    expect(report.planScenes).toBe(32)
    expect(report.planGaps).toEqual([])
  })

  it('reports a story gap when the glyph has no source', () => {
    const characters = [character('C-a', '甲', 1)]
    const fixtureCustomers = [customer('NPC-fixture-story', '甲', { chapter: 1, scene: 1, minDay: 1 })]
    const options: AuditFixtureOptions = {
      characters,
      plan: [planStep(
        1,
        1,
        ['C-a'],
        ['trace:C-a'],
      )],
    }
    const report = audit(fixtureCustomers, options)

    expect(report.storyGaps).toHaveLength(1)
    expect(report.storyGaps[0]?.glyph).toBe('甲')
    expect(report.brokenChapters).toEqual([1])
    expect(report.errors).toEqual(expect.arrayContaining([expect.objectContaining({ kind: 'story' })]))
  })

  it('reports a story gap when the source opens after the scene day', () => {
    const characters = [character('C-b', '乙', 1)]
    const fixtureCustomers = [customer('NPC-fixture-late', '乙', { chapter: 1, scene: 1, minDay: 1 })]
    const options: AuditFixtureOptions = {
      characters,
      rosters: [roster(1, 5, 'C-b')],
      plan: [planStep(
        1,
        1,
        ['C-b'],
        ['trace:C-b'],
      )],
    }
    const report = audit(fixtureCustomers, options)

    expect(report.storyGaps).toHaveLength(1)
    expect(report.unreachable[0]?.earliest).toBe(5)
    expect(report.errors.some(error => error.kind === 'story')).toBe(true)
  })

  it('reports a story gap for any later scene earlier than the source', () => {
    const characters = [character('C-c', '己', 1)]
    const fixtureCustomers = [
      customer('NPC-fixture-order-a', '己', { chapter: 1, scene: 2, minDay: 10 }),
      customer('NPC-fixture-order-b', '己', { chapter: 1, scene: 1, minDay: 1 }),
    ]
    const options: AuditFixtureOptions = {
      characters,
      rosters: [roster(1, 5, 'C-c')],
      plan: [planStep(
        1,
        1,
        ['C-c'],
        ['trace:C-c'],
      )],
    }
    const report = audit(fixtureCustomers, options)

    expect(report.storyGaps).toHaveLength(1)
    expect(report.brokenChapters).toEqual([1])
    expect(report.errors.some(error => error.kind === 'story')).toBe(true)
  })

  it('reports practice without a source but keeps optional-study out of errors', () => {
    const characters = [character('C-x', '丙', null), character('C-y', '丁', 2)]
    const unbacked = audit([customer('NPC-fixture-practice', '丙')], { characters })

    expect(unbacked.unbackedPractice).toHaveLength(1)
    expect(unbacked.unbackedPractice[0]?.glyph).toBe('丙')
    expect(unbacked.errors).toEqual([expect.objectContaining({ kind: 'practice' })])

    const optional = audit([customer('NPC-fixture-optional', '丁')], { characters })

    expect(optional.optionalStudy).toHaveLength(1)
    expect(optional.optionalStudy[0]?.classification).toBe('optional-study')
    expect(optional.unbackedPractice).toEqual([])
    expect(optional.errors).toEqual([])
  })

  it('reports a plan gap when a late chapter scene has no visit step', () => {
    const characters = [character('C-p', '戊', 1)]
    const fixtureCustomers = [customer('NPC-fixture-plan', '戊', { chapter: 5, scene: 1, minDay: 5 })]
    const options: AuditFixtureOptions = {
      characters,
      rosters: [roster(5, 1, 'C-p')],
      plan: [planStep(
        5,
        1,
        ['C-p'],
        ['trace:C-p'],
      )],
    }
    const report = audit(fixtureCustomers, options)

    expect(report.storyGaps).toEqual([])
    expect(report.planGaps).toHaveLength(1)
    expect(report.planGaps[0]).toContain('нет шага встречи')
    expect(report.errors.some(error => error.kind === 'plan')).toBe(true)
    expect(pacingExitCode(report, false)).toBe(0)
    expect(pacingExitCode(report, true)).toBe(1)
  })

  it('keeps exit code zero for optional-study even with fail-on-errors', () => {
    const characters = [character('C-y', '丁', 2)]
    const fixtureCustomers = [customer('NPC-fixture-optional-code', '丁')]
    const report = audit(fixtureCustomers, { characters })

    expect(report.errors).toEqual([])
    expect(pacingExitCode(report, true)).toBe(0)
  })
})
