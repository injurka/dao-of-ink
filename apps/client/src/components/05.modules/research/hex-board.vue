<script setup lang="ts">
import type { PuzzleNode } from '~/shared/types'
import { useResearchStore } from '~/shared/store/research-store'

const researchStore = useResearchStore()

const WORKSPACE_WIDTH = 760
const WORKSPACE_HEIGHT = 600
const CENTER_X = WORKSPACE_WIDTH / 2
const CENTER_Y = WORKSPACE_HEIGHT / 2

// Вычисление координат ячейки на доске
function getHexPosition(q: number, r: number) {
  const size = researchStore.hexSize
  const x = CENTER_X + size * Math.sqrt(3) * (q + r / 2)
  const y = CENTER_Y + size * (3 / 2) * r
  return { x, y }
}

// Определение размера шрифта в зависимости от количества символов
function getCharFontSize(symbol: string | undefined) {
  if (!symbol)
    return '1.6rem'
  if (symbol.length === 2)
    return '1.2rem'
  if (symbol.length >= 3)
    return '0.85rem'
  return '1.6rem'
}

// Координаты для линий связи
function getLinePosition(conn: any) {
  const pos1 = getHexPosition(conn.q1, conn.r1)
  const pos2 = getHexPosition(conn.q2, conn.r2)
  return {
    x1: pos1.x,
    y1: pos1.y,
    x2: pos2.x,
    y2: pos2.y,
  }
}

// Дроп таблетки на ячейку
function onDrop(event: DragEvent, node: PuzzleNode) {
  const symbol = event.dataTransfer?.getData('text/plain') || researchStore.selectedTablet
  if (symbol) {
    researchStore.handleNodeDrop(symbol, node)
  }
}
</script>

<template>
  <main class="desk-workspace">
    <!-- Металлические декоры -->
    <div class="desk-corner top-left" />
    <div class="desk-corner top-right" />
    <div class="desk-corner bottom-left" />
    <div class="desk-corner bottom-right" />

    <!-- Пергамент -->
    <div class="parchment-board">
      <div class="parchment-glow-overlay" />

      <header class="parchment-header">
        <h1 class="parchment-title">
          Алтарь Постижения
        </h1>
        <p class="parchment-desc">
          Соедините базовые радикалы по краям сетки, чтобы активировать потоки Ци и расшифровать тайные письмена в центре.
        </p>
      </header>

      <!-- Рабочее поле доски -->
      <div class="board-area">
        <div v-if="researchStore.activeWord" class="hex-grid-container" :style="{ width: `${WORKSPACE_WIDTH}px`, height: `${WORKSPACE_HEIGHT}px` }">
          <!-- СВЯЗИ (Линии Ци) -->
          <svg class="connections-svg" :width="WORKSPACE_WIDTH" :height="WORKSPACE_HEIGHT">
            <!-- Неактивные связи -->
            <line
              v-for="conn in researchStore.gridConnections"
              :key="`bg-${conn.id}`"
              :x1="getLinePosition(conn).x1"
              :y1="getLinePosition(conn).y1"
              :x2="getLinePosition(conn).x2"
              :y2="getLinePosition(conn).y2"
              class="connection-line-bg"
            />
            <!-- Активные glowing связи -->
            <line
              v-for="conn in researchStore.gridConnections.filter(c => c.active)"
              :key="`active-${conn.id}`"
              :x1="getLinePosition(conn).x1"
              :y1="getLinePosition(conn).y1"
              :x2="getLinePosition(conn).x2"
              :y2="getLinePosition(conn).y2"
              class="connection-line-active"
            />
          </svg>

          <!-- ГЕКСЫ -->
          <div
            v-for="node in researchStore.activeGrid"
            :key="node.id"
            class="hex-cell"
            :class="[
              `cell-${node.type}`,
              {
                'filled': !!node.character && node.character !== '?',
                'finished-cell': researchStore.isFinished && node.type === 'target',
                'interactive': node.type === 'empty',
                'selected-target': researchStore.selectedTablet && node.type === 'empty',
              },
            ]"
            :style="{
              left: `${getHexPosition(node.q, node.r).x}px`,
              top: `${getHexPosition(node.q, node.r).y}px`,
              width: `${researchStore.hexSize * Math.sqrt(3)}px`,
              height: `${researchStore.hexSize * 2}px`,
              marginLeft: `${-researchStore.hexSize * Math.sqrt(3) / 2}px`,
              marginTop: `${-researchStore.hexSize}px`,
            }"
            @dragover.prevent
            @drop="onDrop($event, node)"
            @click="researchStore.handleNodeClick(node)"
          >
            <div class="hex-cell-inner">
              <!-- Рунический фон для пустых клеток -->
              <div v-if="node.type === 'empty' && !node.character" class="hex-empty-rune">
                ☯
              </div>

              <!-- Символ -->
              <span class="hex-char" :style="{ fontSize: getCharFontSize(node.character) }">
                {{ node.character }}
              </span>
            </div>
          </div>
        </div>

        <!-- Пустой стол -->
        <div v-else class="board-welcome-state">
          <div class="yin-yang-large">
            ☯
          </div>
          <h2>Магический стол пустует</h2>
          <p>Выберите секретный свиток в левой панели, чтобы развернуть его на пергаменте.</p>
          <div class="instructions-card">
            <h4>Как проводить исследования:</h4>
            <ul>
              <li>Нажмите на свиток, чтобы открыть его сетку. Расположение якорей генерируется случайно, но жестко фиксируется для каждого конкретного свитка.</li>
              <li>Если свиток еще не изучен, то его истинные иероглифы и значение скрыты (секрет).</li>
              <li>Свиток с 3+ компонентами создает поле диаметром 9 клеток. Свиток с 2 компонентами (например, «毛笔») создает поле диаметром 7 клеток.</li>
              <li>Соединяйте ячейки-компоненты на краях поля с помощью иероглифов из инвентаря.</li>
              <li>Когда все крайние компоненты будут объединены единой цепочкой смежных символов, Ци активируется, секрет раскроется, и свиток будет расшифрован!</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  </main>
</template>

<style scoped lang="scss">
/* ==========================================================================
   ПРАВАЯ ОБЛАСТЬ: СТОЛ И ПЕРГАМЕНТ
   ========================================================================== */
.desk-workspace {
  flex-grow: 1;
  background: radial-gradient(circle, #2d1f15 0%, #17100a 100%);
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  overflow: hidden;
}

/* Металлические уголки */
.desk-corner {
  position: absolute;
  width: 40px;
  height: 40px;
  border: 3px solid #8c6643;
  opacity: 0.15;
  pointer-events: none;
  z-index: 1;

  &.top-left {
    top: 20px;
    left: 20px;
    border-right: none;
    border-bottom: none;
  }
  &.top-right {
    top: 20px;
    right: 20px;
    border-left: none;
    border-bottom: none;
  }
  &.bottom-left {
    bottom: 20px;
    left: 20px;
    border-right: none;
    border-top: none;
  }
  &.bottom-right {
    bottom: 20px;
    right: 20px;
    border-left: none;
    border-top: none;
  }
}

/* Пергаментный стол */
.parchment-board {
  width: 100%;
  max-width: 820px;
  height: 100%;
  max-height: 720px;
  background-color: #f7edd0;
  background-image: radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.4) 0%, rgba(220, 202, 162, 0.2) 100%);
  border: 2px solid #3c2f25;
  border-radius: 4px;
  box-shadow:
    0 10px 30px rgba(0, 0, 0, 0.6),
    inset 0 0 100px rgba(74, 59, 44, 0.25);
  display: flex;
  flex-direction: column;
  position: relative;
  padding: 24px;
  overflow: hidden;
  z-index: 2;
}

.parchment-glow-overlay {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: radial-gradient(circle at center, transparent 30%, rgba(0, 0, 0, 0.05) 100%);
  z-index: 1;
}

.parchment-header {
  border-bottom: 1px solid rgba(74, 60, 49, 0.15);
  padding-bottom: 12px;
  margin-bottom: 16px;
  text-align: center;
  position: relative;
  z-index: 2;
}

.parchment-title {
  font-family: 'Cinzel', serif;
  color: #4a3c31;
  font-size: 1.8rem;
  margin: 0 0 4px;
  letter-spacing: 0.02em;
}

.parchment-desc {
  font-family: 'Oranienbaum', serif;
  color: #735d4d;
  font-size: 0.95rem;
  max-width: 600px;
  margin: 0 auto;
  line-height: 1.4;
}

/* Рабочая зона доски */
.board-area {
  flex-grow: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  z-index: 2;
}

.hex-grid-container {
  position: relative;
  user-select: none;
}

/* Связи SVG */
.connections-svg {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 1;
}

.connection-line-bg {
  stroke: rgba(140, 115, 90, 0.15);
  stroke-width: 2.5;
  stroke-dasharray: 4 6;
}

.connection-line-active {
  stroke: #ff9f1c;
  stroke-width: 4.5;
  stroke-linecap: round;
  filter: drop-shadow(0 0 6px #e09f3e) drop-shadow(0 0 2px #ffc87c);
  animation: pulse-line 1.5s infinite alternate;
}

@keyframes pulse-line {
  0% {
    stroke-width: 4.5;
    opacity: 0.8;
  }
  100% {
    stroke-width: 6;
    opacity: 1;
  }
}

/* ГЕКСЫ */
.hex-cell {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
  z-index: 2;
  filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.15)) drop-shadow(0 0 1px rgba(74, 60, 49, 0.25));

  /* clip-path создает чистый гексагон */
  clip-path: polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%);

  &.interactive {
    cursor: pointer;

    &:hover {
      filter: drop-shadow(0 5px 12px rgba(224, 159, 62, 0.35)) drop-shadow(0 0 2px rgba(224, 159, 62, 0.6));
      transform: scale(1.05) translateY(-2px);
      z-index: 5;
    }
  }

  &.selected-target:not(.filled) {
    animation: cell-pulse-hint 1.5s infinite alternate;
  }
}

@keyframes cell-pulse-hint {
  0% {
    filter: drop-shadow(0 0 2px rgba(224, 159, 62, 0.2));
  }
  100% {
    filter: drop-shadow(0 0 8px rgba(224, 159, 62, 0.7));
  }
}

.hex-cell-inner {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  background: #ebdcb9;
  transition: background 0.3s;
}

/* Различные типы ячеек */

// Пустая ячейка
.cell-empty .hex-cell-inner {
  background: radial-gradient(circle, #ecdcb0 60%, #dfceb0 100%);
  border: 1.5px dashed rgba(74, 60, 49, 0.3); // Видна слабо из-за clip-path
}

.hex-empty-rune {
  font-size: 1.3rem;
  color: rgba(74, 60, 49, 0.08);
  pointer-events: none;
}

// Заполненная игроком ячейка
.cell-empty.filled .hex-cell-inner {
  background: linear-gradient(135deg, #4f3b2c 0%, #35261c 100%);

  .hex-char {
    color: #ebdcb0;
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.6);
  }
}

// Ячейка-Якорь (базовый компонент на границе)
.cell-anchor .hex-cell-inner {
  background: linear-gradient(135deg, #ebdcb9 0%, #c5a47e 100%);
  box-shadow: inset 0 0 12px rgba(224, 159, 62, 0.4);
}

.cell-anchor {
  filter: drop-shadow(0 0 8px rgba(224, 159, 62, 0.5)) drop-shadow(0 2px 4px rgba(0, 0, 0, 0.25));

  .hex-char {
    color: #5c4331;
    font-weight: 700;
    text-shadow: 0 1px 1px rgba(255, 255, 255, 0.5);
  }
}

// Целевая ячейка (центр)
.cell-target .hex-cell-inner {
  background: radial-gradient(circle, #3a2e24 0%, #1e150f 100%);
}

.cell-target {
  filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.4));

  .hex-char {
    color: rgba(224, 159, 62, 0.5);
    font-size: 1.8rem;
    font-family: 'Cinzel', serif;
    animation: target-text-pulse 2s infinite alternate;
  }
}

// Целевая ячейка при победе
.finished-cell .hex-cell-inner {
  background: radial-gradient(circle, #ffd700 0%, #a26922 100%) !important;
}

.finished-cell {
  filter: drop-shadow(0 0 15px #ffd700) !important;
  animation: final-pulse 2.5s infinite alternate;

  .hex-char {
    color: #1c1005 !important;
    font-weight: 700;
    text-shadow: 0 1px 2px rgba(255, 255, 255, 0.3) !important;
    animation: none !important;
  }
}

@keyframes target-text-pulse {
  0% {
    opacity: 0.4;
    transform: scale(0.95);
  }
  100% {
    opacity: 0.8;
    transform: scale(1.05);
  }
}

@keyframes final-pulse {
  0% {
    transform: scale(1);
    filter: drop-shadow(0 0 15px #ffd700);
  }
  100% {
    transform: scale(1.06);
    filter: drop-shadow(0 0 25px #ffd700) drop-shadow(0 0 5px #e09f3e);
  }
}

/* Символика и координаты в гексе */
.hex-char {
  font-family: 'Kaiti', 'KaiTi', 'Cinzel', serif;
  z-index: 2;
  transition: all 0.2s;
  text-align: center;
  line-height: 1.1;
  display: block;
}

/* Приветственный экран стола */
.board-welcome-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #4a3c31;
  text-align: center;
  max-width: 500px;
  padding: 40px 20px;

  h2 {
    font-family: 'Cinzel', serif;
    font-size: 1.8rem;
    margin: 16px 0 8px;
    color: #5c4331;
  }

  p {
    font-family: 'Oranienbaum', serif;
    font-size: 1.05rem;
    color: #735d4d;
    line-height: 1.4;
    margin-bottom: 24px;
  }
}

.yin-yang-large {
  font-size: 4.5rem;
  color: rgba(74, 60, 49, 0.15);
  animation: rotate-yin-yang 20s infinite linear;
}

@keyframes rotate-yin-yang {
  0% {
    transform: rotate(0deg);
  }
  100% {
    transform: rotate(360deg);
  }
}

.instructions-card {
  background: rgba(74, 60, 49, 0.04);
  border: 1px solid rgba(74, 60, 49, 0.1);
  border-radius: 6px;
  padding: 16px;
  text-align: left;

  h4 {
    margin-top: 0;
    margin-bottom: 8px;
    font-family: 'Cinzel', serif;
    color: #5c4331;
    font-size: 0.85rem;
    text-transform: uppercase;
  }

  ul {
    margin: 0;
    padding-left: 18px;
    font-size: 0.8rem;
    color: #735d4d;
    display: flex;
    flex-direction: column;
    gap: 6px;
    line-height: 1.35;
  }
}
</style>
