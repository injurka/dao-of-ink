<script setup lang="ts">
import type { ProgressionStepData } from '@dao-of-ink/data'
import type { ProgressionState } from '@dao-of-ink/domain'
import type { TutorialFrame } from './tutorial-scenario'
import { getSpellFormulaById } from '@dao-of-ink/domain'
import { computed } from 'vue'
import CharacterConnection from './character-connection.vue'
import {
  characterById,
  getActionLabel,
  getRequirements,
  getStepConnections,
  scrollById,
  sectionNames,
} from './scenario'

interface Props {
  step: ProgressionStepData
  progression: ProgressionState
  tutorial: TutorialFrame | undefined
}

const props = defineProps<Props>()
const emit = defineEmits<{ action: [id: string] }>()

const requirements = computed(() => getRequirements(props.step, props.progression))
const connections = computed(() => getStepConnections(props.step))
const formula = computed(() => props.step.grants?.formula ? getSpellFormulaById(props.step.grants.formula) : undefined)
const scroll = computed(() => props.step.grants?.scroll ? scrollById.get(props.step.grants.scroll) : undefined)
</script>

<template>
  <section class="panel step-details" aria-labelledby="step-heading">
    <header class="panel-header">
      <div>
        <p class="eyebrow">
          {{ tutorial ? `День ${tutorial.day} · этап обучения` : `Шаг ${step.shift}${step.optional ? ' · необязательный' : ''}` }}
        </p>
        <h2 id="step-heading">
          {{ tutorial?.title ?? step.title }}
        </h2>
      </div>
      <code class="step-id">{{ step.id }}<template v-if="tutorial"> · {{ tutorial.stage }}</template></code>
    </header>

    <p v-if="tutorial" class="tutorial-action">
      {{ tutorial.action }}
    </p>

    <section class="detail-block">
      <h3>Условия перехода</h3>
      <ol class="requirement-list">
        <li
          v-for="requirement in requirements"
          :key="requirement.actions.join('|')"
          :class="{ 'requirement--done': requirement.done }"
        >
          <span class="requirement-indicator" :aria-label="requirement.done ? 'Выполнено' : 'Ожидает'">{{ requirement.done ? '✓' : '○' }}</span>
          <div class="requirement-actions">
            <template v-for="(id, index) in requirement.actions" :key="id">
              <span v-if="index" class="requirement-or">или</span>
              <button
                v-if="!tutorial && !requirement.done"
                type="button"
                class="action-button"
                :aria-label="`Засчитать ${getActionLabel(id)}`"
                @click="emit('action', id)"
              >
                {{ getActionLabel(id) }}
              </button>
              <span v-else>{{ getActionLabel(id) }}</span>
            </template>
          </div>
          <small v-if="requirement.target > 1">{{ Math.min(requirement.current, requirement.target) }}/{{ requirement.target }}</small>
        </li>
      </ol>
    </section>

    <section v-if="step.newCharacters.length || scroll || formula || step.grants?.sections?.length" class="detail-block">
      <h3>Что открывает шаг</h3>
      <div v-if="step.newCharacters.length" class="glyph-cards">
        <div v-for="id in step.newCharacters" :key="id" class="glyph-card">
          <span class="glyph-tile" lang="zh">{{ characterById.get(id)?.char ?? id }}</span>
          <span>
            <strong>{{ characterById.get(id)?.pinyin }}</strong>
            <small>{{ characterById.get(id)?.translation }}</small>
          </span>
        </div>
      </div>
      <CharacterConnection
        v-for="{ character, label } in connections"
        :key="character.id"
        :character="character"
        :label="label"
      />
      <p v-if="formula" class="formula-line">
        <strong>{{ formula.title }}</strong>
        <span lang="zh">{{ formula.exampleChinese }}</span>
      </p>
      <div v-if="step.grants?.sections?.length" class="tags">
        <span v-for="section in step.grants.sections" :key="section">{{ sectionNames[section] }}</span>
      </div>
    </section>
  </section>
</template>
