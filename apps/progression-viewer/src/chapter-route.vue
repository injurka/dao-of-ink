<script setup lang="ts">
import type { ProgressionStepData } from '@dao-of-ink/data'
import type { TutorialFrame } from './tutorial-scenario'
import { computed, ref } from 'vue'
import { getGlyphs } from './scenario'
import { tutorialRoute } from './tutorial-scenario'

interface Props {
  steps: readonly ProgressionStepData[]
  step: ProgressionStepData
  frame?: TutorialFrame
}

const props = defineProps<Props>()
const showAll = ref(false)
const rows = computed(() => props.steps.map(step => ({
  step,
  frames: tutorialRoute.filter(frame => frame.step.id === step.id),
})))
</script>

<template>
  <nav class="route-panel panel" aria-labelledby="route-heading">
    <header class="route-panel-heading">
      <div>
        <h2 id="route-heading">
          Последовательность
        </h2>
        <span>{{ steps.length }} шагов</span>
      </div>
      <button
        v-if="frame"
        class="timeline-toggle"
        type="button"
        :aria-pressed="showAll"
        @click="showAll = !showAll"
      >
        Все этапы
      </button>
    </header>
    <ol class="timeline">
      <li v-for="row in rows" :key="row.step.id" :class="{ 'timeline-selected': row.step.id === step.id }">
        <a
          class="timeline-step"
          :href="`#${row.step.id}`"
          :aria-current="row.step.id === step.id && !frame ? 'step' : undefined"
        >
          <span class="timeline-number">{{ String(row.step.shift).padStart(2, '0') }}</span>
          <span class="timeline-title">{{ row.step.title }}<small v-if="row.step.optional">Необязательный</small></span>
          <span v-if="row.step.newCharacters.length" class="timeline-glyph" lang="zh">{{ getGlyphs(row.step.newCharacters) }}</span>
        </a>
        <ol v-if="row.frames.length && (showAll || row.step.id === step.id)" class="timeline-events">
          <li v-for="event in row.frames" :key="event.id">
            <a :href="`#${event.step.id}/${event.id}`" :aria-current="event.step.id === step.id && event.id === frame?.id ? 'step' : undefined">
              <span>{{ event.title }}</span>
            </a>
          </li>
        </ol>
      </li>
    </ol>
  </nav>
</template>
