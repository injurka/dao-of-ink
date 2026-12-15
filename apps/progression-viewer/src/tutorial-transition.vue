<script setup lang="ts">
import type { TutorialFrame } from './tutorial-scenario'
import { FIRST_AMULET_CHARACTERS, getSpellFormulaById } from '@dao-of-ink/domain'
import { computed } from 'vue'
import { characterById, getGlyphs, scrollById } from './scenario'

interface Props {
  frame: TutorialFrame
  nextTitle: string
}

const props = defineProps<Props>()

const newSigns = computed(() => props.frame.after.unlockedCharacters.filter(id => !props.frame.unlockedCharacters.includes(id)))
const newScrolls = computed(() => props.frame.after.ownedScrollIds.filter(id => !props.frame.ownedScrollIds.includes(id)))
const newAmulets = computed(() => props.frame.after.craftedAmulets.filter(text => !props.frame.craftedAmulets.includes(text)))
const newFormula = computed(() => !props.frame.ownsSvo && props.frame.after.ownsSvo ? getSpellFormulaById('F-svo') : undefined)
const tabletRows = computed(() => [...new Set([...Object.keys(props.frame.tablets), ...Object.keys(props.frame.after.tablets)])]
  .map(id => ({
    id,
    glyph: characterById.get(id)?.char ?? id,
    before: props.frame.tablets[id] ?? 0,
    after: props.frame.after.tablets[id] ?? 0,
  }))
  .filter(row => row.before !== row.after))
const reputationDelta = computed(() => props.frame.after.reputation - props.frame.reputation)
const dayChanged = computed(() => props.frame.after.day !== props.frame.day)
const hasChanges = computed(() => tabletRows.value.length || newSigns.value.length || newScrolls.value.length
  || newAmulets.value.length || newFormula.value || reputationDelta.value || dayChanged.value)
</script>

<template>
  <section class="panel transition-panel" aria-labelledby="transition-heading">
    <header class="panel-header">
      <h2 id="transition-heading">
        Что меняется
      </h2>
    </header>
    <div v-if="frame.step.shift === 8" class="phrase-flow">
      <div v-for="(id, index) in FIRST_AMULET_CHARACTERS" :key="id" class="phrase-slot">
        <span class="glyph-tile" :class="{ 'glyph-tile--missing': !frame.tablets[id] }" lang="zh">{{ characterById.get(id)?.char }}</span>
        <small>{{ ['Кто', 'Действие', 'Что'][index] }}</small>
      </div>
      <span aria-hidden="true">→</span>
      <div class="phrase-result">
        <strong lang="zh">{{ getGlyphs(FIRST_AMULET_CHARACTERS).replaceAll(' ', '') }}</strong>
        <small>{{ frame.ownsSvo ? 'Амулет' : 'Фраза для трафарета' }}</small>
      </div>
    </div>
    <div v-if="hasChanges" class="transition-body">
      <ul v-if="newSigns.length || newScrolls.length || newAmulets.length || newFormula || reputationDelta || dayChanged" class="outcomes">
        <li v-for="id in newSigns" :key="id">
          <span>Изучен знак</span>
          <strong><span lang="zh">{{ characterById.get(id)?.char }}</span> · {{ characterById.get(id)?.translation }}</strong>
        </li>
        <li v-for="id in newScrolls" :key="id">
          <span>Получен свиток</span><strong>{{ scrollById.get(id)?.title }}</strong>
        </li>
        <li v-if="newFormula">
          <span>Получен трафарет</span><strong>{{ newFormula.shortTitle }}</strong>
        </li>
        <li v-for="text in newAmulets" :key="text">
          <span>Запечатан амулет</span><strong lang="zh">{{ text }}</strong>
        </li>
        <li v-if="reputationDelta">
          <span>Дао</span><strong>{{ frame.reputation }} → {{ frame.after.reputation }} <small>+{{ reputationDelta }}</small></strong>
        </li>
        <li v-if="dayChanged">
          <span>Игровой день</span><strong>{{ frame.day }} → {{ frame.after.day }}</strong>
        </li>
      </ul>
      <table v-if="tabletRows.length" class="change-table">
        <thead>
          <tr>
            <th scope="col">
              Таблички
            </th><th scope="col">
              До
            </th><th scope="col">
              После
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in tabletRows" :key="row.id">
            <th scope="row" lang="zh">
              {{ row.glyph }}
            </th><td>{{ row.before }}</td><td>{{ row.after }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-else class="transition-body">
      <p class="transition-note">
        Станет доступно действие «{{ nextTitle }}».
      </p>
    </div>
  </section>
</template>
