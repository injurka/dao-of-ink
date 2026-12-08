<script setup lang="ts">
import type { AlchemyRecipeOverview } from '@dao-of-ink/domain'
import { allCharacters } from '@dao-of-ink/data'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useAlchemyStore } from '~/04.features/alchemy/model/alchemy.store'
import AlchemySynthesisNode from './alchemy-synthesis-node.vue'

const emit = defineEmits<{ recipeLoaded: [] }>()

const uiStore = useUiStore()
const alchemy = useAlchemyStore()
const treeTitleId = useId()

const activeTab = ref<'recipes' | 'journal'>('recipes')
const tierFilter = ref<0 | 1 | 2 | 3>(0)
const treeRecipeId = ref<string | null>(null)
const charById = new Map(allCharacters.map(c => [c.id, c]))

const unlockedRecipes = computed(() => alchemy.recipes.filter(r => r.isUnlocked))
const discoverableCount = computed(() => {
  return alchemy.recipes.filter(r => !r.isUnlocked && r.compositePlan.feasible).length
})
const allDiscovered = computed(() => {
  return alchemy.recipes.length > 0 && unlockedRecipes.value.length === alchemy.recipes.length
})
const filteredRecipes = computed(() => {
  if (tierFilter.value === 0)
    return unlockedRecipes.value

  return unlockedRecipes.value.filter(r => r.character.tier === tierFilter.value)
})
const treeRecipe = computed(() => unlockedRecipes.value.find(recipe => recipe.character.id === treeRecipeId.value) ?? null)

watch(() => uiStore.currentScreen, (screen) => {
  if (screen !== 'game')
    closeTree()
})

function charOf(id: string): string {
  return charById.get(id)?.char ?? id
}

function tierBadgeClass(tier: number): string {
  if (tier === 1)
    return 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'

  if (tier === 2)
    return 'border-sky-400/35 bg-sky-500/12 text-sky-200'

  return 'border-purple-400/35 bg-purple-500/12 text-purple-200'
}

function formatFormula(ids: string[]): string {
  return ids.map(charOf).join(' + ')
}

async function handleLoadRecipe(item: AlchemyRecipeOverview) {
  alchemy.selectRecipe(item.character.id)
  const preferComposite = alchemy.mode === 'composition' || (!item.directPlan.feasible && item.compositePlan.feasible)
  const res = await alchemy.loadRecipeToTable(item.character.id, preferComposite)
  playUiSound(res.ok ? 'place' : 'remove')

  if (res.ok) {
    closeTree()
    emit('recipeLoaded')
  }
}

function showRecipeTree(item: AlchemyRecipeOverview) {
  alchemy.selectRecipe(item.character.id)
  treeRecipeId.value = item.character.id
  playUiSound('select')
}

function closeTree() {
  treeRecipeId.value = null
}

function goToScrolls() {
  playUiSound('select')
  uiStore.setScreen('scroll')
}

function handleOverlayKeydown(event: KeyboardEvent) {
  if (!treeRecipe.value)
    return

  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    closeTree()
  }
}

onMounted(() => window.addEventListener('keydown', handleOverlayKeydown, true))

onBeforeUnmount(() => window.removeEventListener('keydown', handleOverlayKeydown, true))
</script>

<template>
  <aside
    aria-label="Книга рецептов и журнал алхимии"
    class="game-side-panel"
  >
    <!-- Header & Tabs -->
    <div class="grimoire-header game-side-panel-header">
      <div class="flex items-center justify-between gap-2">
        <div>
          <h2 class="m-0 text-sm font-semibold tracking-wide text-amber-100">
            Книга рецептов
          </h2>
          <p class="grimoire-subtitle m-0 mt-0.5 text-[11px] text-stone-400">
            Записанные формулы и хроника слияний
          </p>
        </div>
        <span
          class="rounded-full border border-white/10 bg-black/30 px-2 py-0.5 font-mono text-[11px] text-stone-300"
          title="Открыто рецептов"
        >
          {{ unlockedRecipes.length }}/{{ alchemy.recipes.length }}
        </span>
      </div>

      <div class="grimoire-tabs mt-3 flex gap-1 rounded-xl border border-white/8 bg-black/25 p-1" role="group" aria-label="Вкладки книги алхимии">
        <button
          type="button"
          class="flex-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors"
          :class="activeTab === 'recipes' ? 'bg-amber-200/15 text-amber-100' : 'text-stone-400 hover:text-stone-200'"
          :aria-pressed="activeTab === 'recipes'"
          @click="activeTab = 'recipes'"
        >
          <span class="i-mdi-book-open-page-variant-outline mr-1 align-[-2px]" aria-hidden="true" />
          Рецепты
        </button>
        <button
          type="button"
          class="flex-1 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors"
          :class="activeTab === 'journal' ? 'bg-amber-200/15 text-amber-100' : 'text-stone-400 hover:text-stone-200'"
          :aria-pressed="activeTab === 'journal'"
          @click="activeTab = 'journal'"
        >
          <span class="i-mdi-history mr-1 align-[-2px]" aria-hidden="true" />
          Журнал ({{ alchemy.journal.length }})
        </button>
      </div>

      <!-- Tier Pills (only shown once the player has opened at least one recipe) -->
      <div v-if="activeTab === 'recipes' && unlockedRecipes.length > 0" class="mt-2 flex gap-1">
        <button
          v-for="tier in ([0, 1, 2, 3] as const)"
          :key="tier"
          type="button"
          class="flex-1 rounded-lg border px-2 py-1 text-[10px] font-medium transition-colors"
          :class="tierFilter === tier
            ? 'border-amber-300/45 bg-amber-300/14 text-amber-100'
            : 'border-white/8 bg-black/20 text-stone-400 hover:text-stone-200'"
          @click="tierFilter = tier"
        >
          {{ tier === 0 ? 'Все' : `Tier ${tier}` }}
        </button>
      </div>
    </div>

    <!-- TAB 1: RECIPES -->
    <template v-if="activeTab === 'recipes'">
      <KitScrollbar variant="ink" class="min-h-0 flex-1">
        <!-- Empty Treatise State -->
        <div
          v-if="unlockedRecipes.length === 0"
          class="flex h-full flex-col items-center justify-center px-5 py-8 text-center"
        >
          <div class="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-200/15 bg-amber-300/[0.06] text-amber-200/70">
            <span class="i-mdi-book-open-blank-variant-outline text-2xl" aria-hidden="true" />
          </div>
          <p class="m-0 mt-3 text-xs font-semibold text-amber-100/90">
            Страницы книги пока пусты
          </p>
          <p class="m-0 mt-1.5 text-[11px] leading-relaxed text-stone-400">
            Соединяйте ключи в круге Дао или расшифровывайте свитки на столе Постижения, чтобы записать первый рецепт.
          </p>
          <button
            type="button"
            class="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-amber-300/30 bg-amber-300/10 px-3 py-1.5 text-[11px] font-medium text-amber-100 transition-colors hover:border-amber-300/50 hover:bg-amber-300/18"
            @click="goToScrolls"
          >
            <span class="i-mdi-script-text-outline text-sm text-amber-300" aria-hidden="true" />
            <span>Перейти к Свиткам</span>
          </button>
        </div>

        <!-- Empty Tier Filter State -->
        <div
          v-else-if="filteredRecipes.length === 0"
          class="px-5 py-8 text-center text-xs leading-relaxed text-stone-400"
        >
          Среди знаков Tier {{ tierFilter }} пока нет открытых рецептов.
        </div>

        <!-- Unlocked Recipes List -->
        <div v-else class="flex flex-col gap-2 p-3">
          <article
            v-for="item in filteredRecipes"
            :key="item.character.id"
            class="rounded-xl border p-2.5 transition-colors"
            :class="alchemy.selectedRecipeId === item.character.id
              ? 'border-amber-400/55 bg-amber-400/10'
              : 'border-white/8 bg-white/[0.025] hover:border-amber-200/25'"
          >
            <div class="flex items-center gap-2.5">
              <!-- Glyph -->
              <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-300/35 bg-[#291f15] text-2xl leading-none text-amber-100">
                {{ item.character.char }}
              </div>

              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between gap-1.5">
                  <span class="truncate text-xs font-semibold text-stone-100">
                    {{ item.character.translation }}
                  </span>
                  <span class="shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px]" :class="tierBadgeClass(item.character.tier)">
                    T{{ item.character.tier }}
                  </span>
                </div>

                <div class="mt-0.5 flex items-center gap-2 text-[11px]">
                  <span class="text-amber-300/85">
                    {{ formatPinyin(item.character.pinyin) }}
                  </span>
                  <span v-if="item.owned > 0" class="ml-auto font-mono text-[10px] text-emerald-300">
                    ×{{ item.owned }}
                  </span>
                </div>

                <p class="m-0 mt-1.5 break-words font-mono text-[11px] text-stone-300">
                  {{ formatFormula(item.character.components) }}
                </p>
              </div>
            </div>
            <div class="mt-2 flex flex-wrap justify-end gap-1.5">
              <button
                type="button"
                aria-haspopup="dialog"
                :aria-label="`Древо синтеза «${item.character.char}»`"
                class="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-white/12 bg-black/20 px-2 text-[11px] font-medium text-stone-200 transition-colors hover:border-amber-300/40 hover:text-amber-100"
                @click="showRecipeTree(item)"
              >
                <span class="i-mdi-file-tree-outline text-sm text-amber-300/80" aria-hidden="true" />
                Древо
              </button>
              <button
                type="button"
                class="min-h-8 rounded-lg border border-amber-300/30 bg-amber-300/12 px-2.5 text-[11px] font-medium text-amber-100 transition-colors hover:bg-amber-300/22 disabled:opacity-35"
                :disabled="alchemy.isCrafting || (!item.directPlan.feasible && !item.compositePlan.feasible)"
                @click="handleLoadRecipe(item)"
              >
                {{ !item.directPlan.feasible && item.compositePlan.feasible ? 'Цепочкой' : 'На стол' }}
              </button>
            </div>
          </article>
        </div>
      </KitScrollbar>

      <!-- Subtle Spoiler-Free Discovery Whisper -->
      <div
        v-if="discoverableCount > 0"
        class="flex items-center justify-between gap-2 border-t border-amber-300/15 bg-amber-400/[0.06] px-3.5 py-2 text-[11px] text-amber-200/90"
      >
        <div class="flex min-w-0 items-center gap-1.5">
          <span class="i-mdi-shimmer shrink-0 text-sm text-amber-300" aria-hidden="true" />
          <span>Доступны новые сочетания</span>
        </div>
        <span class="shrink-0 rounded-full border border-amber-300/35 bg-amber-300/15 px-1.5 py-0.5 font-mono text-[10px] text-amber-100">
          {{ discoverableCount }}
        </span>
      </div>
      <div
        v-else-if="allDiscovered"
        class="flex items-center gap-1.5 border-t border-emerald-400/15 bg-emerald-500/[0.06] px-3.5 py-2 text-[11px] text-emerald-200/90"
      >
        <span class="i-mdi-check-decagram-outline shrink-0 text-sm text-emerald-300" aria-hidden="true" />
        <span>Все знаки этой главы трактата открыты</span>
      </div>
    </template>

    <!-- TAB 2: JOURNAL -->
    <KitScrollbar v-else variant="ink" class="min-h-0 flex-1">
      <div v-if="alchemy.journal.length > 0" class="flex flex-col gap-2 p-3">
        <article
          v-for="entry in alchemy.journal"
          :key="entry.id"
          class="rounded-xl border border-white/8 bg-white/[0.025] p-3"
        >
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <span class="text-2xl leading-none text-amber-100">{{ entry.result.char }}</span>
              <div>
                <div class="text-xs font-semibold text-stone-100">
                  {{ entry.result.translation }}
                </div>
                <div class="text-[10px] text-amber-300/80">
                  {{ formatPinyin(entry.result.pinyin) }}
                </div>
              </div>
            </div>
            <div class="flex flex-col items-end gap-0.5">
              <span class="font-mono text-[10px] text-stone-500">{{ entry.timestamp }}</span>
              <span v-if="entry.isNewDiscovery" class="rounded bg-rose-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-rose-200">
                ОТКРЫТИЕ
              </span>
              <span v-else-if="entry.isComposite" class="rounded bg-sky-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-sky-200">
                {{ entry.steps.length }} ШАГА
              </span>
            </div>
          </div>

          <div class="mt-2 flex flex-wrap items-center gap-1 font-mono text-[10px] text-stone-300">
            <template v-for="(step, idx) in entry.steps" :key="idx">
              <span class="rounded bg-black/35 px-1.5 py-0.5">
                {{ formatFormula(step.inputs) }} → <strong class="text-amber-200">{{ step.output.char }}</strong>
              </span>
              <span v-if="idx < entry.steps.length - 1" class="text-stone-500">➔</span>
            </template>
          </div>
        </article>
      </div>
      <div v-else class="p-6 text-center text-xs leading-relaxed text-stone-400">
        Журнал трансмутаций пока пуст. Соедините таблички в алхимическом круге, чтобы записать первый синтез.
      </div>
    </KitScrollbar>

    <!-- Game-Styled Synthesis Tree Overlay (mounted below KitCursor, works in desktop & mobile landscape) -->
    <Teleport to="#game-overlays">
      <Transition
        enter-active-class="transition-opacity duration-180 ease-out"
        enter-from-class="opacity-0"
        leave-active-class="transition-opacity duration-140 ease-in"
        leave-to-class="opacity-0"
      >
        <div
          v-if="treeRecipe"
          class="pointer-events-auto fixed inset-0 flex items-center justify-center p-3"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="treeTitleId"
          @wheel.stop
        >
          <button
            type="button"
            aria-label="Закрыть древо синтеза"
            class="absolute inset-0 h-full w-full bg-black/68 backdrop-blur-[3px]"
            @click="closeTree"
          />

          <div class="synthesis-modal relative z-10 flex max-h-[min(86dvh,34rem)] w-[min(94vw,32rem)] flex-col overflow-hidden rounded-2xl border border-amber-200/25 bg-[#18130e]/96 text-stone-100 shadow-[0_24px_70px_rgba(0,0,0,0.78)] backdrop-blur-xl">
            <!-- Modal Header -->
            <header class="synthesis-modal-header game-side-panel-header flex items-center justify-between gap-3">
              <div class="flex min-w-0 items-center gap-3">
                <div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-300/40 bg-[#2b2015] text-2xl leading-none text-amber-100 shadow-inner">
                  {{ treeRecipe.character.char }}
                </div>
                <div class="min-w-0">
                  <div class="flex flex-wrap items-center gap-1.5">
                    <h2 :id="treeTitleId" class="m-0 text-sm font-semibold text-amber-100 sm:text-base">
                      Древо синтеза
                    </h2>
                    <span class="rounded border px-1.5 py-0.5 font-mono text-[10px]" :class="tierBadgeClass(treeRecipe.character.tier)">
                      T{{ treeRecipe.character.tier }}
                    </span>
                  </div>
                  <p class="m-0 mt-0.5 truncate text-xs text-stone-400">
                    {{ treeRecipe.character.translation }} · {{ formatPinyin(treeRecipe.character.pinyin) }} · HSK {{ treeRecipe.character.hskLevel }}
                  </p>
                </div>
              </div>

              <button
                type="button"
                class="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/12 bg-black/25 text-stone-300 transition-colors hover:border-amber-200/35 hover:text-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
                aria-label="Закрыть древо синтеза"
                @click="closeTree"
              >
                <span class="i-mdi-close text-lg" aria-hidden="true" />
              </button>
            </header>

            <!-- Scrollable Tree Body -->
            <KitScrollbar variant="ink" class="min-h-0 flex-1">
              <div class="synthesis-modal-body flex flex-col gap-3 p-4">
                <AlchemySynthesisNode :node="treeRecipe.tree" />

                <p
                  v-if="treeRecipe.character.etymology"
                  class="m-0 rounded-xl border border-amber-200/12 bg-black/25 px-3 py-2 text-xs leading-relaxed text-stone-300"
                >
                  {{ treeRecipe.character.etymology }}
                </p>
              </div>
            </KitScrollbar>

            <!-- Action Footer -->
            <footer class="synthesis-modal-footer flex shrink-0 items-center justify-between gap-2 border-t border-white/8 bg-black/25 px-4 py-2.5">
              <span class="text-[11px] text-stone-400">
                В запасе: <strong class="font-mono text-emerald-300">×{{ treeRecipe.owned }}</strong>
              </span>
              <button
                type="button"
                class="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/40 bg-amber-400/16 px-3.5 py-1.5 text-xs font-semibold text-amber-100 transition-colors hover:border-amber-300/70 hover:bg-amber-400/24 disabled:opacity-40"
                :disabled="alchemy.isCrafting || (!treeRecipe.directPlan.feasible && !treeRecipe.compositePlan.feasible)"
                @click="handleLoadRecipe(treeRecipe)"
              >
                <span class="i-mdi-flask-plus-outline text-sm" aria-hidden="true" />
                <span>{{ !treeRecipe.directPlan.feasible && treeRecipe.compositePlan.feasible ? 'Собрать цепочкой' : 'Поместить на стол' }}</span>
              </button>
            </footer>
          </div>
        </div>
      </Transition>
    </Teleport>
  </aside>
</template>

<style scoped>
@media (max-height: 540px) {
  .grimoire-header {
    padding-block: 0.5rem;
  }

  .grimoire-subtitle {
    display: none;
  }

  .grimoire-tabs {
    margin-top: 0.5rem;
  }

  .synthesis-modal-header {
    padding-block: 0.5rem;
  }

  .synthesis-modal-body {
    padding: 0.65rem;
  }

  .synthesis-modal-footer {
    padding-block: 0.45rem;
  }
}
</style>
