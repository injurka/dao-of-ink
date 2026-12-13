<script setup lang="ts">
import type { ProgressionStepData } from '@dao-of-ink/data'
import { computed } from 'vue'

interface ChapterEntry {
  number: number
  title: string
  steps: ProgressionStepData[]
}

interface Props {
  chapters: readonly ChapterEntry[]
  currentStepId: string
  stageCounts: ReadonlyMap<string, number>
}

const props = defineProps<Props>()

const totalSteps = computed(() => props.chapters.reduce((sum, entry) => sum + entry.steps.length, 0))
</script>

<template>
  <section class="panel campaign-map" aria-labelledby="campaign-map-heading">
    <header class="panel-header">
      <div>
        <h2 id="campaign-map-heading">
          Весь маршрут кампании
        </h2>
        <p>Каждый шаг плана и все этапы обучения главы 0. Любой шаг открывается сразу.</p>
      </div>
      <span class="panel-count">{{ totalSteps }}</span>
    </header>

    <ol class="campaign-chapters">
      <li
        v-for="entry in chapters"
        :key="entry.number"
        :class="{ 'campaign-chapter--current': entry.steps.some(step => step.id === currentStepId) }"
      >
        <a class="campaign-chapter" :href="`#${entry.steps[0]?.id}`">
          <span class="campaign-chapter-index">{{ String(entry.number).padStart(2, '0') }}</span>
          <strong>{{ entry.title }}</strong>
          <small>{{ entry.steps.length }} шагов</small>
        </a>
        <ol class="campaign-steps">
          <li v-for="step in entry.steps" :key="step.id">
            <a
              :href="`#${step.id}`"
              :aria-current="step.id === currentStepId ? 'step' : undefined"
            >
              <span class="campaign-step-index">{{ String(step.shift).padStart(2, '0') }}</span>
              <span class="campaign-step-title">{{ step.title }}</span>
              <span v-if="stageCounts.get(step.id)" class="count">{{ stageCounts.get(step.id) }} эт.</span>
            </a>
          </li>
        </ol>
      </li>
    </ol>
  </section>
</template>
