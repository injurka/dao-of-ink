<script setup lang="ts">
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'

const inventory = useInventoryStore()

const visibleCount = ref(40)

const entries = computed(() => inventory.phraseJournal.slice(0, visibleCount.value))
</script>

<template>
  <KitScrollbar variant="ink" class="min-h-0 flex-1">
    <div class="p-3">
      <p v-if="!entries.length" class="text-xs leading-relaxed text-stone-400">
        Здесь появятся фразы из готовых амулетов и песочницы.
      </p>
      <div class="grid gap-2 lg:grid-cols-[repeat(auto-fit,minmax(min(100%,15rem),1fr))]">
        <article
          v-for="entry in entries"
          :key="entry.text"
          class="rounded-xl border border-amber-200/18 bg-white/[0.03] p-3"
        >
          <span class="text-lg font-bold tracking-wider text-amber-100" lang="zh-Hans">{{ entry.text }}</span>
          <div class="font-mono text-xs text-amber-300/90">
            {{ formatPinyin(entry.pinyin) }}
          </div>
          <div class="mt-0.5 text-xs text-stone-300">
            {{ entry.translation }}
          </div>

          <div class="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
            <span v-if="entry.sourceCounts?.lesson" class="rounded-full bg-amber-300/20 px-1.5 py-0.5 text-amber-100">Амулет {{ entry.sourceCounts.lesson }}×</span>
            <span v-if="entry.sourceCounts?.free" class="rounded-full bg-stone-400/25 px-1.5 py-0.5 text-stone-200">Вне урока {{ entry.sourceCounts.free }}×</span>
          </div>
          <div class="mt-1 flex items-center justify-between gap-2 border-t border-white/8 pt-1 text-[10px] text-stone-400">
            <span class="truncate">{{ entry.formulaTitle }}</span>
            <span class="shrink-0">
              {{ entry.times }}× · день {{ entry.firstDay }}<template v-if="entry.lastDay !== entry.firstDay">–{{ entry.lastDay }}</template>
            </span>
          </div>
        </article>
      </div>
      <button
        v-if="entries.length < inventory.phraseJournal.length"
        type="button"
        class="mt-3 rounded-lg border border-amber-200/20 px-3 py-1.5 text-xs text-amber-100 hover:bg-amber-200/15"
        @click="visibleCount += 40"
      >
        Показать ещё
      </button>
    </div>
  </KitScrollbar>
</template>
