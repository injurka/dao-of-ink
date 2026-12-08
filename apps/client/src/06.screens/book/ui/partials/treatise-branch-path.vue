<script setup lang="ts">
import type { TreatiseBranchPathItem, TreatiseBranchState } from '../../model'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { getBranchIconClass } from '../../lib/branch-icons'

interface Props {
  items: readonly TreatiseBranchPathItem[]
}

defineProps<Props>()

const emit = defineEmits<{
  (event: 'select', groupId: string): void
}>()

const titleId = useId()

const stateLabels: Record<TreatiseBranchState, string> = {
  sealed: 'Запечатана',
  opening: 'Открывается',
  restored: 'Восстановлена',
}

function medalClass(item: TreatiseBranchPathItem): string {
  if (item.state === 'restored')
    return 'border-amber-300/75 bg-[#2a1f13] text-amber-100 shadow-[0_0_20px_rgba(245,158,11,0.3)]'

  if (item.state === 'opening')
    return 'border-amber-300/45 bg-[#221910] text-amber-200'

  return 'border-white/15 bg-[#191410] text-stone-500'
}

function describe(item: TreatiseBranchPathItem): string {
  const { branch } = item
  const due = branch.dueCount > 0 ? `, к повторению ${branch.dueCount}` : ''

  return `Открыть ветвь «${branch.group.name}». ${stateLabels[item.state]}: открыто ${branch.unlockedCount} из ${branch.totalCount}${due}`
}

function select(groupId: string) {
  playUiSound('select')
  emit('select', groupId)
}
</script>

<template>
  <section
    :aria-labelledby="titleId"
    class="rounded-2xl border border-amber-200/14 bg-black/26 p-3.5 sm:px-5 sm:py-5"
  >
    <div class="mb-3.5 flex flex-wrap items-baseline justify-between gap-2 sm:mb-5">
      <h3
        :id="titleId"
        class="m-0 text-xs font-semibold uppercase tracking-wider text-amber-200/90"
      >
        Ветви Трактата
      </h3>
      <span class="text-[11px] text-stone-400">
        Выберите ветвь, чтобы открыть древо знаков
      </span>
    </div>

    <!-- Desktop / Tablet: горизонтальный путь ветвей с линиями прогресса -->
    <ol
      class="treatise-path relative m-0 hidden list-none gap-3 p-0 sm:grid"
      :style="{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }"
    >
      <template
        v-for="(item, index) in items"
        :key="`link-${item.branch.group.id}`"
      >
        <span
          v-if="index < items.length - 1"
          class="treatise-path-link absolute h-0.5 rounded-full bg-white/10"
          :style="{
            left: `${((index + 0.5) / items.length) * 100}%`,
            width: `${100 / items.length}%`,
          }"
          aria-hidden="true"
        >
          <span
            class="block h-full rounded-full bg-gradient-to-r from-amber-500/75 to-amber-300 transition-all duration-500"
            :style="{ width: `${Math.round(item.linkProgress * 100)}%` }"
          />
        </span>
      </template>

      <li
        v-for="item in items"
        :key="item.branch.group.id"
        class="relative z-10 min-w-0"
      >
        <button
          type="button"
          class="group flex h-full w-full flex-col items-center rounded-2xl px-2 py-2 text-center transition-colors duration-200 hover:bg-amber-400/[0.07] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          :aria-label="describe(item)"
          :title="describe(item)"
          @click="select(item.branch.group.id)"
        >
          <span
            class="treatise-medal relative grid shrink-0 place-items-center rounded-full border-2 transition-transform duration-200 group-hover:scale-108 group-hover:border-amber-200/80"
            :class="medalClass(item)"
          >
            <svg
              class="absolute inset-0 -rotate-90"
              viewBox="0 0 36 36"
              aria-hidden="true"
            >
              <circle
                cx="18"
                cy="18"
                r="16"
                fill="none"
                stroke="currentColor"
                stroke-opacity="0.14"
                stroke-width="2"
              />
              <circle
                v-if="item.state !== 'sealed'"
                cx="18"
                cy="18"
                r="16"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                pathLength="100"
                stroke-dasharray="100"
                :stroke-dashoffset="100 - Math.round(item.branch.progress * 100)"
              />
            </svg>

            <span
              class="relative text-xl"
              :class="getBranchIconClass(item.branch.group.icon)"
              aria-hidden="true"
            />

            <span
              v-if="item.state === 'sealed'"
              class="absolute -bottom-0.5 -right-0.5 grid h-4.5 w-4.5 place-items-center rounded-full border border-white/15 bg-[#17120d] text-stone-400"
              aria-hidden="true"
            >
              <span class="i-mdi-lock text-[10px]" />
            </span>
            <span
              v-else-if="item.state === 'restored'"
              class="absolute -bottom-0.5 -right-0.5 grid h-4.5 w-4.5 place-items-center rounded-full border border-emerald-300/40 bg-[#17251c] text-emerald-300"
              aria-hidden="true"
            >
              <span class="i-mdi-check-bold text-[10px]" />
            </span>
            <span
              v-if="item.branch.dueCount > 0"
              class="absolute -right-1 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full border border-[#18130e] bg-amber-400 px-1 font-mono text-[9px] font-bold text-[#1c1309] shadow"
              aria-hidden="true"
            >
              {{ item.branch.dueCount }}
            </span>
          </span>

          <span
            class="mt-2.5 line-clamp-2 min-h-[2rem] text-xs font-medium leading-snug transition-colors"
            :class="item.state === 'sealed'
              ? 'text-stone-500 group-hover:text-stone-300'
              : 'text-stone-200 group-hover:text-amber-100'"
          >
            {{ item.branch.group.name }}
          </span>

          <span class="mt-1 inline-flex items-center gap-1 font-mono text-[11px]">
            <span :class="item.state === 'sealed' ? 'text-stone-500' : 'text-amber-300'">
              {{ item.branch.unlockedCount }}/{{ item.branch.totalCount }}
            </span>
            <span
              class="i-mdi-chevron-right text-xs text-stone-500 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-amber-200"
              aria-hidden="true"
            />
          </span>
        </button>
      </li>
    </ol>

    <!-- Mobile: вертикальный связанный путь ветвей -->
    <ol class="m-0 flex list-none flex-col gap-2 p-0 sm:hidden">
      <li
        v-for="(item, index) in items"
        :key="`mobile-${item.branch.group.id}`"
        class="relative"
      >
        <span
          v-if="index < items.length - 1"
          class="pointer-events-none absolute left-[1.6875rem] top-[3.1rem] z-0 h-[calc(100%-1.5rem)] w-0.5 rounded-full bg-white/10"
          aria-hidden="true"
        >
          <span
            class="block w-full rounded-full bg-gradient-to-b from-amber-500/75 to-amber-300"
            :style="{ height: `${Math.round(item.linkProgress * 100)}%` }"
          />
        </span>

        <button
          type="button"
          class="relative z-10 flex w-full items-center gap-3 rounded-xl border px-2.5 py-2 text-left transition-colors active:bg-amber-400/12"
          :class="item.state === 'restored'
            ? 'border-amber-300/35 bg-amber-500/[0.06]'
            : 'border-white/10 bg-black/30 hover:border-amber-200/30'"
          :aria-label="describe(item)"
          @click="select(item.branch.group.id)"
        >
          <span
            class="relative grid h-10 w-10 shrink-0 place-items-center rounded-full border-2"
            :class="medalClass(item)"
          >
            <svg
              class="absolute inset-0 -rotate-90"
              viewBox="0 0 36 36"
              aria-hidden="true"
            >
              <circle
                cx="18"
                cy="18"
                r="16"
                fill="none"
                stroke="currentColor"
                stroke-opacity="0.14"
                stroke-width="2"
              />
              <circle
                v-if="item.state !== 'sealed'"
                cx="18"
                cy="18"
                r="16"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                pathLength="100"
                stroke-dasharray="100"
                :stroke-dashoffset="100 - Math.round(item.branch.progress * 100)"
              />
            </svg>
            <span
              class="relative text-lg"
              :class="getBranchIconClass(item.branch.group.icon)"
              aria-hidden="true"
            />
            <span
              v-if="item.state === 'sealed'"
              class="absolute -bottom-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full border border-white/15 bg-[#17120d] text-stone-400"
              aria-hidden="true"
            >
              <span class="i-mdi-lock text-[9px]" />
            </span>
            <span
              v-else-if="item.state === 'restored'"
              class="absolute -bottom-0.5 -right-0.5 grid h-4 w-4 place-items-center rounded-full border border-emerald-300/40 bg-[#17251c] text-emerald-300"
              aria-hidden="true"
            >
              <span class="i-mdi-check-bold text-[9px]" />
            </span>
          </span>

          <span class="min-w-0 flex-1">
            <span class="flex items-center justify-between gap-2">
              <span
                class="truncate text-xs font-semibold"
                :class="item.state === 'sealed' ? 'text-stone-400' : 'text-amber-100'"
              >
                {{ item.branch.group.name }}
              </span>
              <span
                class="shrink-0 font-mono text-[11px] font-semibold"
                :class="item.state === 'sealed' ? 'text-stone-500' : 'text-amber-300'"
              >
                {{ item.branch.unlockedCount }}/{{ item.branch.totalCount }}
              </span>
            </span>

            <span class="mt-1.5 flex items-center gap-2">
              <span class="h-1 flex-1 overflow-hidden rounded-full bg-white/8">
                <span
                  class="block h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-300"
                  :style="{ width: `${Math.round(item.branch.progress * 100)}%` }"
                />
              </span>
              <span
                v-if="item.branch.dueCount > 0"
                class="inline-flex shrink-0 items-center gap-0.5 font-mono text-[10px] text-amber-300"
              >
                <span
                  class="i-mdi-brain text-[11px]"
                  aria-hidden="true"
                />
                {{ item.branch.dueCount }}
              </span>
            </span>
          </span>

          <span
            class="i-mdi-chevron-right shrink-0 text-base text-stone-500"
            aria-hidden="true"
          />
        </button>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.treatise-path {
  --treatise-medal: 3.35rem;
}

.treatise-medal {
  width: var(--treatise-medal);
  height: var(--treatise-medal);
}

.treatise-path-link {
  /* 0.5rem = верхний padding кнопки (py-2) */
  top: calc(0.5rem + var(--treatise-medal) / 2 - 1px);
}

@media (prefers-reduced-motion: reduce) {
  .treatise-medal {
    transition: none;
  }
}
</style>
