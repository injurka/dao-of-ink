<script setup lang="ts">
import type { RecipeTreeNode } from '@dao-of-ink/domain'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'

interface GroupedChild {
  node: RecipeTreeNode
  count: number
}

const props = withDefaults(defineProps<{
  node: RecipeTreeNode
  count?: number
  depth?: number
}>(), {
  count: 1,
  depth: 0,
})

const groupedChildren = computed<GroupedChild[]>(() => {
  const map = new Map<string, GroupedChild>()

  for (const child of props.node.children) {
    const existing = map.get(child.character.id)

    if (existing)
      existing.count++
    else
      map.set(child.character.id, { node: child, count: 1 })
  }

  return [...map.values()]
})

const stockState = computed<'enough' | 'partial' | 'empty'>(() => {
  if (props.node.owned >= props.count)
    return 'enough'

  if (props.node.owned > 0)
    return 'partial'

  return 'empty'
})

const childFormula = computed(() => {
  if (props.node.children.length === 0)
    return ''

  return props.node.children.map(child => child.character.char).join(' + ')
})
</script>

<template>
  <div class="synthesis-branch">
    <div
      class="flex items-center gap-2.5 rounded-xl border px-2.5 py-2 transition-colors"
      :class="depth === 0
        ? 'border-amber-400/40 bg-gradient-to-r from-amber-400/12 to-amber-950/15'
        : 'border-white/8 bg-white/[0.03]'"
    >
      <!-- Carved Glyph Tile -->
      <div
        class="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border text-xl leading-none"
        :class="depth === 0
          ? 'border-amber-300/45 bg-[#2e2115] text-amber-100'
          : 'border-amber-200/18 bg-[#241b13] text-[#f5e7cc]'"
      >
        <span>{{ node.character.char }}</span>
        <span
          v-if="count > 1"
          class="absolute -right-1.5 -top-1.5 rounded-md border border-amber-300/45 bg-[#362413] px-1 py-0.25 font-mono text-[9px] font-bold leading-none text-amber-200 shadow"
        >
          ×{{ count }}
        </span>
      </div>

      <!-- Label & Sub-Formula -->
      <div class="min-w-0 flex-1">
        <div class="flex items-center gap-1.5">
          <span class="truncate text-xs font-semibold text-stone-100">
            {{ node.character.translation }}
          </span>
          <span class="shrink-0 text-[11px] text-amber-300/80">
            {{ formatPinyin(node.character.pinyin) }}
          </span>
        </div>

        <div class="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10px]">
          <span
            v-if="childFormula"
            class="rounded bg-black/30 px-1.5 py-0.25 font-mono text-stone-300"
          >
            {{ childFormula }}
          </span>
          <span v-else class="text-stone-500">
            Базовый ключ (каллиграфия)
          </span>
        </div>
      </div>

      <!-- Inventory Stock Pill -->
      <div
        class="shrink-0 rounded-lg border px-2 py-1 font-mono text-[11px] font-semibold"
        :class="stockState === 'enough'
          ? 'border-emerald-400/30 bg-emerald-500/12 text-emerald-300'
          : stockState === 'partial'
            ? 'border-amber-400/35 bg-amber-500/12 text-amber-200'
            : 'border-white/10 bg-black/25 text-stone-500'"
        :title="`В запасе: ${node.owned}`"
      >
        ×{{ node.owned }}
      </div>
    </div>

    <!-- Child Branches with Vertical Rail -->
    <div
      v-if="groupedChildren.length > 0"
      class="mt-1.5 ml-4 flex flex-col gap-1.5 border-l border-amber-300/22 pl-3"
    >
      <div
        v-for="child in groupedChildren"
        :key="child.node.character.id"
        class="relative"
      >
        <span
          aria-hidden="true"
          class="pointer-events-none absolute -left-3 top-4.5 h-px w-2.5 bg-amber-300/25"
        />
        <AlchemySynthesisNode
          :node="child.node"
          :count="child.count"
          :depth="depth + 1"
        />
      </div>
    </div>
  </div>
</template>
