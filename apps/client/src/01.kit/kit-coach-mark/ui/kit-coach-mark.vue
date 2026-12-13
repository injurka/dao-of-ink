<script setup lang="ts">
export type CoachPlacement = 'top' | 'bottom' | 'left' | 'right' | 'auto'
interface Props {
  selectors: readonly string[]
  title: string
  text: string
  placement?: CoachPlacement
  actionLabel?: string
  dismissLabel?: string
  spotlight?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  placement: 'auto',
})
const emit = defineEmits<{
  action: []
  dismiss: []
}>()

const bubbleRef = useTemplateRef<HTMLElement>('bubbleRef')

const targetRect = ref<DOMRect | null>(null)
const bubbleStyle = ref<Record<string, string>>({})
const resolvedSide = ref<'top' | 'bottom' | 'left' | 'right'>('top')
let rafId = 0

const highlightStyle = computed(() => {
  const rect = targetRect.value

  if (!rect)
    return {}

  return {
    left: `${Math.round(rect.left - 4)}px`,
    top: `${Math.round(rect.top - 4)}px`,
    width: `${Math.round(rect.width + 8)}px`,
    height: `${Math.round(rect.height + 8)}px`,
  }
})

const spotlightGuards = computed(() => {
  const rect = targetRect.value

  if (!rect)
    return []

  const top = Math.max(0, rect.top - 4)
  const bottom = Math.min(window.innerHeight, rect.bottom + 4)
  const left = Math.max(0, rect.left - 4)
  const right = Math.min(window.innerWidth, rect.right + 4)

  return [
    { inset: `0 0 calc(100% - ${top}px) 0` },
    { inset: `${bottom}px 0 0 0` },
    { inset: `${top}px calc(100% - ${left}px) calc(100% - ${bottom}px) 0` },
    { inset: `${top}px 0 calc(100% - ${bottom}px) ${right}px` },
  ]
})

function findVisibleTarget(): HTMLElement | null {
  for (const selector of props.selectors) {
    const candidates = document.querySelectorAll<HTMLElement>(selector)

    for (const element of candidates) {
      if (element.closest('[inert]'))
        continue

      const rect = element.getBoundingClientRect()

      if (rect.width < 2 || rect.height < 2 || rect.bottom <= 0 || rect.top >= window.innerHeight || rect.right <= 0 || rect.left >= window.innerWidth)
        continue

      const style = getComputedStyle(element)

      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0)
        continue

      return element
    }
  }

  return null
}
function chooseSide(
  rect: DOMRect,
  bubbleWidth: number,
  bubbleHeight: number,
  gap: number,
): 'top' | 'bottom' | 'left' | 'right' {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const space = {
    top: rect.top - gap,
    bottom: vh - rect.bottom - gap,
    left: rect.left - gap,
    right: vw - rect.right - gap,
  }

  if (props.placement !== 'auto') {
    const preferred = props.placement

    if ((preferred === 'top' || preferred === 'bottom') && space[preferred] >= bubbleHeight + 12)
      return preferred

    if ((preferred === 'left' || preferred === 'right') && space[preferred] >= bubbleWidth + 12)
      return preferred
  }

  const candidates: ('top' | 'bottom' | 'right' | 'left')[] = ['top', 'bottom', 'right', 'left']

  return candidates.reduce((best, side) => (space[side] > space[best] ? side : best), 'top')
}
function updatePosition() {
  const element = findVisibleTarget()

  if (!element) {
    targetRect.value = null

    return
  }

  const rect = element.getBoundingClientRect()
  targetRect.value = rect

  const bubbleEl = bubbleRef.value
  const bubbleWidth = bubbleEl?.offsetWidth || 240
  const bubbleHeight = bubbleEl?.offsetHeight || 72
  const gap = 12
  const margin = 12
  const vw = window.innerWidth
  const vh = window.innerHeight

  const side = chooseSide(
    rect,
    bubbleWidth,
    bubbleHeight,
    gap,
  )
  resolvedSide.value = side

  let left = rect.left + rect.width / 2 - bubbleWidth / 2
  let top = rect.top - bubbleHeight - gap

  if (side === 'bottom') {
    top = rect.bottom + gap
  }
  else if (side === 'left') {
    left = rect.left - bubbleWidth - gap
    top = rect.top + rect.height / 2 - bubbleHeight / 2
  }
  else if (side === 'right') {
    left = rect.right + gap
    top = rect.top + rect.height / 2 - bubbleHeight / 2
  }

  left = Math.max(margin, Math.min(vw - bubbleWidth - margin, left))
  top = Math.max(margin, Math.min(vh - bubbleHeight - margin, top))

  bubbleStyle.value = {
    transform: `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`,
  }
}
function tick() {
  updatePosition()
  rafId = requestAnimationFrame(tick)
}

onMounted(() => {
  updatePosition()
  rafId = requestAnimationFrame(tick)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(rafId)
})
</script>

<template>
  <Teleport to="#game-overlays">
    <div v-if="targetRect" class="coach-root pointer-events-none fixed inset-0">
      <!-- Target Highlight Ring -->
      <div
        aria-hidden="true"
        class="coach-ring fixed rounded-xl border-2 border-amber-300/85 shadow-[0_0_24px_rgba(251,191,36,0.42)]"
        :style="highlightStyle"
      />

      <div
        v-if="spotlight"
        aria-hidden="true"
        class="fixed rounded-xl shadow-[0_0_0_200vmax_rgba(0,0,0,0.65)]"
        :style="highlightStyle"
      />

      <template v-if="spotlight">
        <div
          v-for="(guard, index) in spotlightGuards"
          :key="index"
          aria-hidden="true"
          class="pointer-events-auto fixed"
          :style="guard"
        />
      </template>

      <!-- Callout Bubble -->
      <div
        ref="bubbleRef"
        role="status"
        aria-live="polite"
        class="coach-bubble fixed left-0 top-0 rounded-xl border border-amber-300/55 bg-[#1d140c]/95 px-3 py-2 text-left text-amber-50 shadow-[0_14px_34px_rgba(0,0,0,0.65),0_0_18px_rgba(245,158,11,0.22)] backdrop-blur-md"
        :class="(actionLabel || dismissLabel) ? 'pointer-events-auto max-w-[19rem]' : 'max-w-[16.5rem]'"
        :data-side="resolvedSide"
        :style="bubbleStyle"
      >
        <div class="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
          <span class="i-mdi-creation text-sm text-amber-300" aria-hidden="true" />
          <span>{{ title }}</span>
        </div>
        <p class="m-0 mt-0.5 text-[11px] leading-snug text-stone-200/95">
          {{ text }}
        </p>
        <div v-if="actionLabel || dismissLabel" class="mt-2 flex items-center justify-end gap-1.5">
          <button
            v-if="dismissLabel"
            type="button"
            class="rounded-lg border border-white/15 bg-white/6 px-2 py-1 text-[11px] font-medium text-stone-200 transition-colors hover:border-amber-200/40 hover:text-amber-100"
            @click="emit('dismiss')"
          >
            {{ dismissLabel }}
          </button>
          <button
            v-if="actionLabel"
            type="button"
            class="rounded-lg border border-amber-300/50 bg-amber-400/20 px-2.5 py-1 text-[11px] font-semibold text-amber-100 transition-colors hover:bg-amber-400/30"
            @click="emit('action')"
          >
            {{ actionLabel }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.coach-ring {
  animation: coach-pulse 1.9s ease-in-out infinite;
}

@keyframes coach-pulse {
  0%,
  100% {
    opacity: 0.72;
    transform: scale(1);
  }
  50% {
    opacity: 1;
    transform: scale(1.018);
  }
}

@media (prefers-reduced-motion: reduce) {
  .coach-ring {
    animation: none;
  }
}
</style>
