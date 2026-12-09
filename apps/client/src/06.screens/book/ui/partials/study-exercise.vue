<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import { getStudyChoices } from '@dao-of-ink/domain'
import KitSpeakBtn from '~/01.kit/kit-speak-btn/ui/kit-speak-btn.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'

interface Props {
  character: CharacterData
  chapter: readonly CharacterData[]
  saving: boolean
  canWrite: boolean
  learn: (id: string) => Promise<boolean>
}

const props = defineProps<Props>()
const emit = defineEmits<{ next: [], inspect: [], write: [] }>()

const phase = ref<'read' | 'quiz' | 'complete'>('read')
const wrongAnswer = ref<string | null>(null)
const choices = computed(() => getStudyChoices(props.character, props.chapter))

async function answer(id: string) {
  if (props.saving)
    return

  if (id !== props.character.id) {
    wrongAnswer.value = id

    return
  }

  if (await props.learn(id))
    phase.value = 'complete'
}
</script>

<template>
  <section class="rounded-2xl border border-amber-200/22 bg-[#231a13]/92 p-3 sm:p-5" aria-label="Занятие со знаком">
    <div class="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
      <h4 class="m-0 font-semibold text-amber-200">
        {{ phase === 'quiz' ? 'Узнайте знак' : phase === 'complete' ? 'Знак изучен' : 'Запомните знак' }}
      </h4>
    </div>

    <div class="flex items-center gap-3">
      <div
        v-if="phase !== 'quiz'"
        lang="zh-Hans"
        class="grid h-24 w-24 shrink-0 place-items-center rounded-xl border border-amber-700/50 bg-[#e6d2a4] text-5xl text-[#392116] sm:h-32 sm:w-32 sm:text-7xl"
      >
        {{ character.char }}
      </div>
      <div class="min-w-0 space-y-1">
        <p class="m-0 text-sm font-semibold text-stone-100">
          {{ character.translation }}
        </p>
        <p v-if="character.pinyin" class="m-0 font-mono text-sm text-amber-200" lang="zh-Latn-pinyin">
          {{ formatPinyin(character.pinyin) }}
        </p>
        <KitSpeakBtn
          v-if="phase !== 'quiz' && character.pinyin"
          :text="character.char"
          :character-id="character.id"
          label="Произнести"
          size="sm"
        />
      </div>
    </div>

    <template v-if="phase === 'quiz'">
      <div class="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        <button
          v-for="choice in choices"
          :key="choice.id"
          type="button"
          lang="zh-Hans"
          :disabled="saving"
          class="min-h-12 rounded-xl border px-2 py-1 text-2xl transition-colors focus-visible:outline-2 focus-visible:outline-amber-300"
          :class="wrongAnswer === choice.id ? 'border-rose-400/70 bg-rose-900/35 text-rose-100' : 'border-amber-300/30 bg-black/30 text-amber-50 hover:bg-amber-400/20'"
          @click="answer(choice.id)"
        >
          {{ choice.char }}
        </button>
      </div>
      <div class="mt-2 flex items-center justify-between gap-2 text-xs">
        <span class="text-rose-200" role="status">{{ wrongAnswer ? 'Попробуйте ещё раз' : '' }}</span>
        <button
          type="button"
          :disabled="saving"
          class="text-amber-200 underline underline-offset-2"
          @click="phase = 'read'; wrongAnswer = null"
        >
          Посмотреть знак
        </button>
      </div>
    </template>
    <template v-else>
      <p v-if="phase === 'read' && character.etymology" class="m-0 mt-3 text-xs leading-relaxed text-stone-300">
        {{ character.etymology }}
      </p>
      <p v-if="phase === 'complete'" class="m-0 mt-3 text-xs text-emerald-200" role="status">
        Страница Трактата открыта. На полку добавлена табличка.
      </p>
      <div class="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <button
          v-if="phase === 'read'"
          type="button"
          class="rounded-xl border border-amber-300/40 bg-amber-400/16 px-3 py-2 font-semibold text-amber-100 hover:bg-amber-400/25"
          @click="phase = 'quiz'"
        >
          Проверить себя
        </button>
        <template v-else>
          <button type="button" class="rounded-xl border border-amber-300/40 bg-amber-400/16 px-3 py-2 font-semibold text-amber-100 hover:bg-amber-400/25" @click="emit('next')">
            {{ character.hskLevel ? 'Следующий знак' : 'К главе' }}
          </button>
          <button
            v-if="canWrite"
            type="button"
            class="rounded-xl border border-white/15 px-3 py-2 text-stone-200 hover:border-amber-300/50"
            @click="emit('write')"
          >
            Прописать
          </button>
          <button type="button" class="rounded-xl border border-white/15 px-3 py-2 text-stone-200 hover:border-amber-300/50" @click="emit('inspect')">
            Страница в словаре
          </button>
        </template>
      </div>
    </template>
  </section>
</template>
