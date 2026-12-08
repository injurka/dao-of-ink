<script setup lang="ts">
import KitSpeakBtn from '~/01.kit/kit-speak-btn/ui/kit-speak-btn.vue'
import { getElementCenter, useVfx } from '~/01.kit/kit-vfx'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useAmuletStore } from '~/04.features/amulet/model/amulet.store'

defineProps<{
  isDragging: boolean
  isOverDropzone: boolean
}>()

const uiStore = useUiStore()
const amulet = useAmuletStore()
const vfx = useVfx()

const sealFlash = ref(false)
const sealTimer = ref<ReturnType<typeof setTimeout> | undefined>(undefined)

const slotCount = computed(() => amulet.maxSlots)
const slotIndices = computed(() => Array.from({ length: slotCount.value }, (_, index) => index))

watch(() => amulet.slots.length, (next, prev) => {
  if (uiStore.currentScreen !== 'game' || next <= prev)
    return

  const center = getElementCenter('[data-alchemy-dropzone]')

  if (center) {
    vfx.alchemyPlace({
      x: center.x,
      y: center.y,
      tone: 'gold',
      scale: 0.78,
    })
  }
})

function getSlotMeta(index: number) {
  return amulet.selectedFormula?.slots[index] ?? null
}

function getSlotDiagnostic(index: number) {
  return amulet.validation.slotDiagnostics.find(item => item.slotIndex === index) ?? null
}

function handleRemoveSlot(slotId: number) {
  amulet.removeSlot(slotId)
  playUiSound('remove')
}

function handleClear() {
  if (amulet.slots.length === 0)
    return

  amulet.clearScroll()
  playUiSound('remove')
}

async function handleSeal() {
  const crafted = await amulet.sealAmulet()

  if (!crafted) {
    playUiSound('remove')

    return
  }

  playUiSound('place')
  sealFlash.value = true
  clearTimeout(sealTimer.value)
  sealTimer.value = setTimeout(() => {
    sealFlash.value = false
  }, 750)
}

onBeforeUnmount(() => clearTimeout(sealTimer.value))
</script>

<template>
  <section
    aria-label="Стол создания амулетов"
    class="pointer-events-auto flex h-full w-full flex-col overflow-hidden rounded-2xl border border-amber-200/22 bg-[#161210]/88 shadow-[0_24px_60px_rgba(3,8,20,0.72)] backdrop-blur-md"
  >
    <!-- Vertical Amulet Ribbon Dropzone -->
    <div class="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-4 py-3">
      <div
        data-alchemy-dropzone
        class="amulet-ribbon relative flex w-full max-w-[18.5rem] flex-col items-center gap-2 rounded-xl border-[3px] bg-gradient-to-b from-[#f6e4bc] via-[#ecd39f] to-[#dfc083] px-4 py-4 text-[#361c0a] shadow-[0_18px_42px_rgba(0,0,0,0.6),inset_0_2px_0_rgba(255,250,235,0.7)] transition-all"
        :class="[
          isOverDropzone
            ? 'border-[#e09322] shadow-[0_0_28px_rgba(245,180,55,0.48),0_18px_42px_rgba(0,0,0,0.6)] scale-[1.015]'
            : amulet.validation.valid
              ? 'border-[#b93324] shadow-[0_0_26px_rgba(185,51,36,0.34),0_18px_42px_rgba(0,0,0,0.6)]'
              : isDragging
                ? 'border-[#9e662b]'
                : 'border-[#6b3c19]',
          sealFlash ? 'amulet-seal-flash' : '',
        ]"
      >
        <!-- Top Vermilion Seal Header -->
        <div class="flex w-full items-center justify-between border-b border-[#8e5a2b]/35 pb-1.5">
          <span class="inline-flex h-6 w-6 items-center justify-center rounded border border-[#5f2217] bg-[#b93324] text-xs font-bold text-[#fce8c0]">
            符
          </span>
          <span class="text-[11px] font-bold tracking-wide text-[#5a3011]">
            {{ amulet.selectedFormula ? amulet.selectedFormula.title : 'Чистый свиток · Мастерство ×2' }}
          </span>
          <span class="font-mono text-[10px] font-bold text-[#7c4c21]">
            {{ amulet.slots.length }}/{{ slotCount }}
          </span>
        </div>

        <!-- Vertical Slots -->
        <div class="flex w-full flex-col gap-2">
          <div
            v-for="idx in slotIndices"
            :key="idx"
            class="relative flex min-h-[3.3rem] items-center justify-between gap-2 rounded-lg border-2 px-2.5 py-1.5 transition-all"
            :class="[
              amulet.slots[idx]
                ? getSlotDiagnostic(idx)?.valid
                  ? 'border-[#4a7c41]/70 bg-[#fff7e3]/90'
                  : amulet.validation.valid
                    ? 'border-[#4a7c41]/70 bg-[#fff7e3]/90'
                    : 'border-[#b93324]/75 bg-[#fbe6df]/90'
                : 'border-dashed border-[#8d5d30]/55 bg-[#f9edd0]/55',
            ]"
          >
            <template v-if="amulet.slots[idx]">
              <button
                type="button"
                class="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                title="Нажмите, чтобы убрать табличку со свитка"
                @click="handleRemoveSlot(amulet.slots[idx].slotId)"
              >
                <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#7c4b22] bg-[#362213] text-xl font-bold text-[#fae7c2] shadow-sm">
                  {{ amulet.slots[idx].character.char }}
                </span>
                <div class="min-w-0 flex-1">
                  <div class="flex items-baseline gap-1.5">
                    <span class="shrink-0 font-mono text-[10px] text-[#7c4c21]">
                      {{ formatPinyin(amulet.slots[idx].character.pinyin) }}
                    </span>
                  </div>
                  <div v-if="getSlotMeta(idx)" class="truncate text-[10px] text-[#6d421e]">
                    {{ getSlotMeta(idx)?.label }}
                  </div>
                </div>
              </button>

              <span
                class="shrink-0 text-sm"
                :class="(getSlotDiagnostic(idx)?.valid || amulet.validation.valid)
                  ? 'i-mdi-check-circle text-[#3e7d34]'
                  : 'i-mdi-alert-circle text-[#b93324]'"
                aria-hidden="true"
              />
            </template>

            <template v-else>
              <div class="flex min-w-0 flex-1 items-center gap-2 text-[#734a25]">
                <span
                  class="text-base opacity-75"
                  :class="getSlotMeta(idx)?.icon ?? 'i-mdi-plus-box-outline'"
                  aria-hidden="true"
                />
                <span class="truncate text-[11px] font-semibold">
                  {{ getSlotMeta(idx)?.label ?? `Слот ${idx + 1}` }}
                </span>
              </div>
              <span class="shrink-0 font-mono text-[10px] font-bold opacity-50">
                {{ idx + 1 }}
              </span>
            </template>
          </div>
        </div>

        <!-- Assembled Phrase Preview + Audio Pronunciation -->
        <div
          v-if="amulet.validation.text"
          class="mt-0.5 flex w-full items-center justify-between gap-2 rounded-lg border border-[#8e5a2b]/45 bg-[#362010] px-2.5 py-1.5 text-[#fce8c0]"
        >
          <div class="min-w-0">
            <div class="flex items-baseline gap-1.5">
              <span class="text-base font-bold tracking-widest text-amber-100">
                {{ amulet.validation.text }}
              </span>
              <span class="truncate font-mono text-[10px] text-amber-300/90">
                {{ formatPinyin(amulet.validation.pinyin) }}
              </span>
            </div>
            <div class="truncate text-[10px] text-stone-300">
              {{ amulet.validation.translation }}
            </div>
          </div>

          <KitSpeakBtn
            :text="amulet.validation.text"
            size="xs"
            title="Прослушать собранную фразу на китайском"
          />
        </div>
      </div>
    </div>

    <!-- Action Footer -->
    <div class="grid shrink-0 grid-cols-[auto_1fr] gap-2 border-t border-white/8 bg-black/25 px-3.5 py-2.5">
      <button
        type="button"
        class="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#231c16] px-3.5 py-2 text-xs font-medium text-stone-200 transition-all hover:border-rose-400/40 hover:bg-rose-950/35 hover:text-rose-200 active:scale-95 disabled:pointer-events-none disabled:opacity-45"
        :disabled="amulet.slots.length === 0 || amulet.isSealing"
        @click="handleClear"
      >
        <span class="i-mdi-eraser text-base" aria-hidden="true" />
        <span>Очистить</span>
      </button>

      <button
        type="button"
        class="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-400/55 bg-gradient-to-b from-[#b93324]/85 to-[#842015]/85 px-4 py-2 text-sm font-semibold text-amber-50 shadow-[0_0_20px_rgba(185,51,36,0.28)] transition-all hover:brightness-110 active:scale-95 disabled:pointer-events-none disabled:opacity-40"
        :disabled="!amulet.validation.valid || amulet.isSealing"
        @click="handleSeal"
      >
        <span class="i-mdi-stamper text-base" aria-hidden="true" />
        <span>{{ amulet.isSealing ? 'Запечатываем…' : 'Запечатать амулет' }}</span>
      </button>
    </div>
  </section>
</template>

<style scoped>
.amulet-seal-flash {
  animation: amulet-bloom 0.7s cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes amulet-bloom {
  0% {
    transform: scale(1);
  }
  35% {
    transform: scale(1.03);
    box-shadow: 0 0 42px rgba(201, 64, 46, 0.7);
  }
  100% {
    transform: scale(1);
  }
}
</style>
