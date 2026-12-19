<script setup lang="ts">
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useWritingStore } from '~/04.features/writing/model/writing.store'

const emit = defineEmits<{ mode: [value: 'srs' | 'free'], review: [] }>()
const writing = useWritingStore()
const onboarding = useOnboardingStore()
const inventory = useInventoryStore()
const active = computed(() => writing.isReviewOpen ? 'review' : writing.mode === 'srs' ? 'memory' : 'free')
const tabs = computed(() => {
  const modes = [
    {
      id: 'memory',
      label: 'Письмо по памяти',
      short: 'По памяти',
      icon: 'i-mdi-brain',
      count: writing.dueCharacterIds.length,
    },
    {
      id: 'free',
      label: 'Свободное письмо',
      short: 'Письмо',
      icon: 'i-mdi-brush-variant',
      count: 0,
    },
    {
      id: 'review',
      label: 'Значения и слова',
      short: 'Карточки',
      icon: 'i-mdi-cards-outline',
      count: inventory.reviewBatchCount,
    },
  ] as const

  return modes.filter(tab => tab.id === 'free' || onboarding.isMemoryWritingUnlocked)
})
</script>

<template>
  <div class="inline-flex rounded-full border border-amber-200/20 bg-[#211b14]/95 p-0.5 shadow-lg backdrop-blur" role="group" aria-label="Режим каллиграфии">
    <button
      v-for="tab in tabs"
      :key="tab.id"
      type="button"
      :data-coach="`writing-mode-${tab.id}`"
      :aria-pressed="active === tab.id"
      :aria-label="tab.label"
      :title="tab.label"
      class="writing-mode-toggle inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-amber-300"
      :class="active === tab.id ? 'bg-amber-400/24 text-amber-100' : 'text-stone-300 hover:text-stone-100'"
      @click="tab.id === 'review' ? emit('review') : emit('mode', tab.id === 'memory' ? 'srs' : 'free')"
    >
      <span :class="tab.icon" class="mode-icon text-sm" aria-hidden="true" />
      <span class="mode-name">{{ tab.label }}</span>
      <span class="mode-short">{{ tab.short }}</span>
      <span v-if="tab.count" class="inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-mono text-[10px] font-bold leading-none" :class="tab.id === 'memory' ? 'bg-amber-400/28 text-amber-100' : 'bg-sky-400/25 text-sky-100'">
        {{ tab.count }}
      </span>
    </button>
  </div>
</template>

<style scoped>
.mode-short {
  display: none;
}
@media (max-width: 1050px), (max-height: 540px) {
  .mode-name {
    display: none;
  }
  .mode-short {
    display: inline;
  }
  .writing-mode-toggle {
    padding-inline: 0.55rem;
    font-size: 0.7rem;
  }
}
@media (max-width: 760px) {
  .mode-icon {
    display: none;
  }
  .writing-mode-toggle {
    gap: 0.2rem;
    padding-inline: 0.36rem;
  }
}
</style>
