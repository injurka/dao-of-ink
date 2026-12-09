import type { CustomerData } from '@dao-of-ink/data'
import { customers } from '@dao-of-ink/data'

interface ShopCampaignProgress {
  completedCount: number
  totalCount: number
  nextCustomer: CustomerData | null
  nextDay: number | null
}

export interface CampaignChronicleScene {
  customer: CustomerData
  scene: number
  sceneTitle: string
  status: 'completed' | 'current'
  completedDay: number | null
}

export interface CampaignChronicleChapter {
  chapter: number
  chapterTitle: string
  totalScenes: number
  completedCount: number
  scenes: CampaignChronicleScene[]
}

export interface CampaignChronicle {
  completedCount: number
  totalCount: number
  hasActiveVisitor: boolean
  chapters: CampaignChronicleChapter[]
}

const COMPLETION_PREFIX = 'story:'

/** Метка в журнале выданных заказов. День нужен для следующей встречи после перезагрузки. */
export function campaignCompletionId(customerId: string, day: number): string {
  return `${COMPLETION_PREFIX}${customerId}:${day}`
}

function completedScenes(completedOrderIds: readonly string[]): Map<string, number> {
  const completed = new Map<string, number>()

  for (const id of completedOrderIds) {
    if (!id.startsWith(COMPLETION_PREFIX))
      continue

    const [, customerId, rawDay] = id.split(':')
    const day = Number(rawDay)

    if (customerId && Number.isSafeInteger(day) && day >= 1)
      completed.set(customerId, Math.min(day, completed.get(customerId) ?? day))
  }

  return completed
}

export function getShopCampaignProgress(completedOrderIds: readonly string[], catalog: readonly CustomerData[] = customers): ShopCampaignProgress {
  const completed = completedScenes(completedOrderIds)
  const scenes = catalog
    .flatMap(customer => customer.campaign ? [{ customer, story: customer.campaign }] : [])
    .sort((a, b) => a.story.chapter - b.story.chapter || a.story.scene - b.story.scene)
  const finished = scenes.findIndex(({ customer }) => !completed.has(customer.id))

  if (finished < 0)
    return { completedCount: scenes.length, totalCount: scenes.length, nextCustomer: null, nextDay: null }

  const next = scenes[finished]
  const previous = scenes[finished - 1]
  const previousDay = previous ? completed.get(previous.customer.id) ?? 0 : 0

  return {
    completedCount: finished,
    totalCount: scenes.length,
    nextCustomer: next.customer,
    nextDay: Math.max(next.story.minDay, previousDay + 1),
  }
}

export function hasCompletedCampaignScene(completedOrderIds: readonly string[], sceneId: string): boolean {
  return completedOrderIds.some(id => id.startsWith(`${COMPLETION_PREFIX}${sceneId}:`))
}

/**
 * Собирает летопись уже открытых глав и встреч: завершённых гостей (с днём визита)
 * и текущего сюжетного посетителя, если он прямо сейчас ждёт у прилавка.
 */
export function getCampaignChronicle(completedOrderIds: readonly string[], activeVisitor: CustomerData | null = null, catalog: readonly CustomerData[] = customers): CampaignChronicle {
  const completed = completedScenes(completedOrderIds)
  const allScenes = catalog
    .flatMap(customer => customer.campaign ? [{ customer, story: customer.campaign }] : [])
    .sort((a, b) => a.story.chapter - b.story.chapter || a.story.scene - b.story.scene)
  const activeId = activeVisitor?.campaign && !completed.has(activeVisitor.id)
    ? activeVisitor.id
    : null
  const chapterGroups = new Map<number, {
    chapterTitle: string
    totalScenes: number
    completedCount: number
    scenes: CampaignChronicleScene[]
  }>()

  for (const { customer, story } of allScenes) {
    let group = chapterGroups.get(story.chapter)

    if (!group) {
      group = {
        chapterTitle: story.chapterTitle,
        totalScenes: 0,
        completedCount: 0,
        scenes: [],
      }
      chapterGroups.set(story.chapter, group)
    }

    group.totalScenes += 1

    const completedDay = completed.get(customer.id)

    if (completedDay !== undefined) {
      group.completedCount += 1
      group.scenes.push({
        customer,
        scene: story.scene,
        sceneTitle: story.sceneTitle,
        status: 'completed',
        completedDay,
      })
    }
    else if (customer.id === activeId) {
      group.scenes.push({
        customer,
        scene: story.scene,
        sceneTitle: story.sceneTitle,
        status: 'current',
        completedDay: null,
      })
    }
  }

  const chapters: CampaignChronicleChapter[] = []
  let completedCount = 0

  for (const [chapter, group] of chapterGroups) {
    completedCount += group.completedCount

    if (group.scenes.length > 0) {
      chapters.push({
        chapter,
        chapterTitle: group.chapterTitle,
        totalScenes: group.totalScenes,
        completedCount: group.completedCount,
        scenes: group.scenes,
      })
    }
  }

  return {
    completedCount,
    totalCount: allScenes.length,
    hasActiveVisitor: activeId !== null,
    chapters,
  }
}
