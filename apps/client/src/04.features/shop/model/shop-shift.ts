import type { LiveShopVisitor } from '@dao-of-ink/domain'
import type { ShopDayStats, ShopDealLogEntry, ShopShift } from '@dao-of-ink/infrastructure'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'

function formatTime(date: Date): string {
  return date.toTimeString().slice(0, 8)
}

function createEmptyDayStats(): ShopDayStats {
  return {
    servedCount: 0,
    perfectCount: 0,
    dismissedCount: 0,
    copperEarned: 0,
    copperSpent: 0,
    reputationEarned: 0,
    dealsLog: [],
  }
}

export function useShopShift() {
  const inventory = useInventoryStore()
  const onboarding = useOnboardingStore()
  const visitors = shallowRef<LiveShopVisitor[]>([])
  const visitorIndex = ref(0)
  const boughtToday = ref<Record<string, number>>({})
  const dayStats = ref<ShopDayStats>(createEmptyDayStats())
  const initializedForDay = ref<number | null>(null)
  const isShiftClosed = ref(false)
  const shiftCompletedAtMs = ref<number | null>(null)

  let logSeq = 0
  function pushLog(entry: Omit<ShopDealLogEntry, 'id' | 'timestamp'>) {
    logSeq += 1
    dayStats.value.dealsLog = [
      { id: logSeq, timestamp: formatTime(new Date()), ...entry },
      ...dayStats.value.dealsLog,
    ].slice(0, 16)
  }

  // The inventory mutations and the queue advance belong to one durable snapshot.
  function commitShift() {
    if (initializedForDay.value === inventory.day && !onboarding.isChapterZero) {
      const finished = isShiftClosed.value || visitorIndex.value >= visitors.value.length
      shiftCompletedAtMs.value = finished && inventory.day >= 2 ? shiftCompletedAtMs.value ?? Date.now() : null
      const shift: ShopShift = {
        day: inventory.day,
        closed: isShiftClosed.value,
        completedAtMs: shiftCompletedAtMs.value,
        visitors: visitors.value,
        visitorIndex: visitorIndex.value,
        boughtToday: toRaw(boughtToday.value),
        dayStats: { ...dayStats.value, dealsLog: dayStats.value.dealsLog.map(entry => ({ ...entry })) },
      }
      inventory.shopShift = structuredClone(shift)
    }

    return inventory.save()
  }

  function restoreShift(queue: LiveShopVisitor[], savedShift: ShopShift | null) {
    visitors.value = queue
    isShiftClosed.value = savedShift?.closed === true
    shiftCompletedAtMs.value = savedShift?.completedAtMs ?? null
    visitorIndex.value = savedShift?.visitorIndex ?? 0
    boughtToday.value = { ...savedShift?.boughtToday }
    dayStats.value = savedShift ? structuredClone(savedShift.dayStats) : createEmptyDayStats()
    logSeq = dayStats.value.dealsLog[0]?.id ?? 0
    initializedForDay.value = inventory.day
  }

  return {
    visitors,
    visitorIndex,
    boughtToday,
    dayStats,
    initializedForDay,
    isShiftClosed,
    shiftCompletedAtMs,
    pushLog,
    commitShift,
    restoreShift,
  }
}
