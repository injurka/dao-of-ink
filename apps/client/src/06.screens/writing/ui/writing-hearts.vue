<script setup lang="ts">
import { getElementCenter, useVfx } from '~/01.kit/kit-vfx'
import { MAX_WRITING_HEARTS } from '~/04.features/inventory/model/inventory.store'

const props = defineProps<{ hearts: number, visible: boolean }>()
const vfx = useVfx()
const row = ref<HTMLElement | null>(null)

let heartsBeforeRefill: number | undefined

watch([() => props.hearts, () => props.visible], ([hearts, visible], [previousHearts]) => {
  // Рассвет наступает в лавке. Показываем восстановление при возвращении к письму.
  if (!visible) {
    if (hearts > previousHearts)
      heartsBeforeRefill = previousHearts

    return
  }

  const before = heartsBeforeRefill ?? previousHearts
  heartsBeforeRefill = undefined

  const restored = hearts > before
  const firstChanged = Math.min(hearts, before) + 1
  const lastChanged = Math.max(hearts, before)

  for (let heart = firstChanged; heart <= lastChanged; heart++) {
    const point = getElementCenter(row.value?.querySelector<HTMLElement>(`[data-writing-heart="${heart}"]`))

    if (point) {
      vfx.heartPulse({
        ...point,
        outcome: restored ? 'restored' : 'lost',
        delay: (heart - firstChanged) * 0.07,
      })
    }
  }
}, { flush: 'post' })
</script>

<template>
  <div
    ref="row"
    role="status"
    class="writing-hearts mx-auto flex h-8 w-fit shrink-0 items-center justify-center gap-2 rounded-full border border-amber-200/22 bg-[#18130e]/95 px-3 shadow-[0_3px_10px_rgba(3,8,20,0.28)]"
  >
    <span class="sr-only">Сердечки: {{ hearts }} из {{ MAX_WRITING_HEARTS }}</span>
    <span
      v-for="heart in MAX_WRITING_HEARTS"
      :key="heart"
      :data-writing-heart="heart"
      class="writing-heart-icon text-base"
      :class="heart <= hearts ? 'i-mdi-heart text-rose-400' : 'i-mdi-heart-outline text-amber-100/55'"
      aria-hidden="true"
    />
  </div>
</template>

<style scoped>
@media (max-height: 540px) {
  .writing-hearts {
    height: 1.75rem;
    gap: 0.375rem;
    padding-inline: 0.625rem;
  }

  .writing-heart-icon {
    font-size: 0.875rem;
  }
}
</style>
