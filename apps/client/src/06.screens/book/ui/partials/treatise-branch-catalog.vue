<script setup lang="ts">
import type { TreatiseBranchProgress } from '@dao-of-ink/domain'
import type { TreatiseBranchNav } from '../../model'
import { useResizeObserver } from '@vueuse/core'
import KitSelect from '~/01.kit/kit-select/ui/kit-select.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { matchCharacterSearch } from '~/02.shared/lib/match-character-search'
import { extraSignsOption, hskLevelOptions } from '../../model/hsk-level-options'
import TreatiseBranchHeader from './treatise-branch-header.vue'

interface Props {
  branch: TreatiseBranchProgress
  nav: TreatiseBranchNav
  /** После кампании архив показывает и закрытые знаки. */
  revealAll?: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{
  back: []
  switchBranch: [groupId: string]
  showTree: [level: string]
  inspect: [characterId: string]
}>()

const list = useTemplateRef<HTMLElement>('list')
const grid = useTemplateRef<HTMLElement>('grid')
const pageSize = ref(24)
const query = ref('')
const chapter = ref('all')
const progressFilter = ref(props.revealAll ? 'all' : 'open')
const chapterOptions = [{ value: 'all', label: 'Все главы' }, ...hskLevelOptions, extraSignsOption]
const page = ref(0)
const progressOptions = computed(() => props.revealAll
  ? [
      { value: 'all', label: 'Все знаки ветви' },
      { value: 'open', label: 'Открытые' },
      { value: 'locked', label: 'Закрытые' },
    ]
  : [{ value: 'open', label: 'Открытые' }])

const filtered = computed(() => {
  const term = query.value.trim().toLowerCase()
  const matches = matchCharacterSearch(term, { includeTranslation: true })
  const slots = props.branch.slots.filter(({ character, isUnlocked }) => {
    if (chapter.value !== 'all' && chapter.value !== String(character.hskLevel || 'extra'))
      return false

    if (term && !props.revealAll && !isUnlocked)
      return false

    if (progressFilter.value !== 'all' && isUnlocked !== (progressFilter.value === 'open'))
      return false

    return matches(character) || character.translation.toLowerCase().includes(term)
  })

  return slots.sort((a, b) => Number(b.isUnlocked) - Number(a.isUnlocked))
})
const lastPage = computed(() => Math.max(0, Math.ceil(filtered.value.length / pageSize.value) - 1))
const start = computed(() => page.value * pageSize.value)
const visible = computed(() => filtered.value.slice(start.value, start.value + pageSize.value))

watch(() => props.revealAll, (reveal) => {
  progressFilter.value = reveal ? 'all' : 'open'
}, { immediate: true })
watch([query, chapter, progressFilter, () => props.branch.group.id], () => changePage(0))
watch(lastPage, (index) => {
  if (page.value > index)
    changePage(index)
})
watch(() => visible.value.length > 0, (hasItems) => {
  if (hasItems)
    void nextTick(syncPageSize)
})

function changePage(index: number) {
  page.value = index
  list.value?.scrollTo(0, 0)
}
function syncPageSize() {
  if (!list.value || !grid.value || list.value.clientHeight <= 0 || list.value.clientWidth <= 0)
    return

  const firstItem = grid.value.firstElementChild as HTMLElement | null

  if (!firstItem)
    return

  const style = getComputedStyle(grid.value)
  const columns = Math.max(1, style.gridTemplateColumns.split(' ').filter(Boolean).length)
  const rowGap = Number.parseFloat(style.rowGap) || 0
  const paddingTop = Number.parseFloat(style.paddingTop) || 0
  const paddingBottom = Number.parseFloat(style.paddingBottom) || 0
  const itemHeight = firstItem.getBoundingClientRect().height

  if (itemHeight <= 0)
    return

  const availableHeight = list.value.clientHeight - paddingTop - paddingBottom
  const rows = Math.max(1, Math.floor((availableHeight + rowGap) / (itemHeight + rowGap)))
  const nextPageSize = columns * rows

  if (nextPageSize !== pageSize.value) {
    const currentStart = page.value * pageSize.value

    pageSize.value = nextPageSize
    page.value = Math.floor(currentStart / nextPageSize)
  }
}

useResizeObserver(list, syncPageSize)
</script>

<template>
  <section class="flex min-h-0 flex-1 flex-col overflow-hidden" :aria-label="`Ветвь «${branch.group.name}»`">
    <TreatiseBranchHeader
      :branch="branch"
      :nav="nav"
      :show-totals="revealAll"
      @back="emit('back')"
      @switch-branch="emit('switchBranch', $event)"
    >
      <button
        type="button"
        class="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-amber-300/30 bg-amber-300/10 px-2.5 py-1.5 text-xs text-amber-100 hover:bg-amber-300/20"
        @click="emit('showTree', chapter)"
      >
        <span class="i-mdi-file-tree-outline text-sm" aria-hidden="true" />
        Древо связей
      </button>
    </TreatiseBranchHeader>

    <div class="mx-auto flex w-full max-w-[68rem] shrink-0 flex-wrap items-center gap-2 px-3 py-2.5 sm:px-5">
      <input
        v-model="query"
        type="search"
        :placeholder="revealAll ? 'Знак, пиньинь или перевод' : 'Поиск по открытым знакам'"
        aria-label="Поиск по знакам ветви"
        class="min-w-[10rem] flex-1 rounded-lg border border-amber-200/20 bg-black/30 px-2.5 py-1.5 text-xs text-stone-100"
      >
      <KitSelect v-model="chapter" label="Глава знаков ветви" :options="chapterOptions" />
      <KitSelect v-model="progressFilter" label="Состояние знаков ветви" :options="progressOptions" />
    </div>

    <div ref="list" class="min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-color:#a68150_#22190f]">
      <ul
        v-if="visible.length"
        ref="grid"
        aria-label="Знаки ветви"
        class="mx-auto grid max-w-[68rem] list-none grid-cols-[repeat(auto-fill,minmax(13rem,1fr))] gap-2 px-3 pb-3 sm:gap-2.5 sm:px-5 sm:pb-4"
      >
        <li v-for="slot in visible" :key="slot.character.id" class="min-w-0">
          <button
            type="button"
            :data-branch-sign="slot.character.id"
            :aria-label="slot.isUnlocked || revealAll ? slot.character.translation : undefined"
            class="flex w-full min-w-0 items-center gap-2.5 rounded-lg border bg-[#231a13] px-2.5 py-2 text-left hover:border-amber-300/50 focus-visible:outline-2 focus-visible:outline-amber-300"
            :class="slot.isUnlocked ? 'border-amber-200/20' : 'border-white/10'"
            @click="emit('inspect', slot.character.id)"
          >
            <span lang="zh-Hans" class="grid size-10 shrink-0 place-items-center rounded-lg border text-xl" :class="slot.isUnlocked ? 'border-amber-200/30 bg-[#382817] text-amber-100' : 'border-white/10 bg-black/30 text-stone-400'">
              {{ slot.isUnlocked || revealAll ? slot.character.char : '？' }}
            </span>
            <span class="min-w-0 flex-1">
              <span v-if="slot.isUnlocked || revealAll" class="block truncate text-xs text-amber-100" lang="zh-Latn-pinyin">{{ formatPinyin(slot.character.pinyin) }}</span>
              <span class="block truncate text-[11px] text-stone-300">{{ slot.isUnlocked || revealAll ? slot.character.translation : 'Неизвестный знак' }}</span>
              <span class="block truncate text-[10px]" :class="slot.isMastered ? 'text-emerald-300' : 'text-stone-400'">
                {{ slot.isMastered ? 'Освоен' : slot.isUnlocked ? 'Открыт' : 'Закрыт' }}
              </span>
            </span>
          </button>
        </li>
      </ul>
      <p v-else class="m-0 p-6 text-center text-sm text-stone-400">
        По этому фильтру знаков нет.
      </p>
    </div>

    <nav v-if="filtered.length" aria-label="Страницы знаков ветви" class="flex shrink-0 items-center justify-between gap-2 border-t border-white/8 bg-black/20 px-3 py-2 text-xs text-stone-300 sm:px-5">
      <span role="status" class="font-mono">
        {{ visible.length ? start + 1 : 0 }}–{{ start + visible.length }} из {{ filtered.length }}
      </span>
      <div v-if="lastPage > 0" class="flex items-center gap-1.5">
        <button
          type="button"
          class="rounded-lg border border-white/12 px-2 py-1 enabled:hover:border-amber-300/50 disabled:opacity-40"
          :disabled="page === 0"
          @click="changePage(page - 1)"
        >
          Назад
        </button>
        <span class="font-mono">{{ page + 1 }}/{{ lastPage + 1 }}</span>
        <button
          type="button"
          class="rounded-lg border border-white/12 px-2 py-1 enabled:hover:border-amber-300/50 disabled:opacity-40"
          :disabled="page === lastPage"
          @click="changePage(page + 1)"
        >
          Вперёд
        </button>
      </div>
    </nav>
  </section>
</template>
