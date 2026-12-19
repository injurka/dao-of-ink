import type { CalligraphyExamVisitor, UrgentCourierOrder } from '@dao-of-ink/domain'
import type { Ref } from 'vue'
import type { useShopShift } from './shop-shift'
import type { ShopVisitResult } from './shop.store'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useWritingStore } from '~/04.features/writing/model/writing.store'

interface EncounterContext {
  currentUrgentOrder: Readonly<Ref<UrgentCourierOrder | null>>
  currentExamVisitor: Readonly<Ref<CalligraphyExamVisitor | null>>
  isBusy: Ref<boolean>
  resetVisitorEncounterState: () => void
  showVisitResult: (result: ShopVisitResult) => Promise<void>
}

export function useShopEncounters(shift: ReturnType<typeof useShopShift>, context: EncounterContext) {
  const uiStore = useUiStore()
  const writing = useWritingStore()
  const { visitorIndex, dayStats, pushLog } = shift
  const {
    currentUrgentOrder,
    currentExamVisitor,
    isBusy,
    resetVisitorEncounterState,
    showVisitResult,
  } = context

  function acceptUrgentOrder(): boolean {
    const order = currentUrgentOrder.value

    if (!order || isBusy.value || writing.hasActiveChallenge)
      return false

    const targetVisitorIdx = visitorIndex.value
    writing.startUrgentOrder(order, async (result) => {
      if (visitorIndex.value === targetVisitorIdx && currentUrgentOrder.value?.id === order.id) {
        resetVisitorEncounterState()
        visitorIndex.value += 1
        dayStats.value.reputationEarned += result.reputationReward

        if (result.passed) {
          dayStats.value.servedCount += 1
          dayStats.value.perfectCount += 1
          dayStats.value.copperEarned += result.copperReward
          pushLog({
            label: `${order.courierName} (Срочно)`,
            char: order.targetChar,
            copperDelta: result.copperReward,
            reputationDelta: result.reputationReward,
            kind: 'sale',
          })
        }
        else {
          dayStats.value.dismissedCount += 1
        }

        await showVisitResult({
          kind: result.passed ? 'sale' : 'rejected',
          followUp: 'queue',
          verdict: result.passed ? 'perfect' : 'rejected',
          customerName: order.courierName,
          offering: { kind: 'tablet', text: order.targetChar, outcome: result.passed ? 'sold' : 'lost' },
          bonusLabel: result.passed ? 'Срочный заказ ×2!' : 'Клякса в спешке',
          copperDelta: result.copperReward,
          reputationDelta: result.reputationReward,
          dialogue: result.dialogue,
        })
      }
    })
    uiStore.setScreen('writing', { force: true })

    return true
  }

  function acceptCalligraphyExam(): boolean {
    const exam = currentExamVisitor.value

    if (!exam || isBusy.value || writing.hasActiveChallenge)
      return false

    const targetVisitorIdx = visitorIndex.value
    writing.startCalligraphyExam(exam, async (result) => {
      if (visitorIndex.value === targetVisitorIdx && currentExamVisitor.value?.id === exam.id) {
        resetVisitorEncounterState()
        visitorIndex.value += 1
        dayStats.value.reputationEarned += result.reputationReward

        if (result.passed) {
          dayStats.value.servedCount += 1
          dayStats.value.perfectCount += 1
          dayStats.value.copperEarned += result.copperReward
          pushLog({
            label: `${exam.examinerName} (Экзамен)`,
            char: '印',
            copperDelta: result.copperReward,
            reputationDelta: result.reputationReward,
            kind: 'sale',
          })
        }

        await showVisitResult({
          kind: result.passed ? 'sale' : 'dismissed',
          followUp: 'queue',
          verdict: result.passed ? 'perfect' : undefined,
          customerName: exam.examinerName,
          bonusLabel: result.passed
            ? `Красная Печать Мастера (+${result.sealBonusPercent}% на весь день)`
            : undefined,
          copperDelta: result.copperReward,
          reputationDelta: result.reputationReward,
          dialogue: result.dialogue,
        })
      }
    })
    uiStore.setScreen('writing', { force: true })

    return true
  }

  return { acceptUrgentOrder, acceptCalligraphyExam }
}
