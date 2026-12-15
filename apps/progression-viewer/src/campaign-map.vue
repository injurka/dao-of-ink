<script setup lang="ts">
import { computed, ref } from 'vue'
import GameLoop from './game-loop.vue'
import { chapters, getGlyphs, storyScenes } from './scenario'

type Metric = 'steps' | 'signs' | 'scenes'

interface Props {
  chapter: number
}

defineProps<Props>()

const metrics = { steps: 'Шаги плана', signs: 'Новые знаки', scenes: 'Сюжетные встречи' }
const metric = ref<Metric>('steps')
const query = ref('')
const expanded = ref<number | null>(null)

const rows = computed(() => chapters.map(entry => ({
  ...entry,
  glyphs: getGlyphs(entry.steps.flatMap(step => step.newCharacters)),
  counts: {
    steps: entry.steps.length,
    signs: new Set(entry.steps.flatMap(step => step.newCharacters)).size,
    scenes: storyScenes.filter(customer => customer.campaign?.chapter === entry.number).length,
  },
})))
const totals = computed(() => ({
  steps: rows.value.reduce((sum, entry) => sum + entry.counts.steps, 0),
  signs: new Set(chapters.flatMap(entry => entry.steps.flatMap(step => step.newCharacters))).size,
  scenes: storyScenes.length,
}))
const maximum = computed(() => Math.max(1, ...rows.value.map(entry => entry.counts[metric.value])))
const filtered = computed(() => {
  const search = query.value.trim().toLocaleLowerCase('ru')

  if (!search)
    return rows.value

  return rows.value.flatMap((entry) => {
    const matchesChapter = `${entry.number} ${entry.title}`.toLocaleLowerCase('ru').includes(search)
    const steps = matchesChapter
      ? entry.steps
      : entry.steps.filter(step =>
          `${step.title} ${step.id} ${getGlyphs(step.newCharacters)}`.toLocaleLowerCase('ru').includes(search))

    return steps.length ? [{ ...entry, steps }] : []
  })
})
</script>

<template>
  <div class="campaign-view">
    <section class="metrics" aria-label="Объём кампании">
      <dl><dt>Главы</dt><dd>{{ chapters.length }}</dd></dl>
      <dl v-for="(label, name) in metrics" :key="name">
        <dt>{{ label }}</dt><dd>{{ totals[name] }}</dd>
      </dl>
    </section>
    <section class="panel chart" aria-labelledby="chart-heading">
      <header class="panel-header">
        <div>
          <h2 id="chart-heading">
            Наполнение глав
          </h2>
          <p>Выбери главу на диаграмме, чтобы открыть её маршрут.</p>
        </div>
        <div class="segmented" aria-label="Показатель диаграммы">
          <button
            v-for="(label, name) in metrics"
            :key="name"
            type="button"
            :aria-pressed="metric === name"
            @click="metric = name"
          >
            {{ label }}
          </button>
        </div>
      </header>
      <ol class="chart-bars" :aria-label="metrics[metric]">
        <li v-for="entry in rows" :key="entry.number">
          <a :href="`#${entry.steps[0]?.id}`" :class="{ 'chart-current': entry.number === chapter }">
            <span class="chart-label"><small>{{ String(entry.number).padStart(2, '0') }}</small> {{ entry.title }}</span>
            <span class="bar-track" aria-hidden="true"><span class="bar" :style="{ width: `${entry.counts[metric] / maximum * 100}%` }" /></span>
            <strong>{{ entry.counts[metric] }}</strong>
          </a>
        </li>
      </ol>
    </section>
    <GameLoop />
    <section class="panel chapter-index" aria-labelledby="index-heading">
      <header class="panel-header">
        <h2 id="index-heading">
          Указатель шагов
        </h2>
        <label><span class="sr-only">Поиск по главе, шагу или знаку</span><input v-model="query" type="search" placeholder="Поиск по названию или знаку"></label>
      </header>
      <p v-if="!filtered.length" class="empty" role="status">
        Ничего не найдено.
      </p>
      <ol v-else class="index-list">
        <li v-for="entry in filtered" :key="entry.number">
          <component
            :is="query.trim() ? 'div' : 'button'"
            class="index-toggle"
            :type="query.trim() ? undefined : 'button'"
            :aria-expanded="query.trim() ? undefined : expanded === entry.number"
            :aria-controls="query.trim() ? undefined : `index-chapter-${entry.number}`"
            @click="!query.trim() && (expanded = expanded === entry.number ? null : entry.number)"
          >
            <small>{{ String(entry.number).padStart(2, '0') }}</small>
            <strong>{{ entry.title }}</strong>
            <span lang="zh">{{ entry.glyphs }}</span>
            <span v-if="!query.trim()" class="index-symbol" aria-hidden="true">{{ expanded === entry.number ? '−' : '+' }}</span>
          </component>
          <ol v-show="query.trim() || expanded === entry.number" :id="`index-chapter-${entry.number}`" class="index-steps">
            <li v-for="item in entry.steps" :key="item.id">
              <a :href="`#${item.id}`">{{ item.shift }}. {{ item.title }} <span lang="zh">{{ getGlyphs(item.newCharacters) }}</span></a>
            </li>
          </ol>
        </li>
      </ol>
    </section>
  </div>
</template>
