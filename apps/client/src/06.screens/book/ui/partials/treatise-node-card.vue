<script setup lang="ts">
import type { TreatiseBranchGraph, TreatiseBranchProgress, TreatiseGraphNode } from '@dao-of-ink/domain'
import type { TreatiseCompositionPart } from '../../model'
import { mysteryScrolls } from '@dao-of-ink/data'
import { formatHskLevel, formatTierStep } from '@dao-of-ink/domain'
import KitSpeakBtn from '~/01.kit/kit-speak-btn/ui/kit-speak-btn.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useResearchStore } from '~/04.features/research/model/research.store'
import { getBranchIconClass } from '../../lib/branch-icons'

interface Props {
  node: TreatiseGraphNode | null
  graph: TreatiseBranchGraph
  revealAll: boolean
  /** Ветвь, чьё древо показано: без выбранного знака карточка рассказывает о ней. */
  branch: TreatiseBranchProgress
  /** Названия ветвей по id — чтобы объяснить, откуда пришёл гость. */
  branchNameById: ReadonlyMap<string, string>
  /** Показывать кнопку сброса выбранного знака (для десктопной боковой панели). */
  closable?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  closable: false,
})

const emit = defineEmits<{
  (event: 'select', characterId: string): void
  (event: 'close'): void
  (event: 'inspect', characterId: string): void
  (event: 'goToBranch', groupId: string, characterId: string): void
  (event: 'goToScrolls', characterId?: string): void
  (event: 'goToWriting'): void
}>()

const inventory = useInventoryStore()
const researchStore = useResearchStore()
const uiStore = useUiStore()

const isUnlocked = computed(() => props.node?.slot.isUnlocked ?? false)
const isVisible = computed(() => props.revealAll || isUnlocked.value)
const canOpenInDictionary = computed(() => props.node?.character.tier === 0)
const canStudyScroll = computed(() => uiStore.isScreenAvailable('scroll') && researchStore.canStudyCharacterScroll(props.node?.character))
const hasScroll = computed(() => uiStore.isScreenAvailable('scroll') && mysteryScrolls.some(scroll => scroll.targetCharacterId === props.node?.character.id))

const parts = computed<TreatiseCompositionPart[]>(() => {
  const node = props.node

  if (!node)
    return []

  const usageById = new Map<string, number>()

  for (const id of node.character.components)
    usageById.set(id, (usageById.get(id) ?? 0) + 1)

  return [...usageById].flatMap(([id, usage]) => {
    const part = props.graph.nodes.find(item => item.character.id === id)

    return part ? [{ node: part, usage }] : []
  })
})

const children = computed(() => {
  if (!props.node)
    return []

  return props.graph.edges
    .filter(edge => edge.fromId === props.node!.character.id)
    .map(edge => ({ edge, node: props.graph.nodes.find(item => item.character.id === edge.toId) ?? null }))
    .filter((item): item is { edge: TreatiseBranchGraph['edges'][number], node: TreatiseGraphNode } => item.node !== null)
})

const homeBranchName = computed(() => {
  const groupId = props.node?.character.themeGroupId

  return groupId ? props.branchNameById.get(groupId) ?? null : null
})

const isGuest = computed(() => props.node !== null && !props.node.isOwn)

const memoryText = computed(() => {
  const node = props.node

  if (!node || !node.slot.isWritable)
    return 'Тушью не прописывается'

  if (node.slot.isDueForReview)
    return `${node.slot.masteryLabel} · ждёт повторения`

  const card = inventory.srsProgress[node.character.id]

  return card ? `${node.slot.masteryLabel} · следующий повтор: день ${card.dueDay}` : node.slot.masteryLabel
})

const memoryClass = computed(() => {
  const slot = props.node?.slot

  return slot?.isMastered
    ? 'text-emerald-300'
    : slot?.isDueForReview ? 'text-amber-300' : 'text-stone-400'
})
</script>

<template>
  <aside
    class="relative rounded-xl border border-white/10 bg-black/30 p-3.5 md:sticky md:top-0"
    :aria-label="node ? (isVisible ? `Сведения о знаке ${node.character.char}` : 'Сведения о закрытом знаке') : `Сведения о ветви «${branch.group.name}»`"
  >
    <button
      v-if="closable && node"
      type="button"
      class="absolute right-2.5 top-2.5 grid h-6 w-6 place-items-center rounded-lg text-stone-400 transition-colors hover:bg-white/10 hover:text-amber-100"
      aria-label="Сбросить выбор знака"
      title="Сбросить выбор"
      @click="emit('close')"
    >
      <span
        class="i-mdi-close text-sm"
        aria-hidden="true"
      />
    </button>

    <!-- Открытая страница -->
    <template v-if="node && isVisible">
      <div
        class="flex items-start gap-3"
        :class="closable ? 'pr-7' : ''"
      >
        <div
          class="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-[#b2875a] bg-[#ead7ac] text-4xl leading-none text-[#392116] shadow-inner"
          lang="zh-Hans"
          aria-hidden="true"
        >
          {{ node.character.char }}
        </div>

        <div class="min-w-0 flex-1">
          <h4 class="m-0 text-base font-bold leading-tight text-amber-100">
            {{ node.character.translation }}
          </h4>
          <div
            class="mt-1 font-mono text-xs text-amber-300"
            lang="zh-Latn-pinyin"
          >
            {{ formatPinyin(node.character.pinyin) }}
          </div>
          <div class="mt-2">
            <KitSpeakBtn
              :text="node.character.char"
              :character-id="node.character.id"
              size="sm"
            />
          </div>
        </div>
      </div>

      <dl class="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-xs">
        <dt class="text-stone-500">
          Ступень
        </dt>
        <dd class="m-0 text-stone-200">
          {{ formatTierStep(node.character.tier) }}
        </dd>

        <dt class="text-stone-500">
          Знак
        </dt>
        <dd class="m-0 text-stone-200">
          {{ formatHskLevel(node.character.hskLevel) }} · {{ node.character.strokeCount }} черт · на полке ×{{ inventory.quantity(node.character.id) }}
        </dd>

        <dt class="text-stone-500">
          Память
        </dt>
        <dd
          class="m-0"
          :class="memoryClass"
        >
          {{ isUnlocked ? memoryText : 'Знак ещё не открыт' }}
        </dd>

        <template v-if="isGuest && homeBranchName">
          <dt class="text-stone-500">
            Ветвь
          </dt>
          <dd class="m-0 flex flex-wrap items-center gap-1.5 text-stone-200">
            <span>«{{ homeBranchName }}»</span>
            <button
              type="button"
              class="inline-flex items-center gap-1 rounded-lg border border-amber-300/30 px-2 py-0.5 text-[11px] font-medium text-amber-100 transition-colors hover:bg-amber-400/15"
              @click="emit('goToBranch', node.character.themeGroupId, node.character.id)"
            >
              <span
                class="i-mdi-arrow-right text-xs"
                aria-hidden="true"
              />
              Открыть ветвь
            </button>
          </dd>
        </template>
      </dl>

      <p
        v-if="node.slot.restoringScroll"
        class="m-0 mt-3 flex items-center gap-2 rounded-lg border border-rose-300/25 bg-rose-500/10 px-2.5 py-2 text-[11px] leading-snug text-rose-100"
      >
        <span
          class="grid h-5 w-5 shrink-0 place-items-center rounded border border-amber-100/55 bg-[#b93324] text-[11px] text-amber-100"
          aria-hidden="true"
        >
          <span class="i-mdi-scroll" />
        </span>
        Восстановлен свитком «{{ node.slot.restoringScroll.title }}»
      </p>

      <div
        v-if="parts.length > 0"
        class="mt-3"
      >
        <h5 class="m-0 text-[11px] font-semibold uppercase tracking-wider text-stone-400">
          Составлен из
        </h5>
        <div class="mt-1.5 flex flex-wrap items-center gap-1">
          <template
            v-for="(part, index) in parts"
            :key="part.node.character.id"
          >
            <span
              v-if="index > 0"
              class="font-mono text-xs text-stone-500"
              aria-hidden="true"
            >+</span>
            <button
              type="button"
              class="inline-flex items-center gap-1 rounded-lg border border-amber-200/20 bg-[#251b12] px-2 py-1 text-xs text-amber-100 transition-colors hover:border-amber-300/50"
              @click="emit('select', part.node.character.id)"
            >
              <span
                class="text-base leading-none"
                lang="zh-Hans"
              >{{ revealAll || part.node.slot.isUnlocked ? part.node.character.char : '？' }}</span>
              <span
                v-if="part.usage > 1"
                class="font-mono text-[11px] text-stone-400"
              >×{{ part.usage }}</span>
            </button>
          </template>
        </div>
      </div>

      <div
        v-if="children.length > 0"
        class="mt-3"
      >
        <h5 class="m-0 text-[11px] font-semibold uppercase tracking-wider text-stone-400">
          Выросло из знака
        </h5>
        <div class="mt-1.5 flex flex-wrap items-center gap-1">
          <button
            v-for="item in children"
            :key="item.edge.id"
            type="button"
            class="inline-flex items-center gap-1 rounded-lg border border-white/12 bg-black/25 px-2 py-1 text-xs text-stone-100 transition-colors hover:border-amber-300/50 hover:text-amber-100"
            @click="emit('select', item.node.character.id)"
          >
            <span
              class="text-base leading-none"
              lang="zh-Hans"
            >{{ item.node.character.char }}</span>
            <span class="text-[11px] text-stone-400">{{ item.node.character.translation }}</span>
          </button>
        </div>
      </div>

      <p class="m-0 mt-3 text-[11px] leading-relaxed text-stone-400">
        {{ node.character.etymology }}
      </p>

      <div class="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/35 bg-amber-400/15 px-3 py-1.5 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-400/25"
          @click="emit('inspect', node.character.id)"
        >
          <span
            class="i-mdi-book-open-page-variant-outline text-sm"
            aria-hidden="true"
          />
          В словарь
        </button>
        <button
          v-if="!isUnlocked && hasScroll"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/30 px-3 py-1.5 text-xs font-medium text-stone-200 hover:border-amber-200/40"
          @click="emit('goToScrolls', node.character.id)"
        >
          К свитку
        </button>
        <button
          v-if="node.slot.isDueForReview"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/30 px-3 py-1.5 text-xs font-medium text-stone-200 transition-colors hover:border-amber-200/40"
          title="Каллиграфия в режиме памяти: знаки идут по очереди повторения"
          @click="emit('goToWriting')"
        >
          <span
            class="i-mdi-brush text-sm text-amber-300"
            aria-hidden="true"
          />
          К повторению
        </button>
      </div>
    </template>

    <!-- Пустая страница -->
    <template v-else-if="node">
      <div
        class="flex items-center gap-3"
        :class="closable ? 'pr-7' : ''"
      >
        <div
          class="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-dashed border-white/20 bg-black/35 text-2xl text-stone-500"
          lang="zh-Hans"
          aria-hidden="true"
        >
          ？
        </div>
        <div class="min-w-0">
          <h4 class="m-0 text-sm font-semibold text-amber-100">
            Пустая страница
          </h4>
          <p class="m-0 mt-0.5 text-[11px] text-stone-400">
            {{ formatTierStep(node.character.tier) }}
          </p>
        </div>
      </div>

      <p class="m-0 mt-3 text-xs leading-relaxed text-stone-300">
        {{ canOpenInDictionary
          ? 'Базовый знак можно найти в Лавке и изучить его карточку в словаре.'
          : canStudyScroll
            ? 'Все ключевые элементы готовы — откройте этот знак на столе Свитков.'
            : 'Добудьте ключевые элементы этого знака, а затем постигните его в Свитках.' }}
      </p>

      <div class="mt-3 flex flex-wrap gap-2">
        <button
          v-if="canOpenInDictionary"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/35 bg-amber-400/15 px-3 py-1.5 text-xs font-medium text-amber-100 hover:bg-amber-400/25"
          @click="emit('inspect', node.character.id)"
        >
          <span class="i-mdi-translate text-sm" aria-hidden="true" />
          Найти в словаре
        </button>
        <button
          v-else
          type="button"
          class="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/30 px-3 py-1.5 text-xs font-medium text-stone-200 hover:border-amber-200/40"
          @click="emit('inspect', node.character.id)"
        >
          <span class="i-mdi-magnify text-sm" aria-hidden="true" />
          Ключи в словаре
        </button>
        <button
          v-if="canStudyScroll || hasScroll"
          type="button"
          class="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/35 bg-amber-400/15 px-3 py-1.5 text-xs font-medium text-amber-100 transition-colors hover:bg-amber-400/25"
          @click="emit('goToScrolls', node.character.id)"
        >
          <span
            class="i-mdi-script-text-outline text-sm text-amber-300"
            aria-hidden="true"
          />
          {{ canStudyScroll ? 'Постичь в Свитках' : 'К Свиткам' }}
        </button>
      </div>
    </template>

    <!-- Ничего не выбрано: кратко о ветви -->
    <template v-else>
      <div class="flex items-start gap-3">
        <div
          class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-300/30 bg-[#251b12] text-lg text-amber-300"
          aria-hidden="true"
        >
          <span :class="getBranchIconClass(branch.group.icon)" />
        </div>
        <div class="min-w-0">
          <h4 class="m-0 text-sm font-semibold text-amber-100">
            {{ branch.group.name }}
          </h4>
          <p class="m-0 mt-1 text-xs leading-relaxed text-stone-300/90">
            {{ branch.group.description }}
          </p>
        </div>
      </div>

      <p class="m-0 mt-3 border-t border-white/8 pt-3 text-[11px] leading-relaxed text-stone-400">
        <template v-if="graph.layers.length > 0">
          Наведите на знак в древе, чтобы подсветить родословную, или выберите его для подробностей.
        </template>
        <template v-else>
          Выберите страницу, чтобы увидеть её состояние и способ восстановления.
        </template>
      </p>
    </template>
  </aside>
</template>
