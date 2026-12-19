<script setup lang="ts">
import type { TreatiseBranchProgress, TreatiseFamilies } from '@dao-of-ink/domain'
import type { TreatiseBranchNav } from '../../model'
import { buildTreatiseFamilyGraph } from '@dao-of-ink/domain'
import { useMediaQuery } from '@vueuse/core'
import KitCursor from '~/01.kit/kit-cursor/ui/kit-cursor.vue'
import { matchCharacterSearch } from '~/02.shared/lib/match-character-search'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import TreatiseBranchHeader from './treatise-branch-header.vue'
import TreatiseNodeCard from './treatise-node-card.vue'
import TreatiseTreeCanvas from './treatise-tree-canvas.vue'

const props = defineProps<{
  families: TreatiseFamilies
  scope: string
  branch: TreatiseBranchProgress
  nav: TreatiseBranchNav
  selectedId: string | null
  revealAll: boolean
  branchNameById: ReadonlyMap<string, string>
}>()
const emit = defineEmits<{
  back: []
  switchBranch: [groupId: string]
  select: [id: string | null]
  inspect: [id: string]
  goToBranch: [groupId: string, id: string]
  goToScrolls: [id?: string]
  goToWriting: []
  clearFilter: []
}>()

const dialog = useTemplateRef('dialog')
const stage = useTemplateRef('stage')
const content = useTemplateRef('content')
const compact = useMediaQuery('(max-width: 640px), (max-height: 540px)')
const tree = useTemplateRef('tree')

const expanded = ref(false)
const query = ref('')
const start = ref(0)
const history = ref<{ id: string | null, page: number }[]>([])
const page = ref(0)
const preview = ref<string | null>(null)

const batch = computed(() => compact.value ? 6 : 12)
const graph = computed(() => buildTreatiseFamilyGraph(props.families, props.selectedId, compact.value))
const groupSize = computed(() => compact.value ? 3 : graph.value.width <= 16 ? 12 : 6)
const groupCount = computed(() => Math.ceil(graph.value.childIds.length / groupSize.value))
const selected = computed(() => graph.value.nodes.find(n => n.character.id === (preview.value ?? graph.value.familyId)) ?? null)
const family = computed(() => graph.value.familyId ? props.families.byId.get(graph.value.familyId)?.character : null)
const results = computed(() => {
  const match = matchCharacterSearch(query.value, { includeTranslation: true })

  return props.families.entries.filter(({ character }) => match(character))
})
const items = computed(() => results.value.slice(start.value, start.value + batch.value))

watch(compact, () => {
  page.value = 0
})
watch([query, batch], () => start.value = 0)
watch([() => props.selectedId, () => props.branch.group.id, () => props.scope], () => {
  content.value?.scrollTo({ top: 0 })
}, { flush: 'post' })
watch([() => props.branch.group.id, () => props.scope], () => {
  query.value = ''
  start.value = 0
  history.value = []
  preview.value = null
  page.value = 0
})
watch(() => props.selectedId, (id) => {
  preview.value = null

  if (!id)
    page.value = 0
})

function select(id: string | null) {
  playUiSound('select')

  if (id && !props.revealAll && !props.families.byId.get(id)?.isUnlocked) {
    preview.value = id

    return
  }

  preview.value = null

  if (!id)
    history.value = []
  else if (id !== props.selectedId)
    history.value.push({ id: props.selectedId, page: page.value })

  page.value = 0
  emit('select', id)
}
function chooseFirst(event: KeyboardEvent) {
  if (!items.value.length || event.isComposing)
    return

  if (event.target instanceof HTMLInputElement)
    event.target.blur()

  select(items.value[0]!.character.id)
}
function showDetails() {
  content.value?.querySelector('aside')?.scrollIntoView({ block: 'nearest' })
}
function back() {
  if (preview.value) {
    preview.value = null

    return
  }

  const last = history.value.pop()
  page.value = last?.page ?? 0
  emit('select', last?.id ?? null)
}
function move(direction: number) {
  preview.value = null
  tree.value?.goTo(page.value + direction)
}
function locate(index: number) {
  tree.value?.goTo(Math.floor(index / groupSize.value), graph.value.childIds[index])
  content.value?.scrollTo({ top: 0 })
}
function toggleFull() {
  if (expanded.value)
    dialog.value?.close()
  else
    dialog.value?.showModal()

  expanded.value = !expanded.value
}
function exitFull() {
  if (expanded.value)
    toggleFull()
}
function switchBranch(id: string) {
  playUiSound('select')
  emit('switchBranch', id)
}
</script>

<template>
  <section class="flex min-h-0 flex-1 flex-col overflow-hidden" :aria-label="`Ветвь «${branch.group.name}»`">
    <TreatiseBranchHeader
      :branch="branch"
      :show-totals="revealAll"
      :nav="nav"
      @back="emit('back')"
      @switch-branch="switchBranch"
    >
      <slot name="scope" />
    </TreatiseBranchHeader>
    <Teleport :to="stage ?? undefined" :disabled="!expanded || !stage">
      <div ref="content" class="tree-content min-h-0 flex-1 overflow-y-auto overscroll-contain p-2.5 sm:p-4">
        <div class="grid min-w-0 items-start gap-3 md:grid-cols-[minmax(0,1fr)_17.5rem]">
          <div class="min-w-0">
            <div class="mb-2 flex min-h-8 flex-wrap items-center gap-2 text-xs">
              <button
                v-if="selected"
                type="button"
                class="step"
                aria-label="Назад по древу"
                @click="back"
              >
                <span class="i-mdi-arrow-left" />
              </button>
              <button
                type="button"
                class="font-semibold text-amber-200 disabled:text-amber-50"
                aria-label="Обзор ветви"
                :disabled="!selected"
                @click="select(null)"
              >
                Обзор<span class="hidden sm:inline"> ветви</span>
              </button>
              <template v-if="family">
                <span class="i-mdi-chevron-right text-stone-500" />
                <strong class="text-xl text-amber-100">{{ family.char }}</strong>
                <span v-if="graph.childIds.length" class="text-stone-300">Сочетаний · {{ graph.childIds.length }}</span>
              </template>
              <span v-if="preview" class="i-mdi-lock-outline text-stone-400" aria-label="Скрытый знак" />
              <span v-else-if="!family" class="hidden text-stone-400 sm:inline">Примеры сочетаний</span>
              <div v-if="groupCount > 1" class="ml-auto flex items-center gap-2">
                <span class="hidden text-[11px] text-stone-400 lg:inline">Прокрутите схему</span>
                <button
                  type="button"
                  class="step"
                  aria-label="Предыдущие сочетания"
                  :disabled="!page"
                  @click="move(-1)"
                >
                  <span class="i-mdi-chevron-up" />
                </button>
                <span aria-live="polite" class="font-mono">{{ page * groupSize + 1 }}–{{ Math.min((page + 1) * groupSize, graph.childIds.length) }}</span>
                <button
                  type="button"
                  class="step"
                  aria-label="Следующие сочетания"
                  :disabled="page + 1 >= groupCount"
                  @click="move(1)"
                >
                  <span class="i-mdi-chevron-down" />
                </button>
              </div>
              <button v-else-if="scope !== 'all'" class="ml-auto text-amber-200 underline" @click="emit('clearFilter')">
                Все уровни
              </button>
            </div>

            <TreatiseTreeCanvas
              v-if="graph.nodes.length"
              ref="tree"
              v-model:current="page"
              :group-size="groupSize"
              :graph="graph"
              :reveal-all="revealAll"
              :selected-id="selected?.character.id ?? null"
              :expanded="expanded"
              @select="select"
              @expand="toggleFull"
            />
            <p v-else class="rounded-xl border border-amber-100/15 p-7 text-center text-sm text-stone-300">
              {{ scope === 'all' ? 'Изучите первый знак ветви, чтобы увидеть его связи.' : 'В этом разделе пока нет доступных знаков. Выберите другой уровень.' }}
            </p>
            <div class="my-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-stone-300" aria-label="Условные обозначения">
              <span class="inline-flex items-center gap-1.5"><i class="h-0.5 w-5 bg-amber-300" />состав</span>
              <span class="inline-flex items-center gap-1.5"><i class="w-5 border-t-2 border-dashed border-teal-300" />форма ключа</span>
              <span class="inline-flex items-center gap-1"><i class="i-mdi-source-branch text-amber-300" />все сочетания по нажатию</span>
              <span class="inline-flex items-center gap-1.5"><i class="size-3 rounded-sm border border-dashed border-amber-200/70" />гость</span>
              <span class="inline-flex items-center gap-1"><i class="size-2 rounded-full bg-emerald-400" />освоен</span>
              <span class="inline-flex items-center gap-1"><i class="size-2 rounded-full bg-amber-300" />повтор</span>
              <span class="inline-flex items-center gap-1"><i class="i-mdi-scroll text-red-400" />свиток</span>
              <button
                v-if="selected"
                type="button"
                class="ml-auto text-amber-200 underline md:hidden"
                @click="showDetails"
              >
                О знаке ↓
              </button>
            </div>

            <div v-if="families.entries.length" class="rounded-xl border border-amber-100/12 bg-black/20 p-2.5">
              <div class="mb-2 flex items-center gap-2">
                <input
                  v-model="query"
                  type="search"
                  class="min-w-0 flex-1 rounded-lg border border-amber-100/20 bg-black/25 px-2.5 py-2 text-xs"
                  placeholder="Знак, пиньинь или перевод"
                  aria-label="Найти знак в древе"
                  @keydown.enter="chooseFirst"
                  @keydown.esc.stop="query = ''"
                >
                <span v-if="results.length" class="font-mono text-[11px] text-stone-300">{{ start + 1 }}–{{ start + items.length }} / {{ results.length }}</span>
                <button
                  type="button"
                  class="step"
                  aria-label="Предыдущие знаки"
                  :disabled="!start"
                  @click="start -= batch"
                >
                  <span class="i-mdi-chevron-left" />
                </button>
                <button
                  type="button"
                  class="step"
                  aria-label="Следующие знаки"
                  :disabled="start + batch >= results.length"
                  @click="start += batch"
                >
                  <span class="i-mdi-chevron-right" />
                </button>
              </div>
              <div class="grid grid-cols-6 gap-1.5 xl:grid-cols-12">
                <button
                  v-for="{ character, count } in items"
                  :key="character.id"
                  type="button"
                  :aria-label="`Показать связи ${character.char} · ${character.translation}`"
                  :aria-pressed="family?.id === character.id"
                  class="flex min-h-12 flex-col items-center justify-center rounded-lg border border-amber-100/15 bg-[#302318] text-lg leading-tight text-amber-100 hover:border-amber-300/70 aria-pressed:border-amber-300 aria-pressed:bg-[#573718]"
                  @click="select(character.id)"
                >
                  {{ character.char }}
                  <small class="flex items-center font-mono text-[10px] text-amber-200/80"><span class="i-mdi-source-branch" />{{ count }}</small>
                </button>
              </div>
              <p v-if="!items.length" class="m-0 p-2 text-xs text-stone-300">
                В этом разделе совпадений нет.
              </p>
            </div>
          </div>
          <TreatiseNodeCard
            :node="selected"
            :graph="graph"
            :branch="branch"
            :branch-name-by-id="branchNameById"
            :reveal-all="revealAll"
            closable
            @select="select"
            @locate="locate"
            @close="preview ? back() : select(null)"
            @inspect="exitFull(); emit('inspect', $event)"
            @go-to-branch="(group, id) => emit('goToBranch', group, id)"
            @go-to-scrolls="exitFull(); emit('goToScrolls', $event)"
            @go-to-writing="exitFull(); emit('goToWriting')"
          />
        </div>
      </div>
    </Teleport>
    <dialog
      ref="dialog"
      class="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-[#18130e] p-0 text-amber-100 open:flex open:flex-col"
      :aria-label="`Древо связей «${branch.group.name}»`"
      @cancel.prevent="exitFull"
      @keydown.escape.stop
    >
      <KitCursor in-dialog />
      <header class="flex items-center justify-between border-b border-amber-100/15 px-4 py-2">
        <h3 class="m-0 font-semibold">
          {{ branch.group.name }}
        </h3>
        <button
          type="button"
          class="step"
          aria-label="Закрыть полный экран"
          @click="exitFull"
        >
          <span class="i-mdi-close" />
        </button>
      </header>
      <div ref="stage" class="flex min-h-0 flex-1 flex-col" />
    </dialog>
  </section>
</template>

<style scoped>
.tree-content {
  scrollbar-color: #916b41 #21180e;
}
@media (max-height: 540px) {
  .tree-content {
    container-type: size;
    padding-block: 4px;
  }
}
.step {
  display: inline-grid;
  place-items: center;
  min-height: 32px;
  min-width: 32px;
  border-radius: 8px;
  border: 1px solid #e6b96a52;
  background: #312418;
  color: #ffe2aa;
  font-size: 17px;
}
.step:disabled {
  opacity: 0.35;
}
.step:not(:disabled):hover {
  background: #624322;
}
</style>
