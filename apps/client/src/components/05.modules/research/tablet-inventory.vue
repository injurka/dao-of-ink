<script setup lang="ts">
import { computed } from 'vue'
import { useInventoryStore } from '~/shared/store/inventory-store'
import { useResearchStore } from '~/shared/store/research-store'
import { findCharacterBySymbol } from '~/shared/utils/dictionary'

const inventory = useInventoryStore()
const researchStore = useResearchStore()

const inventoryTabletsWithCounts = computed(() => {
  const counts: Record<string, number> = {}
  for (const t of inventory.tablets) {
    counts[t] = (counts[t] || 0) + 1
  }
  return Object.entries(counts).map(([symbol, count]) => {
    const char = findCharacterBySymbol(symbol)
    return {
      symbol,
      count,
      translation: char?.translation || 'Радикал',
      pinyin: char?.pinyin || '',
    }
  })
})

function onDragStart(event: DragEvent, symbol: string) {
  event.dataTransfer?.setData('text/plain', symbol)
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = 'move'
  }
  researchStore.selectedTablet = symbol
}
</script>

<template>
  <div class="inventory-container">
    <h3 class="panel-section-title">
      Ваша полка радикалов
    </h3>
    <p class="section-subtitle">
      Кликните, чтобы выбрать, или перетащите на поле
    </p>

    <div class="tablets-grid">
      <div
        v-for="tablet in inventoryTabletsWithCounts"
        :key="tablet.symbol"
        class="tablet-item"
        :class="{ selected: researchStore.selectedTablet === tablet.symbol }"
        draggable="true"
        :title="`${tablet.translation} (${tablet.pinyin})`"
        @dragstart="onDragStart($event, tablet.symbol)"
        @click="researchStore.selectTablet(tablet.symbol)"
      >
        <div class="tablet-badge">
          {{ tablet.count }}
        </div>
        <div class="tablet-symbol-char">
          {{ tablet.symbol }}
        </div>
        <div class="tablet-desc">
          {{ tablet.pinyin }}
        </div>
      </div>
      <div v-if="inventoryTabletsWithCounts.length === 0" class="empty-inventory-text">
        У вас нет табличек. Воспользуйтесь кнопками отладки ниже.
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
.panel-section-title {
  font-family: 'Cinzel', serif;
  color: #c5a47e;
  font-size: 0.95rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  margin-top: 0;
  margin-bottom: 8px;
  border-left: 3px solid #e09f3e;
  padding-left: 8px;
}

.section-subtitle {
  font-size: 0.75rem;
  color: #8c735d;
  margin-top: -4px;
  margin-bottom: 12px;
}

/* Инвентарь табличек */
.inventory-container {
  background: rgba(0, 0, 0, 0.1);
  padding: 12px;
  border-radius: 8px;
}

.tablets-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
  max-height: 200px;
  overflow-y: auto;
  padding-right: 4px;

  &::-webkit-scrollbar {
    width: 4px;
  }
  &::-webkit-scrollbar-thumb {
    background: #4e3525;
    border-radius: 2px;
  }
}

.tablet-item {
  aspect-ratio: 1;
  background: linear-gradient(135deg, #4f3b2c 0%, #35261c 100%);
  border: 1px solid #664c39;
  border-radius: 6px;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: grab;
  user-select: none;
  transition: all 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275);
  box-shadow: 0 3px 6px rgba(0, 0, 0, 0.3);

  &:hover {
    transform: translateY(-2px);
    border-color: #e09f3e;
    box-shadow: 0 0 10px rgba(224, 159, 62, 0.4);
  }

  &:active {
    cursor: grabbing;
  }

  &.selected {
    background: linear-gradient(135deg, #e09f3e 0%, #a26922 100%);
    border-color: #ffd700;
    box-shadow: 0 0 12px #ffd700;
    transform: scale(1.05);

    .tablet-symbol-char {
      color: #1a1005;
      text-shadow: none;
    }
    .tablet-desc {
      color: rgba(26, 16, 5, 0.8);
    }
  }
}

.tablet-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  background: #a61c1c;
  color: #ffffff;
  font-size: 0.65rem;
  font-weight: 700;
  min-width: 16px;
  height: 16px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 4px;
  border: 1px solid #1c150f;
  box-shadow: 1px 1px 3px rgba(0, 0, 0, 0.5);
}

.tablet-symbol-char {
  font-size: 1.6rem;
  font-family: 'Kaiti', 'KaiTi', serif;
  color: #f4ecd8;
  font-weight: 600;
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.5);
  line-height: 1.1;
}

.tablet-desc {
  font-size: 0.6rem;
  color: #8c735d;
  margin-top: 1px;
}

.empty-inventory-text {
  grid-column: span 4;
  font-size: 0.8rem;
  color: #7a6350;
  text-align: center;
  padding: 16px 0;
  font-style: italic;
}
</style>
