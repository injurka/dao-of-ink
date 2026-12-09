import type { CustomerData } from '@dao-of-ink/data'
import { customers } from '@dao-of-ink/data'

interface ShopCampaignProgress {
  completedCount: number
  totalCount: number
  nextCustomer: CustomerData | null
  nextDay: number | null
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
