import type {
  AlchemyFusionPayload,
  CalligraphyCompletePayload,
  CalligraphyStrokePayload,
  DragBurstPayload,
  DragTrailPayload,
  InkMistPayload,
  QiRipplePayload,
  ScrollMasteryPayload,
  ShopPurchasePayload,
  ShopSalePayload,
  VfxController,
  VfxPoint,
} from './vfx-types'

let activeController: VfxController | null = null

export function registerVfxController(controller: VfxController | null) {
  activeController = controller
}

/**
 * Computes viewport center coordinates for an HTMLElement or CSS selector.
 * Returns null if the element is missing or hidden off-screen.
 */
export function getElementCenter(target: HTMLElement | string | null | undefined): VfxPoint | null {
  if (!target)
    return null

  const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target

  if (!el)
    return null

  const rect = el.getBoundingClientRect()

  if (rect.width === 0 && rect.height === 0)
    return null

  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  }
}

const vfxFacade: VfxController = {
  calligraphyStroke(payload: CalligraphyStrokePayload) {
    activeController?.calligraphyStroke(payload)
  },
  calligraphyComplete(payload: CalligraphyCompletePayload) {
    activeController?.calligraphyComplete(payload)
  },
  inkMist(payload: InkMistPayload) {
    activeController?.inkMist(payload)
  },
  alchemyPlace(payload: QiRipplePayload) {
    activeController?.alchemyPlace(payload)
  },
  alchemyFusion(payload: AlchemyFusionPayload) {
    activeController?.alchemyFusion(payload)
  },
  alchemyReject(payload: VfxPoint) {
    activeController?.alchemyReject(payload)
  },
  shopSale(payload: ShopSalePayload) {
    activeController?.shopSale(payload)
  },
  shopPurchase(payload: ShopPurchasePayload) {
    activeController?.shopPurchase(payload)
  },
  scrollMastery(payload: ScrollMasteryPayload) {
    activeController?.scrollMastery(payload)
  },
  dragTrail(payload: DragTrailPayload) {
    activeController?.dragTrail(payload)
  },
  dragBurst(payload: DragBurstPayload) {
    activeController?.dragBurst(payload)
  },
}

/**
 * Reusable PixiJS v8 VFX kit composable.
 * Any screen or widget can trigger pooled GPU effects rendered on the single global KitVfxStage.
 */
export function useVfx(): VfxController {
  return vfxFacade
}
