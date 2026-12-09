<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import { allCharacters, hskCurriculum } from '@dao-of-ink/data'
import { canStudyCharacter, formatHskLevel } from '@dao-of-ink/domain'
import KitScrollbar from '~/01.kit/kit-scrollbar/ui/kit-scrollbar.vue'
import KitSelect from '~/01.kit/kit-select/ui/kit-select.vue'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { writableCharacterIds } from '../lib/writable-characters'
import StudyExercise from './partials/study-exercise.vue'

interface Props {
  targetId: string | null
}

const props = defineProps<Props>()
const emit = defineEmits<{ inspect: [id: string] }>()

const inventory = useInventoryStore()
const uiStore = useUiStore()

const byId = new Map(allCharacters.map(character => [character.id, character]))
const byGlyph = new Map(allCharacters.map(character => [character.char, character]))
const writable = new Set(writableCharacterIds)
const chapters = hskCurriculum.map(({ level, characters }) => ({
  level,
  characters: characters.map(glyph => byGlyph.get(glyph)!),
}))
const supplemental = allCharacters.filter(character => !character.hskLevel && canStudyCharacter(character))
const target = shallowRef<CharacterData | null>(null)
const saving = ref(false)
const error = ref('')

const unlocked = computed(() => new Set(inventory.unlockedCharacters))
const progress = computed(() => chapters.map(chapter => ({
  ...chapter,
  opened: chapter.characters.filter(character => unlocked.value.has(character.id)).length,
})))

const level = ref<number>(progress.value.find(chapter => chapter.opened < chapter.characters.length)?.level ?? 9)

const chapterOptions = computed(() => progress.value.map(item => ({
  value: String(item.level),
  label: formatHskLevel(item.level) + (item.opened === item.characters.length ? ' ✓' : ''),
})))
const chapter = computed(() => progress.value.find(item => item.level === level.value)!)
const nextChapter = computed(() => progress.value.find(item => item.level > level.value && item.opened < item.characters.length))

watch(() => props.targetId, (id) => {
  const requested = id ? byId.get(id) : undefined

  if (requested && canStudyCharacter(requested) && !unlocked.value.has(requested.id)) {
    if (requested.hskLevel)
      level.value = requested.hskLevel

    target.value = requested
  }
  else {
    nextCharacter()
  }
}, { immediate: true })

function nextCharacter() {
  error.value = ''
  target.value = chapter.value.characters.find(character => !unlocked.value.has(character.id)) ?? null
}
function selectChapter(nextLevel: number) {
  if (!chapters.some(chapter => chapter.level === nextLevel))
    return

  level.value = nextLevel
  nextCharacter()
  playUiSound('select')
}
async function learnCharacter(id: string) {
  if (saving.value || target.value?.id !== id)
    return false

  saving.value = true
  error.value = ''

  try {
    await inventory.addCharacter(id, 1, { firstDiscovery: true })

    return unlocked.value.has(id)
  }
  catch {
    error.value = 'Не удалось сохранить знак. Попробуйте ещё раз.'

    return false
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <KitScrollbar variant="ink" class="min-h-0 flex-1">
    <div class="mx-auto flex max-w-[42rem] flex-col gap-3 p-3 sm:gap-4 sm:p-5">
      <header class="flex flex-wrap items-end justify-between gap-2">
        <h3 class="m-0 text-lg font-semibold text-amber-100">
          {{ target && !target.hskLevel ? 'Знак из словаря' : 'Путь HSK' }}
        </h3>
        <div class="flex items-center gap-2">
          <span class="text-xs text-stone-300">Перейти к</span>
          <KitSelect
            :model-value="target && !target.hskLevel ? '' : String(level)"
            :disabled="saving"
            label="Глава HSK"
            placeholder="Словарь"
            :options="chapterOptions"
            @update:model-value="selectChapter(Number($event))"
          />
        </div>
      </header>

      <div v-if="!target || target.hskLevel" class="flex items-center gap-2 text-xs text-stone-300">
        <progress
          :value="chapter.opened"
          :max="chapter.characters.length"
          :aria-label="`Знаки главы ${level}`"
          class="h-1.5 min-w-0 flex-1 accent-amber-400"
        />
        <span>{{ chapter.opened }} из {{ chapter.characters.length }} знаков</span>
      </div>

      <StudyExercise
        v-if="target"
        :key="target.id"
        :character="target"
        :chapter="target.hskLevel ? chapter.characters : supplemental"
        :saving="saving"
        :can-write="writable.has(target.id) && uiStore.isScreenAvailable('writing')"
        :learn="learnCharacter"
        @next="nextCharacter"
        @inspect="emit('inspect', target.id)"
        @write="uiStore.openWriting(target.id)"
      />
      <p v-if="error" class="m-0 text-sm text-rose-300" role="alert">
        {{ error }}
      </p>

      <section v-if="!target" class="rounded-2xl border border-amber-300/25 bg-black/35 p-4">
        <h4 class="m-0 text-sm font-semibold text-amber-100">
          Все знаки главы открыты
        </h4>
        <button
          v-if="nextChapter"
          type="button"
          class="mt-3 rounded-xl border border-amber-300/40 bg-amber-400/16 px-3 py-1.5 text-sm text-amber-100 hover:bg-amber-300/25"
          @click="selectChapter(nextChapter.level)"
        >
          К главе {{ nextChapter.level }}
        </button>
      </section>
    </div>
  </KitScrollbar>
</template>
