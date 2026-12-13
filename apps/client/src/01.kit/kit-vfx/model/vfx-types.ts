export interface VfxPoint {
  x: number
  y: number
}

export interface CalligraphyStrokePayload extends VfxPoint {
  vx?: number
  vy?: number
  isEnd?: boolean
}

export interface CalligraphyCompletePayload extends VfxPoint {
  char: string
  label?: string
  scorePercent?: number
  target?: VfxPoint | null
}

export interface HeartPulsePayload extends VfxPoint {
  outcome: 'lost' | 'restored'
  delay?: number
}

export interface InkMistPayload extends VfxPoint {
  radius?: number
  tone?: 'ink' | 'crimson'
}

export interface QiRipplePayload extends VfxPoint {
  tone?: 'gold' | 'crimson' | 'jade'
  scale?: number
}

export interface ShopSalePayload extends VfxPoint {
  copper: number
  reputation: number
  verdict: 'perfect' | 'accepted' | 'creative'
  target?: VfxPoint | null
}

export interface ShopPurchasePayload extends VfxPoint {
  label?: string
}

export interface ScrollMasteryPayload extends VfxPoint {
  char: string
  label?: string
}

export type DragVfxTone = 'gold' | 'jade' | 'paper'

export interface DragTrailPayload extends VfxPoint {
  tone?: DragVfxTone
  boosted?: boolean
}

export interface DragBurstPayload extends VfxPoint {
  char?: string
  tone?: DragVfxTone
  outcome: 'place' | 'miss'
}

export interface VfxController {
  calligraphyStroke: (payload: CalligraphyStrokePayload) => void
  calligraphyComplete: (payload: CalligraphyCompletePayload) => void
  heartPulse: (payload: HeartPulsePayload) => void
  inkMist: (payload: InkMistPayload) => void
  qiRipple: (payload: QiRipplePayload) => void
  shopSale: (payload: ShopSalePayload) => void
  shopPurchase: (payload: ShopPurchasePayload) => void
  scrollMastery: (payload: ScrollMasteryPayload) => void
  dragTrail: (payload: DragTrailPayload) => void
  dragBurst: (payload: DragBurstPayload) => void
}
