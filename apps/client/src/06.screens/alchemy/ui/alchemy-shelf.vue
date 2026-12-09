<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import KitCharacterCard from '~/01.kit/kit-character-card/ui/kit-character-card.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useAlchemyStore } from '~/04.features/alchemy/model/alchemy.store'
import { useAmuletStore } from '~/04.features/amulet/model/amulet.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import CharacterPickerDetail from '~/05.widgets/character-picker/ui/character-picker-detail.vue'
import CharacterPicker from '~/05.widgets/character-picker/ui/character-picker.vue'

interface Props {
  deskMode?: 'alchemy' | 'amulet'
  embedded?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  deskMode: 'alchemy',
  embedded: false,
})

const emit = defineEmits<{
  (event: 'pointerdownTablet', pointerEvent: PointerEvent, item: CharacterData): void
}>()

const uiStore = useUiStore()
const inventory = useInventoryStore()
const onboarding = useOnboardingStore()
const alchemy = useAlchemyStore()
const amulet = useAmuletStore()

const inspectedId = ref<string | null>(null)

const placedCharacter = computed(() => props.deskMode === 'amulet'
  ? amulet.slots.at(-1)?.character
  : alchemy.tableSlots.at(-1))

const inspectedCharacter = computed(() => {
  if (inspectedId.value) {
    const hovered = inventory.entries.find(item => item.id === inspectedId.value)

    if (hovered)
      return hovered
  }

  if (placedCharacter.value)
    return placedCharacter.value

  return onboarding.step === 'craft' ? inventory.entries[0] ?? null : null
})

function handleQuickPlace(item: CharacterData) {
  inspectedId.value = item.id
  const added = props.deskMode === 'amulet'
    ? amulet.addCharacterToScroll(item.id)
    : alchemy.addToTable(item.id)
  playUiSound(added ? 'place' : 'remove')
}

function handleInspect(item: CharacterData) {
  inspectedId.value = item.id
}
</script>

<template>
  <aside
    aria-label="Полка деревянных табличек и инвентарь"
    :class="embedded ? 'flex min-h-0 flex-1 flex-col' : 'game-side-panel'"
  >
    <CharacterPicker scope="alchemy" :entries="inventory.entries">
      <template v-if="!embedded" #header>
        <h2 class="m-0 text-sm font-semibold tracking-wide text-amber-100">
          Полка табличек
        </h2>
        <p class="shelf-subtitle m-0 mt-0.5 text-[11px] text-stone-400">
          {{ deskMode === 'amulet' ? 'Тяните на свиток или кликайте' : 'Тяните в круг или кликайте' }}
        </p>
      </template>
      <template v-if="inspectedCharacter" #detail>
        <CharacterPickerDetail :character="inspectedCharacter" />
      </template>
      <template #tile="{ item }">
        <KitCharacterCard
          layout="compact"
          :char="item.char"
          :pinyin="formatPinyin(item.pinyin)"
          :disabled="item.available <= 0 || alchemy.isCrafting"
          :data-current="placedCharacter?.id === item.id || undefined"
          :data-coach="item.id === 'R-mu' ? 'alchemy-tablet-mu' : undefined"
          @mouseenter="handleInspect(item)"
          @focus="handleInspect(item)"
          @click="handleQuickPlace(item)"
          @pointerdown="item.available > 0 && !alchemy.isCrafting && emit('pointerdownTablet', $event, item)"
        >
          <span :aria-label="`В запасе ${item.available}`" class="rounded bg-black/40 px-1 py-0.25 font-mono font-semibold text-emerald-300">
            ×{{ item.available }}
          </span>
        </KitCharacterCard>
      </template>
      <template #empty>
        <template v-if="inventory.isLoaded">
          На полках пусто. Напишите базовые ключи в Каллиграфии.
          <button
            v-if="uiStore.isScreenAvailable('writing')"
            type="button"
            class="mx-auto mt-2 block rounded-lg border border-amber-300/30 bg-amber-300/10 px-2.5 py-1 text-amber-200"
            @click="uiStore.setScreen('writing')"
          >
            К Каллиграфии
          </button>
        </template>
        <template v-else>
          Загружаем таблички…
        </template>
      </template>
    </CharacterPicker>
  </aside>
</template>

<style scoped>
@media (max-height: 540px) {
  .shelf-subtitle {
    display: none;
  }
}
</style>
