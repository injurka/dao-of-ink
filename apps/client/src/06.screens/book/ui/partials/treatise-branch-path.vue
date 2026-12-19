<script setup lang="ts">
import type { TreatiseBranchPathItem, TreatiseBranchState } from '../../model'
import { signsLabel } from '~/02.shared/lib/signs-label'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { getBranchIconClass } from '../../lib/branch-icons'

interface Props {
  items: readonly TreatiseBranchPathItem[]
  /** Показывать полный размер ветви; до архива — только открытые знаки. */
  showTotals?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  showTotals: true,
})

const emit = defineEmits<{
  (event: 'select', groupId: string): void
}>()

const titleId = useId()

const stateLabels: Record<TreatiseBranchState, string> = {
  sealed: 'Запечатана',
  opening: 'Открывается',
  restored: 'Восстановлена',
}

const sealClasses: Record<TreatiseBranchState, string> = {
  sealed: 'border-stone-500/35 text-stone-400',
  opening: 'border-amber-200/30 text-amber-200',
  restored: 'border-emerald-200/40 text-emerald-200',
}

function describe(item: TreatiseBranchPathItem): string {
  const { branch } = item
  const due = branch.dueCount > 0 ? `, к повторению ${branch.dueCount}` : ''

  const opened = props.showTotals ? `${branch.unlockedCount} из ${branch.totalCount}` : signsLabel(branch.unlockedCount)

  return `Открыть ветвь «${branch.group.name}». ${stateLabels[item.state]}: открыто ${opened}${due}`
}

function select(groupId: string) {
  playUiSound('select')
  emit('select', groupId)
}
</script>

<template>
  <section
    :aria-labelledby="titleId"
    class="branch-landscape relative isolate rounded-2xl border border-amber-200/18 bg-[radial-gradient(ellipse_at_50%_0%,#3b2b1d,#1c1510_78%)] p-3 sm:p-5 lg:px-7 lg:py-6"
  >
    <header class="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-1 md:mb-5">
      <h3 :id="titleId" class="m-0 text-base font-semibold tracking-wide text-amber-100 sm:text-lg">
        Ветви Трактата
      </h3>
      <p class="m-0 text-xs text-stone-400">
        Выберите ветвь, чтобы открыть древо знаков
      </p>
    </header>

    <ol
      class="treatise-path m-0 grid list-none gap-1 p-0 md:gap-3"
      :style="{ '--branch-count': items.length }"
    >
      <li
        v-for="item in items"
        :key="item.branch.group.id"
        class="treatise-branch relative min-w-0"
      >
        <span
          class="treatise-path-link pointer-events-none absolute hidden h-px bg-amber-100/20 md:block"
          aria-hidden="true"
        >
          <span
            class="block h-full bg-amber-200/65"
            :style="{ width: `${item.linkProgress * 100}%` }"
          />
        </span>

        <button
          type="button"
          class="group relative grid h-full w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-amber-100/7 focus-visible:outline-2 focus-visible:outline-amber-200 md:flex md:flex-col md:gap-0 md:px-1 md:text-center"
          :aria-label="describe(item)"
          :data-coach="item.branch.group.id === 'TG-nature' ? 'book-nature' : undefined"
          @click="select(item.branch.group.id)"
        >
          <span
            class="relative row-span-2 grid size-10 shrink-0 place-items-center rounded-full border bg-[#211910] shadow-[inset_0_0_14px_rgba(237,186,112,0.07)] group-hover:bg-[#312415] md:size-16"
            :class="sealClasses[item.state]"
          >
            <svg class="absolute inset-0 -rotate-90" viewBox="0 0 40 40" aria-hidden="true">
              <circle
                cx="20"
                cy="20"
                r="17.5"
                fill="none"
                stroke="currentColor"
                stroke-opacity="0.14"
              />
              <circle
                v-if="item.state !== 'sealed'"
                cx="20"
                cy="20"
                r="17.5"
                fill="none"
                stroke="currentColor"
                stroke-linecap="round"
                pathLength="100"
                stroke-dasharray="100"
                :stroke-dashoffset="100 - item.branch.progress * 100"
              />
            </svg>

            <span class="relative text-lg md:text-[1.65rem]" :class="getBranchIconClass(item.branch.group.icon)" aria-hidden="true" />

            <span
              v-if="item.state !== 'opening'"
              class="absolute bottom-0 right-0 grid size-4 place-items-center rounded-full border border-current/30 bg-[#211910] text-[9px]"
              aria-hidden="true"
            >
              <span :class="item.state === 'sealed' ? 'i-mdi-lock' : 'i-mdi-check-bold'" />
            </span>
          </span>

          <span class="col-start-2 text-xs font-semibold leading-snug text-stone-200 group-hover:text-amber-100 md:mt-3 md:grid md:min-h-8 md:place-items-center">
            {{ item.branch.group.name }}
          </span>

          <span class="col-start-2 row-start-2 inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[11px] leading-none text-stone-400 md:mt-2 md:justify-center">
            <span v-if="showTotals" aria-hidden="true">
              <span class="text-amber-100/85">{{ item.branch.unlockedCount }}</span>/{{ item.branch.totalCount }}
            </span>
            <span v-else aria-hidden="true">
              {{ signsLabel(item.branch.unlockedCount) }}
            </span>
            <span
              v-if="item.branch.dueCount > 0"
              class="inline-flex items-center gap-0.75 rounded-full bg-amber-200/10 px-1.5 py-0.75 text-[10px] text-amber-200/85"
              aria-hidden="true"
            >
              <span class="i-mdi-brain" />
              {{ item.branch.dueCount }}
            </span>
          </span>

          <span class="i-mdi-chevron-right col-start-3 row-span-2 row-start-1 text-stone-400 group-hover:text-amber-200 md:hidden" aria-hidden="true" />
        </button>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.branch-landscape::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  border-radius: inherit;
  background: url('../../assets/mountains.svg') center bottom / 100% auto no-repeat;
  opacity: 0.25;
  z-index: -1;
}

.treatise-branch button > span:first-child {
  transition:
    box-shadow 0.25s,
    border-color 0.25s;
}
.treatise-branch button:is(:hover, :focus-visible) > span:first-child {
  border-color: currentColor;
  box-shadow:
    inset 0 0 16px #f7ae4240,
    0 0 22px #ffc66336;
}

@media (max-width: 48rem) {
  .branch-landscape::before {
    background-position: right bottom;
    background-size: auto 65%;
    mask-image: linear-gradient(90deg, transparent 10%, #000 90%);
    opacity: 0.32;
  }
}

@media (min-width: 48rem) {
  .treatise-path {
    grid-template-columns: repeat(var(--branch-count), minmax(0, 1fr));
  }

  .treatise-path-link {
    top: 2.5rem;
    left: 50%;
    width: calc(100% + 0.75rem);
  }
}

.treatise-branch:last-child .treatise-path-link {
  display: none;
}
</style>
