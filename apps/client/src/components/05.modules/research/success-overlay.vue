<script setup lang="ts">
import { useResearchStore } from '~/shared/store/research-store'

const researchStore = useResearchStore()
</script>

<template>
  <transition name="pop">
    <div v-if="researchStore.isFinished && researchStore.activeWord" class="success-overlay">
      <div class="success-box">
        <div class="success-header-decor">
          ✦ ✦ ✦
        </div>
        <h2 class="success-title">
          Свиток Расшифрован!
        </h2>
        <p class="success-subtitle">
          Вы успешно завершили сборку потоков Ци!
        </p>

        <div class="success-word-display">
          <span class="gold-char" :style="{ fontSize: researchStore.activeWord.symbol.length > 2 ? '2.5rem' : '3.5rem' }">
            {{ researchStore.activeWord.symbol }}
          </span>
          <div class="word-details">
            <span class="pinyin">Произношение: {{ researchStore.activeWord.pinyin }}</span>
            <span class="translation">Значение: {{ researchStore.activeWord.translation }}</span>
          </div>
        </div>

        <p class="success-lore">
          «Древние письмена проявились на пергаменте, открыв тайное значение слова. В знак признания ваших успехов, табличка этого слова перенесена на вашу полку.»
        </p>

        <button class="btn btn-success-claim" @click="researchStore.completeResearch">
          Принять Знание ({{ researchStore.activeWord.symbol }})
        </button>
      </div>
    </div>
  </transition>
</template>

<style scoped lang="scss">
/* ==========================================================================
   ОКНО ПОБЕДЫ / ДИАЛОГ РАСШИФРОВКИ
   ========================================================================== */
.success-overlay {
  position: absolute;
  inset: 0;
  background: rgba(22, 16, 11, 0.75);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
  padding: 20px;
}

.success-box {
  background: linear-gradient(135deg, #2c2016 0%, #1e150f 100%);
  border: 2px solid #ffd700;
  border-radius: 8px;
  max-width: 460px;
  width: 100%;
  padding: 28px;
  text-align: center;
  box-shadow:
    0 15px 40px rgba(0, 0, 0, 0.8),
    0 0 30px rgba(255, 215, 0, 0.2);
  position: relative;

  &::before {
    content: '';
    position: absolute;
    inset: 4px;
    border: 1px solid rgba(255, 215, 0, 0.15);
    border-radius: 4px;
    pointer-events: none;
  }
}

.success-header-decor {
  color: #ffd700;
  font-size: 1.1rem;
  letter-spacing: 0.3em;
  margin-bottom: 8px;
  text-shadow: 0 0 8px rgba(255, 215, 0, 0.5);
}

.success-title {
  font-family: 'Cinzel', serif;
  color: #ffd700;
  font-size: 1.8rem;
  margin: 0 0 4px;
  text-shadow: 0 2px 5px rgba(0, 0, 0, 0.5);
}

.success-subtitle {
  color: #c5a47e;
  font-size: 0.9rem;
  margin: 0 0 20px;
}

.success-word-display {
  background: rgba(0, 0, 0, 0.3);
  border: 1px solid rgba(255, 215, 0, 0.2);
  border-radius: 6px;
  padding: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 20px;
  margin-bottom: 20px;
}

.gold-char {
  font-family: 'Kaiti', serif;
  color: #ffd700;
  text-shadow: 0 0 15px rgba(255, 215, 0, 0.4);
  line-height: 1.1;
}

.word-details {
  display: flex;
  flex-direction: column;
  align-items: flex-start;

  .pinyin {
    font-size: 0.8rem;
    color: #a68b75;
  }

  .translation {
    font-size: 1rem;
    color: #f4ecd8;
    font-weight: 500;
    margin-top: 2px;
  }
}

.success-lore {
  font-family: 'Oranienbaum', serif;
  font-size: 0.95rem;
  line-height: 1.4;
  color: #c5a47e;
  font-style: italic;
  margin-bottom: 24px;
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
}

.btn-success-claim {
  background: linear-gradient(90deg, #ffd700 0%, #e09f3e 100%);
  color: #1a1005;
  font-family: 'Cinzel', serif;
  font-weight: 700;
  font-size: 1rem;
  padding: 12px 24px;
  border-radius: 4px;
  cursor: pointer;
  box-shadow: 0 4px 15px rgba(224, 159, 62, 0.4);
  transition: all 0.2s;
  width: 100%;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 20px rgba(255, 215, 0, 0.6);
  }

  &:active {
    transform: translateY(0);
  }
}

/* Анимации переходов */
.pop-enter-active,
.pop-leave-active {
  transition: all 0.3s cubic-bezier(0.19, 1, 0.22, 1);
}
.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: scale(0.9);
}
</style>
