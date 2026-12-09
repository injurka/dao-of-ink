<script setup lang="ts">
import { formulas } from '@dao-of-ink/data'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import KitSpeakBtn from '~/01.kit/kit-speak-btn/ui/kit-speak-btn.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useAmuletStore } from '~/04.features/amulet/model/amulet.store'

const uiStore = useUiStore()
const amulet = useAmuletStore()

function openAmuletDesk() {
  playUiSound('select')
  uiStore.setScreen('amulet')
}
</script>

<template>
  <KitScrollbar variant="ink" class="min-h-0 flex-1">
    <div class="flex flex-col gap-5 p-4">
      <section v-if="amulet.ownedFormulas.length > 0" aria-label="Формулы амулетов">
        <h3 class="m-0 mb-2 text-xs font-semibold uppercase tracking-wider text-amber-200/85">
          Формулы амулетов
        </h3>

        <div class="grid grid-cols-1 gap-3 lg:grid-cols-3">
          <article
            v-for="formula in amulet.ownedFormulas"
            :key="formula.id"
            class="flex flex-col justify-between rounded-xl border border-amber-300/35 bg-amber-500/[0.06] p-3.5"
          >
            <div>
              <h4 class="m-0 text-xs font-semibold text-amber-100">
                {{ formula.title }}
              </h4>

              <div class="mt-2.5 flex flex-wrap items-center gap-1">
                <template v-for="(slot, idx) in formula.slots" :key="slot.index">
                  <span v-if="idx > 0" class="text-[10px] text-amber-300/70">→</span>
                  <span class="rounded-md border border-amber-300/25 bg-[#251b12] px-2 py-0.5 text-[10px] text-amber-100">
                    {{ slot.label }}
                  </span>
                </template>
              </div>
              <p class="m-0 mt-2 text-[11px] leading-relaxed text-stone-400">
                {{ formula.note }}
              </p>
            </div>

            <div class="mt-3 space-y-2">
              <div class="flex items-center justify-between gap-2 rounded-lg border border-white/8 bg-black/30 px-2.5 py-1.5">
                <div class="min-w-0">
                  <div class="flex items-center gap-1.5">
                    <span class="text-sm font-semibold text-amber-100">{{ formula.exampleChinese }}</span>
                    <span class="truncate font-mono text-[10px] text-amber-300/85">
                      {{ formatPinyin(formula.examplePinyin) }}
                    </span>
                  </div>
                  <div class="text-[10px] text-stone-400">
                    {{ formula.exampleTranslation }}
                  </div>
                </div>
                <KitSpeakBtn :text="formula.exampleChinese" size="xs" />
              </div>

              <button
                type="button"
                class="w-full rounded-lg border border-amber-300/35 bg-amber-400/14 px-2.5 py-1 text-[11px] font-medium text-amber-100 transition-colors hover:bg-amber-400/24"
                @click="openAmuletDesk"
              >
                Собрать амулет на столе
              </button>
            </div>
          </article>
        </div>
      </section>

      <!-- Parts of Speech Reference from formulas.json -->
      <section aria-label="Справочник частей речи китайского языка">
        <div class="mb-2 flex items-center justify-between gap-2">
          <h3 class="m-0 text-xs font-semibold uppercase tracking-wider text-amber-200/85">
            Справочник частей речи ({{ formulas.length }})
          </h3>
          <span class="text-[11px] text-stone-400">
            Нажмите на пример, чтобы услышать произношение
          </span>
        </div>

        <div class="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
          <article
            v-for="item in formulas"
            :key="item.id"
            class="flex flex-col justify-between rounded-xl border border-white/10 bg-white/[0.025] p-3"
          >
            <div>
              <div class="flex items-center justify-between gap-2">
                <div class="flex items-center gap-2">
                  <span
                    class="h-2.5 w-2.5 shrink-0 rounded-full"
                    :style="{ backgroundColor: item.color }"
                    aria-hidden="true"
                  />
                  <h4 class="m-0 text-xs font-semibold text-stone-100">
                    {{ item.name }}
                  </h4>
                </div>
                <span class="shrink-0 font-mono text-[11px] text-amber-200">
                  {{ item.chineseName }}
                </span>
              </div>

              <div class="mt-0.5 pl-4.5 font-mono text-[10px] text-amber-300/80">
                {{ formatPinyin(item.pinyin) }}
              </div>

              <p class="m-0 mt-1.5 text-[11px] leading-relaxed text-stone-400">
                {{ item.description }}
              </p>
            </div>

            <div class="mt-2.5 flex flex-wrap gap-1 border-t border-white/8 pt-2">
              <KitSpeakBtn
                v-for="example in item.exampleChars"
                :key="example"
                :text="example"
                :label="example"
                size="xs"
                :title="`Прослушать пример «${example}»`"
              />
            </div>
          </article>
        </div>
      </section>
    </div>
  </KitScrollbar>
</template>
