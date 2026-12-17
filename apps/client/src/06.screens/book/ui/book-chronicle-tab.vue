<script setup lang="ts">
import type { CustomerStudyLineData } from '@dao-of-ink/data'
import type { CampaignChronicle } from '@dao-of-ink/domain'
import type { StudyLesson } from '~/05.widgets/study-lesson/model/study-lesson'
import { allCharacters } from '@dao-of-ink/data'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import KitSpeakBtn from '~/01.kit/kit-speak-btn/ui/kit-speak-btn.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import StudyLessonButton from '~/05.widgets/study-lesson/ui/study-lesson-button.vue'
import { dictionaryCharactersByGlyph } from '../lib/dictionary-characters'

interface Props {
  chronicle: CampaignChronicle
}

defineProps<Props>()

const emit = defineEmits<{
  (event: 'inspectCharacter', characterId: string): void
  (event: 'goToShop'): void
}>()

const characterIdByGlyph = new Map(allCharacters.map(character => [character.char, character.id]))

function inspectGlyph(char: string) {
  const id = characterIdByGlyph.get(char)

  if (!id)
    return

  playUiSound('select')
  emit('inspectCharacter', id)
}

function goToShopCounter() {
  playUiSound('select')
  emit('goToShop')
}
function sceneLesson(title: string, line: CustomerStudyLineData): StudyLesson {
  const parts = [...new Set(line.target)].flatMap((glyph) => {
    const character = dictionaryCharactersByGlyph.get(glyph)

    return character ? [[glyph, character.translation] as const] : []
  })

  return {
    title,
    category: 'Фраза из Летописи',
    featured: { ...line, note: `Надпись, которую вы собирали для этой встречи — «${line.target}».`, parts },
  }
}
</script>

<template>
  <KitScrollbar variant="ink" class="min-h-0 flex-1">
    <div class="flex flex-col gap-5 p-4">
      <header class="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/20 bg-black/25 px-3.5 py-2.5">
        <div>
          <h3 class="m-0 text-xs font-semibold uppercase tracking-wider text-amber-200/90">
            Дорога через перевал
          </h3>
          <p class="m-0 mt-0.5 text-[11px] text-stone-400">
            Хроника путников, которые заходили в вашу лавку и делились живыми фразами
          </p>
        </div>

        <div class="flex items-center gap-2">
          <span
            v-if="chronicle.hasActiveVisitor"
            class="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/15 px-2.5 py-1 text-[10px] font-semibold text-amber-200"
          >
            <span class="h-1.5 w-1.5 rounded-full bg-amber-300" aria-hidden="true" />
            Гость ждёт в лавке
          </span>
          <span class="rounded-lg border border-amber-200/15 bg-black/35 px-2.5 py-1 font-mono text-[11px] font-semibold text-amber-200">
            {{ chronicle.completedCount }}/{{ chronicle.totalCount }} встреч
          </span>
        </div>
      </header>

      <section
        v-for="chapter in chronicle.chapters"
        :key="chapter.chapter"
        :aria-label="`Глава ${chapter.chapter}: ${chapter.chapterTitle}`"
        class="space-y-2.5"
      >
        <div class="flex items-center justify-between gap-2 border-b border-amber-200/12 pb-1.5">
          <h4 class="m-0 text-xs font-semibold text-amber-100">
            Глава {{ chapter.chapter }} · {{ chapter.chapterTitle }}
          </h4>
          <span class="font-mono text-[11px] text-stone-400">
            {{ chapter.completedCount }}/{{ chapter.totalScenes }}
          </span>
        </div>

        <div class="grid grid-cols-1 gap-3 lg:grid-cols-2">
          <article
            v-for="entry in chapter.scenes"
            :key="entry.customer.id"
            class="flex flex-col justify-between gap-3 rounded-xl border p-3.5"
            :class="entry.status === 'current'
              ? 'border-amber-400/45 bg-amber-500/[0.08]'
              : 'border-white/10 bg-white/[0.025]'"
          >
            <div>
              <div class="flex items-start justify-between gap-2">
                <div class="flex min-w-0 items-center gap-2.5">
                  <span
                    class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-300/25 bg-black/35 text-amber-200"
                    aria-hidden="true"
                  >
                    <span :class="entry.customer.icon" class="text-base" />
                  </span>
                  <div class="min-w-0">
                    <div class="truncate text-xs font-semibold text-stone-100">
                      {{ entry.customer.name }} · {{ entry.sceneTitle }}
                    </div>
                    <div class="truncate text-[10px] text-stone-400">
                      {{ entry.customer.role }}
                    </div>
                  </div>
                </div>

                <span
                  v-if="entry.status === 'current'"
                  class="shrink-0 rounded-full border border-amber-400/45 bg-amber-400/18 px-2 py-0.5 text-[10px] font-semibold text-amber-200"
                >
                  Сейчас в лавке
                </span>
                <span
                  v-else
                  class="shrink-0 rounded-md border border-white/12 bg-black/30 px-2 py-0.5 font-mono text-[10px] text-stone-300"
                >
                  День {{ entry.completedDay }}
                </span>
              </div>

              <p class="m-0 mt-2.5 text-[11px] leading-relaxed text-stone-300">
                {{ entry.status === 'current' ? entry.customer.dialogue : entry.customer.successDialogue }}
              </p>
            </div>

            <div v-if="entry.status === 'current'" class="flex justify-end">
              <button
                type="button"
                class="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/40 bg-amber-400/18 px-3 py-1.5 text-[11px] font-semibold text-amber-100 transition-colors hover:bg-amber-400/28"
                @click="goToShopCounter"
              >
                <span class="i-mdi-storefront-outline text-sm" aria-hidden="true" />
                Подойти к прилавку
              </button>
            </div>

            <div
              v-else-if="entry.customer.studyLine"
              class="space-y-2 rounded-lg border border-white/8 bg-black/30 px-3 py-2"
            >
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <div class="text-sm font-semibold text-amber-100" lang="zh-Hans">
                    {{ entry.customer.studyLine.chinese }}
                  </div>
                  <div class="font-mono text-[10px] text-amber-300/85" lang="zh-Latn-pinyin">
                    {{ formatPinyin(entry.customer.studyLine.pinyin) }}
                  </div>
                  <div class="text-[10px] text-stone-400">
                    {{ entry.customer.studyLine.translation }}
                  </div>
                </div>
                <KitSpeakBtn
                  :text="entry.customer.studyLine.chinese"
                  :pinyin="entry.customer.studyLine.pinyin"
                  size="xs"
                  title="Прослушать фразу"
                />
              </div>

              <div class="flex flex-wrap items-center gap-1 border-t border-white/8 pt-1.5">
                <span class="mr-1 text-[10px] text-stone-400">Ключ:</span>
                <button
                  v-for="(glyph, index) in [...entry.customer.studyLine.target]"
                  :key="index"
                  type="button"
                  class="min-w-6 rounded border border-amber-300/25 bg-[#251b12] px-1.5 py-0.5 text-center text-xs font-semibold text-amber-100 transition-colors hover:border-amber-300/50 hover:bg-amber-400/15"
                  :aria-label="`Открыть «${glyph}» в словаре`"
                  lang="zh-Hans"
                  @click="inspectGlyph(glyph)"
                >
                  {{ glyph }}
                </button>
              </div>
              <StudyLessonButton
                :lesson="sceneLesson(entry.sceneTitle, entry.customer.studyLine)"
                label="Разобрать фразу"
              />
            </div>
          </article>
        </div>
      </section>
    </div>
  </KitScrollbar>
</template>
