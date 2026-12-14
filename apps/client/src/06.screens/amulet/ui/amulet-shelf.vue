<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import KitCharacterCard from '~/01.kit/kit-character-card/ui/kit-character-card.vue'
import { formatPinyin } from '~/02.shared/lib/format-pinyin'
import { useAmuletStore } from '~/04.features/amulet/model/amulet.store'
import { useInventoryStore } from '~/04.features/inventory/model/inventory.store'
import CharacterPicker from '~/05.widgets/character-picker/ui/character-picker.vue'

interface Props {
  selectedId?: string
}

defineProps<Props>()

const emit = defineEmits<{
  close: []
  choose: [item: CharacterData]
  pickUp: [event: PointerEvent, item: CharacterData]
}>()

const amulet = useAmuletStore()
const inventory = useInventoryStore()
</script>

<template>
  <aside id="amulet-shelf" aria-label="Полка табличек" class="game-side-panel">
    <CharacterPicker scope="amulet" :entries="inventory.entries">
      <template #header>
        <div class="flex items-center justify-between gap-1">
          <h2 class="m-0 text-xs font-semibold text-amber-100 sm:text-sm">
            Полка табличек
          </h2>
          <button
            type="button"
            class="grid size-8 shrink-0 place-items-center rounded-lg hover:bg-white/10"
            aria-label="Закрыть полку"
            @click="emit('close')"
          >
            <span class="i-mdi-close" aria-hidden="true" />
          </button>
        </div>
      </template>
      <template #tile="{ item }">
        <KitCharacterCard
          layout="compact"
          class="w-full touch-none"
          :char="item.char"
          :pinyin="formatPinyin(item.pinyin)"
          :quantity="item.available"
          :aria-label="item.translation"
          :selected="selectedId === item.id"
          :disabled="item.available <= 0 || amulet.isSealing || !!amulet.lastSealedAmulet"
          @click="emit('choose', item)"
          @pointerdown="emit('pickUp', $event, item)"
        />
      </template>
      <template #empty>
        На полке пока нет табличек.
      </template>
    </CharacterPicker>
  </aside>
</template>
