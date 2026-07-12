<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDictionaryStore } from '~/shared/store/dictionary-store'
import { STUDY_SCROLLS_IDS, useResearchStore } from '~/shared/store/research-store'
import DevTools from './dev-tools.vue'
import TabletInventory from './tablet-inventory.vue'

const researchStore = useResearchStore()
const dictionaryStore = useDictionaryStore()

const searchQuery = ref('')
const filterType = ref<'all' | 'unstudied' | 'studied'>('unstudied')

// Фильтрация свитков
const availableScrolls = computed(() => {
  return dictionaryStore.characters.filter((c) => {
    if (!STUDY_SCROLLS_IDS.includes(c.id))
      return false

    const q = searchQuery.value.trim().toLowerCase()
    const studied = researchStore.isScrollStudied(c.id)
    const title = researchStore.getScrollTitle(c)
    const desc = researchStore.getScrollDesc(c)

    const matchesSearch
      = !q
        || title.toLowerCase().includes(q)
        || desc.toLowerCase().includes(q)
        || (studied && (c.symbol.toLowerCase().includes(q) || c.pinyin.toLowerCase().includes(q)))

    if (filterType.value === 'studied') {
      return matchesSearch && studied
    }
    else if (filterType.value === 'unstudied') {
      return matchesSearch && !studied
    }
    return matchesSearch
  })
})
</script>

<template>
  <aside class="sidebar-panel">
    <div class="sidebar-header">
      <h2 class="sidebar-title">
        Свитки исследований
      </h2>
    </div>

    <!-- СЛОТ ТЕКУЩЕГО СВИТКА -->
    <div class="active-scroll-container">
      <h3 class="panel-section-title">
        Активный свиток
      </h3>

      <div v-if="researchStore.activeWord" class="active-scroll-card">
        <div class="scroll-card-inner">
          <span class="scroll-symbol">
            {{ researchStore.isScrollStudied(researchStore.activeWord.id) ? researchStore.activeWord.symbol : '？' }}
          </span>
          <div class="scroll-details">
            <h4 class="scroll-name">
              {{ researchStore.getScrollTitle(researchStore.activeWord) }}
            </h4>
            <p class="scroll-pinyin">
              Произношение: {{ researchStore.isScrollStudied(researchStore.activeWord.id) ? `[${researchStore.activeWord.pinyin}]` : '[Скрыто]' }}
            </p>
            <p class="scroll-translation">
              {{ researchStore.getScrollDesc(researchStore.activeWord) }}
            </p>
          </div>
        </div>
        <div class="scroll-components">
          <span class="components-label">Базовые компоненты:</span>
          <div class="components-list">
            <span v-for="comp in researchStore.baseComponents" :key="comp" class="component-badge">{{ comp }}</span>
          </div>
        </div>
        <button class="btn btn-danger" @click="researchStore.removeScroll">
          <span>✕</span> Снять свиток
        </button>
      </div>

      <div v-else class="empty-scroll-slot">
        <div class="slot-border">
          <span class="slot-icon">📜</span>
          <p class="slot-text">
            Выберите один из 5 древних свитков ниже для начала исследования
          </p>
        </div>
      </div>
    </div>

    <!-- ИНВЕНТАРЬ ТАБЛИЧЕК -->
    <TabletInventory />

    <!-- ВЫБОР СВИТКОВ -->
    <div v-if="!researchStore.activeWord" class="scroll-picker-container">
      <h3 class="panel-section-title">
        Древние свитки (Всего: 5)
      </h3>

      <div class="picker-filters">
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Поиск..."
          class="filter-input"
        >
        <div class="filter-tabs">
          <button
            class="filter-tab"
            :class="{ active: filterType === 'unstudied' }"
            @click="filterType = 'unstudied'"
          >
            Не изучено
          </button>
          <button
            class="filter-tab"
            :class="{ active: filterType === 'studied' }"
            @click="filterType = 'studied'"
          >
            Изучено
          </button>
          <button
            class="filter-tab"
            :class="{ active: filterType === 'all' }"
            @click="filterType = 'all'"
          >
            Все
          </button>
        </div>
      </div>

      <div class="scrolls-list">
        <div
          v-for="scroll in availableScrolls"
          :key="scroll.id"
          class="scroll-picker-item"
          @click="researchStore.selectScroll(scroll)"
        >
          <div class="scroll-picker-char">
            {{ researchStore.isScrollStudied(scroll.id) ? scroll.symbol : '？' }}
          </div>
          <div class="scroll-picker-info">
            <span class="scroll-picker-name">{{ researchStore.getScrollTitle(scroll) }}</span>
            <span class="scroll-picker-pinyin">{{ researchStore.getScrollDesc(scroll) }}</span>
          </div>
          <div class="scroll-status-tag" :class="{ studied: researchStore.isScrollStudied(scroll.id) }">
            {{ researchStore.isScrollStudied(scroll.id) ? 'Изучено' : 'Секрет' }}
          </div>
        </div>
        <div v-if="availableScrolls.length === 0" class="empty-list-text">
          Нет свитков, удовлетворяющих фильтру.
        </div>
      </div>
    </div>

    <!-- ОТЛАДКА -->
    <DevTools />
  </aside>
</template>

<style scoped lang="scss">
.sidebar-panel {
  width: 340px;
  background: linear-gradient(180deg, #2a2016 0%, #1e1610 100%);
  border-right: 3px solid #16100b;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  padding: 16px;
  gap: 20px;
  overflow-y: auto;
  box-shadow: 4px 0 15px rgba(0, 0, 0, 0.5);
  z-index: 10;

  &::-webkit-scrollbar {
    width: 6px;
  }
  &::-webkit-scrollbar-track {
    background: rgba(0, 0, 0, 0.1);
  }
  &::-webkit-scrollbar-thumb {
    background: #5c4331;
    border-radius: 3px;
  }
}

.sidebar-header {
  border-bottom: 2px solid #5c4331;
  padding-bottom: 10px;
}

.sidebar-title {
  font-family: 'Cinzel', serif;
  color: #e09f3e;
  font-size: 1.4rem;
  margin: 0;
  text-shadow: 0 2px 4px rgba(0, 0, 0, 0.4);
}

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

/* Активный свиток */
.active-scroll-container {
  background: rgba(0, 0, 0, 0.2);
  border: 1px dashed rgba(224, 159, 62, 0.3);
  border-radius: 8px;
  padding: 12px;
}

.active-scroll-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.scroll-card-inner {
  display: flex;
  align-items: center;
  gap: 12px;
  background: rgba(224, 159, 62, 0.05);
  border: 1px solid rgba(224, 159, 62, 0.15);
  padding: 10px;
  border-radius: 6px;
}

.scroll-symbol {
  font-size: 2.2rem;
  font-family: 'Kaiti', 'KaiTi', 'Cinzel', serif;
  color: #ffd700;
  background: #3a2e24;
  width: 55px;
  height: 55px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 4px;
  border: 1px solid #e09f3e;
  text-shadow: 0 0 10px rgba(255, 215, 0, 0.3);
  text-align: center;
}

.scroll-details {
  display: flex;
  flex-direction: column;
  flex-grow: 1;
  overflow: hidden;
}

.scroll-name {
  font-size: 0.95rem;
  color: #f4ecd8;
  margin: 0 0 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.scroll-pinyin {
  font-size: 0.75rem;
  color: #a68b75;
  margin: 0;
}

.scroll-translation {
  font-size: 0.8rem;
  color: #e09f3e;
  margin: 2px 0 0;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.scroll-components {
  display: flex;
  flex-direction: column;
  gap: 6px;
  background: rgba(0, 0, 0, 0.15);
  padding: 8px;
  border-radius: 4px;
}

.components-label {
  font-size: 0.75rem;
  color: #8c735d;
}

.components-list {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.component-badge {
  background: #3e3227;
  color: #e09f3e;
  border: 1px solid #5c4331;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 0.9rem;
  font-family: 'Kaiti', serif;
}

.empty-scroll-slot {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100px;
}

.slot-border {
  border: 2px dashed #4a382a;
  border-radius: 6px;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 16px;
  gap: 8px;
  color: #8c735d;
}

.slot-icon {
  font-size: 2rem;
  opacity: 0.6;
}

.slot-text {
  font-size: 0.8rem;
  margin: 0;
  text-align: center;
  line-height: 1.3;
}

/* Выбор свитков */
.scroll-picker-container {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.picker-filters {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.filter-input {
  background: #19120c;
  border: 1px solid #4a3525;
  border-radius: 4px;
  padding: 6px 12px;
  color: #f4ecd8;
  font-size: 0.85rem;
  width: 100%;

  &:focus {
    outline: none;
    border-color: #e09f3e;
  }
}

.filter-tabs {
  display: flex;
  background: #19120c;
  border-radius: 4px;
  padding: 2px;
}

.filter-tab {
  flex: 1;
  background: transparent;
  border: none;
  color: #8c735d;
  font-size: 0.75rem;
  padding: 4px 0;
  cursor: pointer;
  border-radius: 3px;
  transition: all 0.2s;

  &:hover {
    color: #f4ecd8;
  }

  &.active {
    background: #3e2f23;
    color: #e09f3e;
    font-weight: 600;
  }
}

.scrolls-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 220px;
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

.scroll-picker-item {
  display: flex;
  align-items: center;
  background: rgba(0, 0, 0, 0.15);
  border: 1px solid #36291e;
  padding: 8px;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s;

  &:hover {
    background: rgba(224, 159, 62, 0.08);
    border-color: #e09f3e;
  }
}

.scroll-picker-char {
  font-size: 1.5rem;
  font-family: 'Kaiti', serif;
  color: #c5a47e;
  width: 32px;
  text-align: center;
}

.scroll-picker-info {
  margin-left: 10px;
  display: flex;
  flex-direction: column;
  flex-grow: 1;
  overflow: hidden;
}

.scroll-picker-name {
  font-size: 0.85rem;
  color: #f4ecd8;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.scroll-picker-pinyin {
  font-size: 0.7rem;
  color: #8c735d;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.scroll-status-tag {
  font-size: 0.65rem;
  padding: 2px 6px;
  border-radius: 4px;
  background: #a2692233;
  color: #e09f3e;
  border: 1px solid #e09f3e33;

  &.studied {
    background: #1c682733;
    color: #4ebf5c;
    border-color: #4ebf5c33;
  }
}

.empty-list-text {
  font-size: 0.8rem;
  color: #7a6350;
  text-align: center;
  padding: 16px 0;
}

.btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 12px;
  border-radius: 4px;
  font-size: 0.85rem;
  cursor: pointer;
  transition: all 0.2s;
  font-weight: 500;
  border: none;
  width: 100%;
}

.btn-danger {
  background: #6e2727;
  color: #ffffff;

  &:hover {
    background: #872f2f;
  }
}
</style>
