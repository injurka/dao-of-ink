<script setup lang="ts">
import { useResearchStore } from '~/shared/store/research-store'

const researchStore = useResearchStore()
</script>

<template>
  <div class="dev-tools-panel">
    <h4 class="dev-title">
      Магический алтарь (Отладка)
    </h4>
    <div class="dev-buttons">
      <button class="btn btn-secondary btn-sm" @click="researchStore.devGiveAllTablets">
        +5 всех табличек
      </button>
      <button class="btn btn-secondary btn-sm" :disabled="!researchStore.activeWord" @click="researchStore.devGiveComponents">
        +5 компонентов
      </button>
      <button class="btn btn-danger-outline btn-sm" @click="researchStore.devClearInventory">
        Очистить инвентарь
      </button>
      <button class="btn btn-danger-outline btn-sm" @click="researchStore.devResetSRS">
        Сбросить прогресс
      </button>
    </div>
  </div>
</template>

<style scoped lang="scss">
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

.btn-sm {
  font-size: 0.75rem;
  padding: 4px 8px;
}

.btn-secondary {
  background: #3e2f23;
  border: 1px solid #5c4331;
  color: #c5a47e;

  &:hover:not(:disabled) {
    background: #4e3c2e;
    border-color: #e09f3e;
    color: #f4ecd8;
  }

  &:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }
}

.btn-danger-outline {
  background: transparent;
  border: 1px solid #6e272766;
  color: #c58686;

  &:hover {
    background: #6e272722;
    border-color: #6e2727;
    color: #ff9e9e;
  }
}

/* Панель отладки */
.dev-tools-panel {
  background: rgba(110, 39, 39, 0.05);
  border: 1px solid rgba(110, 39, 39, 0.2);
  border-radius: 6px;
  padding: 10px;
  margin-top: auto;
}

.dev-title {
  color: #c58686;
  font-size: 0.75rem;
  text-transform: uppercase;
  margin-top: 0;
  margin-bottom: 8px;
  font-weight: 600;
}

.dev-buttons {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
</style>
