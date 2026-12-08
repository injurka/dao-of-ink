<script setup lang="ts">
import type { AlchemyMode } from '@dao-of-ink/domain'
import KitSpeakBtn from '~/01.kit/kit-speak-btn/ui/kit-speak-btn.vue'
import { getElementCenter, useVfx } from '~/01.kit/kit-vfx'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useAlchemyStore } from '~/04.features/alchemy/model/alchemy.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import DictionaryLink from '~/05.widgets/dictionary-link/ui/dictionary-link.vue'
import { alchemyGlyph } from '../lib/alchemy-formula'
import { useAlchemyRitual } from '../lib/use-alchemy-ritual'
import AlchemyAssemblyPlan from './alchemy-assembly-plan.vue'
import AlchemySynthesisSteps from './alchemy-synthesis-steps.vue'

interface Props {
  isDragging: boolean
  isOverDropzone: boolean
  docked?: boolean
  isDrawerOpen?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  docked: false,
  isDrawerOpen: false,
})
const emit = defineEmits<{
  fused: []
}>()
defineExpose({
  fuse: handleFuse,
  clear: handleClear,
  repeat: handleRepeat,
})

const uiStore = useUiStore()
const alchemy = useAlchemyStore()
const onboarding = useOnboardingStore()
const vfx = useVfx()
const { frame: ritualFrame, play: playRitual } = useAlchemyRitual(() => uiStore.currentScreen === 'game')

const isFusionBursting = ref(false)
const isRejectShaking = ref(false)
const burstTimer = ref<ReturnType<typeof setTimeout> | undefined>(undefined)
const rejectTimer = ref<ReturnType<typeof setTimeout> | undefined>(undefined)

const modeTabs: { id: AlchemyMode, label: string, icon: string, hint: string }[] = [
  { id: 'experiment', label: 'Эксперимент', icon: 'i-mdi-flask-outline', hint: 'Свободное скрещивание 2–8 знаков и поиск новых открытий' },
  { id: 'assembly', label: 'Сборка', icon: 'i-mdi-puzzle-outline', hint: 'Создавайте знаки по открытым рецептам' },
]

const isPlannedChain = computed(() => alchemy.isAssemblyPlanOnTable && alchemy.assemblyPlan?.isComposite)
const ringAccentColor = computed(() => props.isOverDropzone ? '#fbbf24' : '#9a7445')
const hasDockedStatus = computed(() =>
  props.docked && (Boolean(alchemy.lastOutcome) || (alchemy.mode === 'assembly' && Boolean(alchemy.assemblyPlan))))

const guidedGhostSlots = computed(() => {
  const plan = alchemy.assemblyPlan

  if (!plan?.feasible || alchemy.tableSlots.length > 0)
    return []

  return plan.ingredients.map((id, index) => ({
    key: `ghost-${id}-${index}`,
    char: alchemyGlyph(id),
  }))
})

const orbitalSlots = computed(() => {
  const items = ritualFrame.value?.slots ?? alchemy.tableSlots
  const count = items.length

  if (count === 0)
    return []

  const radiusPct = count <= 2 ? 33 : count <= 4 ? 35 : 37

  return items.map((slot, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / count
    const x = 50 + Math.cos(angle) * radiusPct
    const y = 50 + Math.sin(angle) * radiusPct

    return {
      slot,
      x,
      y,
    }
  })
})

const orbitalGhosts = computed(() => {
  const items = guidedGhostSlots.value
  const count = items.length

  if (count === 0)
    return []

  const radiusPct = count <= 2 ? 33 : count <= 4 ? 35 : 37

  return items.map((ghost, index) => {
    const angle = -Math.PI / 2 + (index * Math.PI * 2) / count

    return {
      ghost,
      x: 50 + Math.cos(angle) * radiusPct,
      y: 50 + Math.sin(angle) * radiusPct,
    }
  })
})

watch(() => alchemy.tableSlots.length, (next, prev) => {
  if (uiStore.currentScreen !== 'game' || next <= prev)
    return

  const center = getElementCenter('[data-alchemy-dropzone]')

  if (center) {
    vfx.alchemyPlace({
      x: center.x,
      y: center.y,
      tone: 'gold',
      scale: 0.88,
    })
  }
})

watch(() => alchemy.lastOutcome?.timestamp, (ts) => {
  if (!ts || uiStore.currentScreen !== 'game')
    return

  const outcome = alchemy.lastOutcome

  if (!outcome)
    return

  const center = getElementCenter('[data-alchemy-dropzone]')

  if (outcome.status === 'crafted' && outcome.result) {
    isFusionBursting.value = true
    clearTimeout(burstTimer.value)
    burstTimer.value = setTimeout(() => {
      isFusionBursting.value = false
    }, 900)

    if (center) {
      vfx.alchemyFusion({
        x: center.x,
        y: center.y,
        char: outcome.result.char,
        isDiscovery: outcome.isNewDiscovery,
        isComposite: outcome.isComposite,
        stepCount: outcome.steps?.length ?? 1,
      })
    }
  }
  else if (outcome.status === 'failed') {
    isRejectShaking.value = true
    clearTimeout(rejectTimer.value)
    rejectTimer.value = setTimeout(() => {
      isRejectShaking.value = false
    }, 420)

    if (center)
      vfx.alchemyReject({ x: center.x, y: center.y })
  }
})

function handleRemove(uid: string) {
  alchemy.removeFromTable(uid)
  playUiSound('remove')
}

function handleClear() {
  if (alchemy.tableSlots.length === 0)
    return

  const center = getElementCenter('[data-alchemy-dropzone]')

  if (center) {
    vfx.inkMist({
      x: center.x,
      y: center.y,
      radius: 68,
      tone: 'ink',
    })
  }

  alchemy.clearTable()
  playUiSound('remove')
}

async function handleFillGuided() {
  const plan = alchemy.assemblyPlan

  if (!plan?.feasible)
    return

  const filled = await alchemy.loadRecipeToTable(plan.target.id)
  playUiSound(filled ? 'place' : 'remove')
}

async function handleRepeat() {
  const ok = await alchemy.repeatLastCraft()
  playUiSound(ok ? 'place' : 'remove')
}

function dismissOutcome() {
  alchemy.lastOutcome = null
}

async function handleFuse() {
  const outcome = await alchemy.fuse(playRitual)

  if (outcome) {
    playUiSound(outcome.status === 'crafted' ? 'place' : 'remove')
    emit('fused')
  }
}

onBeforeUnmount(() => {
  clearTimeout(burstTimer.value)
  clearTimeout(rejectTimer.value)
})
</script>

<template>
  <section
    aria-label="Алхимический стол слияния"
    class="crucible-layout flex h-full min-h-0 w-full flex-col items-center justify-center"
    :class="{ 'is-docked': docked, 'is-drawer-open': isDrawerOpen }"
  >
    <!-- Altar Column -->
    <div class="crucible-altar-col relative flex min-h-0 min-w-0 w-full flex-1 flex-col items-center justify-center">
      <!-- Mode Tabs (desktop position above circle; hidden here on short landscape where they move into side panel) -->
      <div class="crucible-modes-top pointer-events-auto mb-4 flex w-full max-w-[440px] shrink-0 flex-col items-center">
        <div class="flex w-full gap-1 rounded-2xl border border-amber-200/18 bg-[#18130e]/90 p-1 shadow-lg backdrop-blur" role="tablist" aria-label="Режимы алхимии">
          <button
            v-for="tab in modeTabs"
            :key="tab.id"
            type="button"
            role="tab"
            :aria-selected="alchemy.mode === tab.id"
            class="flex min-w-0 flex-1 items-center justify-center gap-1 rounded-xl px-1 py-2 text-xs font-medium transition-all sm:px-2.5"
            :class="alchemy.mode === tab.id
              ? 'bg-gradient-to-b from-amber-400/22 to-amber-700/18 text-amber-100 shadow-[inset_0_1px_0_rgba(255,232,180,0.2)]'
              : 'text-stone-400 hover:text-stone-200'"
            :disabled="alchemy.isCrafting"
            @click="alchemy.setMode(tab.id)"
          >
            <span :class="tab.icon" class="text-sm" aria-hidden="true" />
            <span>{{ tab.label }}</span>
          </button>
        </div>
        <p class="m-0 mt-1.5 text-center text-[11px] text-stone-400">
          {{ modeTabs.find(t => t.id === alchemy.mode)?.hint }}
        </p>
      </div>

      <!-- Sacred Transmutation Desk & Circle (Dropzone) -->
      <div class="crucible-board grid min-h-0 w-full flex-1 place-items-center">
        <div
          data-alchemy-dropzone
          data-coach="alchemy-dropzone"
          class="crucible-frame pointer-events-auto relative flex aspect-square items-center justify-center rounded-full border-2 transition-[transform,border-color,box-shadow] duration-300"
          :class="[
            isRejectShaking
              ? 'crucible-reject border-rose-500/80 shadow-[0_0_40px_rgba(225,75,60,0.42)]'
              : isOverDropzone
                ? 'scale-[1.02] border-amber-300/80 shadow-[0_0_55px_rgba(251,191,36,0.38)]'
                : 'border-amber-800/60 shadow-[0_24px_60px_rgba(0,0,0,0.75)]',
          ]"
        >
          <!-- Aged Parchment Inner Altar -->
          <div class="crucible-parchment relative h-full w-full overflow-hidden rounded-full border border-amber-950/50 shadow-[inset_0_0_32px_rgba(72,37,15,0.34)]">
            <!-- SVG Sacred Geometry + Energy Filaments -->
            <svg viewBox="0 0 100 100" class="pointer-events-none absolute inset-0 h-full w-full">
              <circle
                cx="50"
                cy="50"
                r="46"
                fill="none"
                :stroke="ringAccentColor"
                stroke-width="0.6"
                stroke-dasharray="2.5 2"
                opacity="0.6"
                class="crucible-spin-slow"
              />

              <line
                x1="50"
                y1="5"
                x2="50"
                y2="95"
                stroke="#784820"
                stroke-width="0.3"
                stroke-dasharray="1.5 2.5"
                opacity="0.28"
              />
              <line
                x1="5"
                y1="50"
                x2="95"
                y2="50"
                stroke="#784820"
                stroke-width="0.3"
                stroke-dasharray="1.5 2.5"
                opacity="0.28"
              />

              <g v-if="orbitalSlots.length > 0">
                <line
                  v-for="item in orbitalSlots"
                  :key="`beam-${item.slot.uid}`"
                  :x1="item.x"
                  :y1="item.y"
                  x2="50"
                  y2="50"
                  :stroke="ringAccentColor"
                  :stroke-width="ritualFrame ? 1.4 : 0.85"
                  :stroke-dasharray="ritualFrame ? 'none' : '2 2'"
                  opacity="0.55"
                />
              </g>
            </svg>

            <!-- Fusion Burst Ring Overlay -->
            <div
              v-if="isFusionBursting"
              aria-hidden="true"
              class="fusion-burst pointer-events-none absolute inset-0 flex items-center justify-center"
            >
              <div class="h-24 w-24 rounded-full border-4 border-amber-400/90 bg-amber-300/20" />
            </div>

            <!-- Guided Ghost Slots -->
            <button
              v-for="item in orbitalGhosts"
              :key="item.ghost.key"
              type="button"
              class="crucible-ghost absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-xl border border-dashed border-amber-800/55 bg-amber-950/10 text-[#6e4621]/70 transition hover:border-amber-700 hover:bg-amber-900/15"
              :style="{ left: `${item.x}%`, top: `${item.y}%` }"
              :title="`Заполнить рецепт (${item.ghost.char})`"
              @click="handleFillGuided"
            >
              <span class="crucible-ghost-char leading-none">{{ item.ghost.char }}</span>
            </button>

            <!-- Placed Wooden Tablets -->
            <button
              v-for="item in orbitalSlots"
              :key="item.slot.uid"
              type="button"
              class="placed-tablet group absolute z-10 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-xl border border-amber-500/75 bg-gradient-to-b from-[#3a2617] to-[#23160d] text-[#f8ead0] shadow-[0_8px_20px_rgba(24,14,6,0.55)] transition-all hover:scale-105 hover:border-rose-400/80"
              :style="{ left: `${item.x}%`, top: `${item.y}%` }"
              :title="`${item.slot.char} (${formatPinyin(item.slot.pinyin)}) — нажмите, чтобы убрать`"
              :disabled="alchemy.isCrafting"
              @click="handleRemove(item.slot.uid)"
            >
              <span class="placed-tablet-char leading-none">{{ item.slot.char }}</span>
              <span class="placed-tablet-pinyin mt-0.5 text-amber-300/85">{{ formatPinyin(item.slot.pinyin) }}</span>
              <span
                class="i-mdi-close-circle pointer-events-none absolute -right-1.5 -top-1.5 text-sm text-rose-400 opacity-0 transition-opacity group-hover:opacity-100"
                aria-hidden="true"
              />
            </button>

            <!-- Central Seal Core -->
            <div
              class="crucible-core pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-2 text-center transition-all duration-300"
              :class="ritualFrame || isOverDropzone
                ? 'border-amber-600/80 bg-amber-500/18 text-[#422009]'
                : 'border-amber-900/35 bg-[#efe2c6]/75 text-[#694221]'"
            >
              <span v-if="ritualFrame" :key="ritualFrame.index" class="crucible-core-glyph ritual-glyph font-semibold leading-none">
                {{ ritualFrame.step.output.char }}
              </span>
              <template v-else-if="isOverDropzone">
                <span class="i-mdi-plus-circle-outline text-xl text-amber-800" aria-hidden="true" />
                <span class="mt-0.5 text-[10px] font-semibold">Поместить</span>
              </template>
              <template v-else-if="alchemy.tableSlots.length === 0">
                <span class="text-xl opacity-45">道</span>
                <span class="mt-0.5 text-[9px] font-medium opacity-75">2+ знака</span>
              </template>
              <template v-else>
                <span class="font-mono text-base font-semibold">{{ alchemy.tableSlots.length }}</span>
                <span class="text-[9px] font-medium opacity-80">
                  В круге
                </span>
              </template>
            </div>
          </div>
        </div>
      </div>

      <!-- Docked Mobile-Landscape Floating Outcome / Assembly Banner (zero layout jump) -->
      <Transition
        enter-active-class="transition-all duration-180 ease-out"
        enter-from-class="opacity-0 translate-y-1.5"
        leave-active-class="transition-all duration-140 ease-in"
        leave-to-class="opacity-0 translate-y-1.5"
      >
        <div
          v-if="hasDockedStatus"
          class="pointer-events-auto absolute inset-x-0 bottom-1 z-20 mx-auto w-full max-w-[23rem] px-1"
        >
          <div
            v-if="alchemy.lastOutcome"
            :key="alchemy.lastOutcome.timestamp"
            role="status"
            class="flex w-full items-center gap-2 rounded-xl border px-2.5 py-1.5 shadow-[0_12px_30px_rgba(0,0,0,0.72)] backdrop-blur-md"
            :class="alchemy.lastOutcome.status === 'crafted'
              ? 'border-amber-400/55 bg-[#201710]/96 text-amber-50'
              : 'border-rose-500/45 bg-rose-950/92 text-rose-100'"
          >
            <div v-if="alchemy.lastOutcome.status === 'crafted' && alchemy.lastOutcome.result" class="flex min-w-0 flex-1 items-center gap-2">
              <div class="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-amber-400/45 bg-black/35 text-xl text-amber-100">
                {{ alchemy.lastOutcome.result.char }}
                <span
                  v-if="alchemy.lastOutcome.isNewDiscovery"
                  class="absolute -right-1 -top-1 rounded bg-[#b93829] px-1 py-0.25 text-[7px] font-bold tracking-wider text-amber-50"
                >
                  NEW
                </span>
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5">
                  <span class="truncate text-xs font-semibold text-amber-100">
                    {{ alchemy.lastOutcome.result.translation }}
                  </span>
                  <span class="shrink-0 font-mono text-[10px] text-amber-200/90" lang="zh-Latn-pinyin">
                    {{ formatPinyin(alchemy.lastOutcome.result.pinyin) }}
                  </span>
                  <KitSpeakBtn :text="alchemy.lastOutcome.result.char" size="xs" />
                  <span class="ml-auto shrink-0 font-mono text-[10px] text-emerald-300">+1</span>
                </div>
                <AlchemySynthesisSteps v-if="alchemy.lastOutcome.steps" class="mt-0.5" :steps="alchemy.lastOutcome.steps" />
              </div>
              <button
                v-if="onboarding.step === 'write' && alchemy.lastOutcome.result.id === 'C-lin'"
                type="button"
                data-coach="go-to-writing"
                class="shrink-0 rounded-lg border border-amber-300/45 bg-amber-300/18 px-2 py-1 text-[10px] font-semibold text-amber-100 hover:bg-amber-300/28"
                @click="uiStore.setScreen('writing')"
              >
                Кисть →
              </button>
            </div>
            <div v-else class="flex min-w-0 flex-1 items-center gap-2">
              <span class="i-mdi-smoke-detector-variant-alert shrink-0 text-base text-rose-300" aria-hidden="true" />
              <p class="m-0 line-clamp-2 text-[11px] leading-snug">
                {{ alchemy.lastOutcome.message }}
              </p>
            </div>
            <button
              type="button"
              class="grid h-6 w-6 shrink-0 place-items-center rounded-lg text-stone-400 transition-colors hover:bg-white/10 hover:text-amber-100"
              aria-label="Скрыть уведомление"
              @click="dismissOutcome"
            >
              <span class="i-mdi-close text-xs" aria-hidden="true" />
            </button>
          </div>

          <AlchemyAssemblyPlan
            v-else-if="alchemy.mode === 'assembly'"
            :plan="alchemy.assemblyPlan"
            :is-on-table="alchemy.isAssemblyPlanOnTable"
            :disabled="alchemy.isCrafting"
            @fill="handleFillGuided"
          />
        </div>
      </Transition>
    </div>

    <!-- Controls & Fixed-Height Status Column (stacks below on desktop, sits beside circle on short landscape; omitted in docked mobile landscape where actions live in right panel footer) -->
    <div v-if="!docked" class="crucible-controls-col pointer-events-auto flex min-w-0 w-full max-w-[440px] shrink-0 flex-col">
      <!-- Mode Tabs (compact side position shown ONLY in short landscape) -->
      <div class="crucible-modes-side mb-2 hidden w-full gap-1 rounded-xl border border-amber-200/18 bg-[#18130e]/90 p-1 shadow-lg" role="tablist" aria-label="Режимы алхимии">
        <button
          v-for="tab in modeTabs"
          :key="`side-${tab.id}`"
          type="button"
          role="tab"
          :aria-selected="alchemy.mode === tab.id"
          class="flex min-w-0 flex-1 items-center justify-center gap-1 rounded-lg px-1 py-1.5 text-[11px] font-medium transition-all"
          :class="alchemy.mode === tab.id
            ? 'bg-gradient-to-b from-amber-400/22 to-amber-700/18 text-amber-100'
            : 'text-stone-400 hover:text-stone-200'"
          :disabled="alchemy.isCrafting"
          @click="alchemy.setMode(tab.id)"
        >
          <span :class="tab.icon" class="crucible-mode-icon text-xs" aria-hidden="true" />
          <span>{{ tab.label }}</span>
        </button>
      </div>

      <!-- Fixed-Height Status / Outcome Slot (NEVER shifts layout!) -->
      <div class="crucible-status-slot relative mt-4 h-[6rem] w-full shrink-0 overflow-y-auto">
        <Transition
          enter-active-class="transition-opacity duration-150 ease-out"
          enter-from-class="opacity-0"
          leave-active-class="transition-opacity duration-120 ease-in"
          leave-to-class="opacity-0"
          mode="out-in"
        >
          <div
            v-if="alchemy.lastOutcome"
            :key="alchemy.lastOutcome.timestamp"
            role="status"
            class="flex min-h-full w-full items-center rounded-xl border px-3 py-2 shadow-lg"
            :class="alchemy.lastOutcome.status === 'crafted'
              ? 'border-amber-400/45 bg-gradient-to-r from-[#241b12]/95 to-[#1a140f]/95 text-amber-50'
              : 'border-rose-500/35 bg-rose-950/45 text-rose-100'"
          >
            <div v-if="alchemy.lastOutcome.status === 'crafted' && alchemy.lastOutcome.result" class="flex min-w-0 w-full items-center gap-2.5">
              <div class="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-amber-400/45 bg-black/35 text-2xl text-amber-100">
                {{ alchemy.lastOutcome.result.char }}
                <span
                  v-if="alchemy.lastOutcome.isNewDiscovery"
                  class="absolute -right-1 -top-1 rounded bg-[#b93829] px-1 py-0.25 text-[8px] font-bold tracking-wider text-amber-50"
                >
                  NEW
                </span>
              </div>
              <div class="min-w-0 flex-1">
                <div class="flex items-center justify-between gap-2">
                  <div class="flex min-w-0 items-center gap-1.5">
                    <span class="truncate text-xs font-semibold text-amber-100">
                      {{ alchemy.lastOutcome.result.translation }}
                    </span>
                    <span class="shrink-0 font-mono text-[11px] text-amber-200/90" lang="zh-Latn-pinyin">
                      {{ formatPinyin(alchemy.lastOutcome.result.pinyin) }}
                    </span>
                    <KitSpeakBtn :text="alchemy.lastOutcome.result.char" size="xs" />
                  </div>
                  <span class="shrink-0 font-mono text-[10px] text-emerald-300">+1</span>
                </div>
                <AlchemySynthesisSteps v-if="alchemy.lastOutcome.steps" class="mt-0.5" :steps="alchemy.lastOutcome.steps" />
                <DictionaryLink :character-id="alchemy.lastOutcome.result.id" class="mt-1 text-amber-200" />
              </div>
              <button
                v-if="onboarding.step === 'write' && alchemy.lastOutcome.result.id === 'C-lin'"
                type="button"
                data-coach="go-to-writing"
                class="shrink-0 rounded-lg border border-amber-300/45 bg-amber-300/18 px-2.5 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-300/28"
                @click="uiStore.setScreen('writing')"
              >
                Написать кистью →
              </button>
            </div>
            <div v-else class="flex min-w-0 w-full items-center gap-2.5">
              <span class="i-mdi-smoke-detector-variant-alert shrink-0 text-lg text-rose-300" aria-hidden="true" />
              <p class="m-0 line-clamp-2 text-xs leading-snug">
                {{ alchemy.lastOutcome.message }}
              </p>
            </div>
          </div>

          <AlchemyAssemblyPlan
            v-else-if="alchemy.mode === 'assembly'"
            key="assembly"
            :plan="alchemy.assemblyPlan"
            :is-on-table="alchemy.isAssemblyPlanOnTable"
            :disabled="alchemy.isCrafting"
            @fill="handleFillGuided"
          />

          <p
            v-else
            key="experiment"
            class="m-0 flex min-h-full items-center rounded-xl border border-white/8 bg-[#18130e]/75 px-3.5 py-2 text-xs leading-snug text-stone-300"
          >
            Положите в круг от 2 до 8 табличек и нажмите «Соединить».
          </p>
        </Transition>
      </div>

      <!-- Action Bar -->
      <div class="crucible-actions mt-3 flex w-full items-center justify-between gap-2">
        <div class="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/10 bg-[#1c1712]/90 px-3 py-2 text-xs font-medium text-stone-200 transition hover:border-rose-400/40 hover:bg-rose-950/35 hover:text-rose-200 active:scale-95 disabled:pointer-events-none disabled:opacity-35"
            :disabled="alchemy.tableSlots.length === 0 || alchemy.isCrafting"
            aria-label="Очистить"
            title="Очистить стол"
            @click="handleClear"
          >
            <span class="i-mdi-broom text-base" aria-hidden="true" />
            <span class="crucible-clear-label">Очистить</span>
          </button>

          <button
            v-if="alchemy.lastCraftedIngredients.length >= 2 && alchemy.tableSlots.length === 0"
            type="button"
            class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/10 bg-[#1c1712]/90 px-2.5 py-2 text-xs font-medium text-amber-200/90 transition hover:border-amber-300/40 hover:bg-[#2a2016] active:scale-95"
            :disabled="alchemy.isCrafting"
            aria-label="Повторить"
            @click="handleRepeat"
          >
            <span class="i-mdi-replay text-base" aria-hidden="true" />
            <span class="crucible-repeat-label hidden lg:inline">Повторить</span>
          </button>
        </div>

        <button
          type="button"
          data-coach="alchemy-fuse"
          class="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-4 py-2 text-sm font-semibold transition-all active:scale-95 disabled:pointer-events-none disabled:opacity-35 sm:px-5 sm:py-2.5 border-amber-400/55 bg-gradient-to-b from-amber-500/28 to-amber-700/22 text-amber-100 shadow-[0_0_24px_rgba(245,158,11,0.2)] hover:border-amber-300/85 hover:from-amber-500/38 hover:to-amber-600/30"
          :disabled="alchemy.tableSlots.length < 2 || alchemy.isCrafting"
          :aria-label="isPlannedChain && !alchemy.isCrafting ? 'Соединить за один ритуал' : undefined"
          @click="handleFuse"
        >
          <span
            class="text-base"
            :class="alchemy.isCrafting ? 'i-mdi-loading animate-spin' : 'i-mdi-creation'"
            aria-hidden="true"
          />
          <span v-if="alchemy.isCrafting">Слияние…</span>
          <span v-else>Соединить<span v-if="isPlannedChain" class="crucible-fuse-detail"> за один ритуал</span></span>
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.crucible-controls-col {
  container: crucible-controls / inline-size;
}

.crucible-board {
  container-type: size;
  max-width: 24rem;
  max-height: 24rem;
}

.crucible-frame {
  width: min(100cqw, 100cqh);
  height: min(100cqw, 100cqh);
  padding: clamp(0.35rem, min(3.5cqw, 3.5cqh), 0.875rem);
  background: radial-gradient(circle at 50% 45%, #372518 0%, #22160e 72%, #150e09 100%);
}

.crucible-parchment {
  background: radial-gradient(circle at 48% 44%, #f5ebd4 0%, #e5d2ae 68%, #cfb589 100%);
}

.placed-tablet {
  width: min(18cqw, 18cqh, 3.5rem);
  height: min(18cqw, 18cqh, 3.5rem);
  animation: tablet-pop 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.crucible-reject {
  animation: crucible-shudder 0.38s cubic-bezier(0.36, 0.07, 0.19, 0.97);
}

.placed-tablet-char {
  font-size: clamp(0.75rem, min(8cqw, 8cqh), 1.5rem);
}

.placed-tablet-pinyin {
  font-size: 9px;
}

.crucible-ghost {
  width: min(16cqw, 16cqh, 3rem);
  height: min(16cqw, 16cqh, 3rem);
}

.crucible-ghost-char {
  font-size: clamp(0.75rem, min(7cqw, 7cqh), 1.25rem);
}

.crucible-core {
  width: min(30cqw, 30cqh, 6rem);
  height: min(30cqw, 30cqh, 6rem);
}

.crucible-core-glyph {
  font-size: clamp(1.05rem, min(11cqw, 11cqh), 2.25rem);
}

.ritual-glyph {
  animation: tablet-pop 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.crucible-spin-slow {
  transform-origin: 50px 50px;
  animation: crucible-rotate 42s linear infinite;
}

.fusion-burst > div {
  animation: fusion-expand 0.85s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

@container crucible-controls (max-width: 22rem) {
  .crucible-repeat-label,
  .crucible-fuse-detail {
    display: none;
  }
}

@container crucible-controls (max-width: 15rem) {
  .crucible-clear-label {
    display: none;
  }
}

@media (max-height: 540px) {
  .crucible-status-slot {
    margin-top: 0.25rem;
    height: 4.5rem;
  }

  .crucible-actions {
    margin-top: 0.5rem;
  }

  .crucible-actions button {
    min-height: 2.4rem;
    padding: 0.35rem 0.6rem;
    font-size: 0.72rem;
    white-space: nowrap;
  }

  .crucible-repeat-label,
  .crucible-mode-icon {
    display: none;
  }
}

@media (max-height: 540px) and (min-width: 560px) {
  .crucible-layout {
    flex-direction: row;
    gap: clamp(0.625rem, 1.8vw, 1.25rem);
  }

  .crucible-altar-col {
    height: 100%;
  }

  .crucible-modes-top {
    display: none;
  }

  .crucible-modes-side {
    display: flex;
  }

  .crucible-controls-col {
    width: 46%;
    max-width: 18rem;
  }

  .crucible-status-slot {
    margin-top: 0;
  }

  .crucible-layout.is-docked,
  .crucible-layout.is-drawer-open {
    flex-direction: column;
    gap: 0.45rem;
  }

  .crucible-layout.is-docked .crucible-altar-col,
  .crucible-layout.is-drawer-open .crucible-altar-col {
    height: auto;
  }

  .crucible-layout.is-docked .crucible-modes-side,
  .crucible-layout.is-docked .crucible-status-slot,
  .crucible-layout.is-drawer-open .crucible-modes-side,
  .crucible-layout.is-drawer-open .crucible-status-slot {
    display: none;
  }

  .crucible-layout.is-docked .crucible-controls-col,
  .crucible-layout.is-drawer-open .crucible-controls-col {
    width: 100%;
    max-width: 20rem;
  }

  .crucible-layout.is-docked .crucible-actions,
  .crucible-layout.is-drawer-open .crucible-actions {
    margin-top: 0;
    justify-content: center;
    gap: 0.5rem;
  }

  .crucible-layout.is-docked .crucible-actions button {
    min-height: 2.15rem;
    padding: 0.3rem 0.75rem;
  }
}

@keyframes crucible-rotate {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@keyframes fusion-expand {
  0% {
    transform: scale(0.45);
    opacity: 0.95;
  }
  100% {
    transform: scale(3.4);
    opacity: 0;
  }
}

@keyframes tablet-pop {
  0% {
    transform: scale(0.65);
    opacity: 0;
  }
  100% {
    transform: scale(1);
    opacity: 1;
  }
}

@keyframes crucible-shudder {
  0%,
  100% {
    transform: translateX(0);
  }
  20% {
    transform: translateX(-7px);
  }
  45% {
    transform: translateX(6px);
  }
  70% {
    transform: translateX(-4px);
  }
  85% {
    transform: translateX(2px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .crucible-spin-slow,
  .fusion-burst > div,
  .placed-tablet,
  .ritual-glyph,
  .crucible-reject {
    animation: none;
  }
}
</style>
