<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import { computed } from 'vue'
import { characterSource, getComponents } from './scenario'
import { tutorialRoute } from './tutorial-scenario'

interface Props {
  character: CharacterData
  label: string
}

const props = defineProps<Props>()

const components = computed(() => getComponents(props.character.components).map((component) => {
  const lesson = tutorialRoute.find(frame => !frame.unlockedCharacters.includes(component.id)
    && frame.after.unlockedCharacters.includes(component.id))

  return {
    ...component,
    source: lesson ? `${lesson.step.id}/${lesson.id}` : characterSource.get(component.id)?.id,
  }
}))
</script>

<template>
  <div class="connection">
    <span class="connection-components">
      <template v-for="(component, index) in components" :key="`${component.id}-${index}`">
        <span v-if="index" aria-hidden="true">+</span>
        <a
          v-if="component.source"
          class="glyph-tile"
          :href="`#${component.source}`"
          :title="`Перейти к открытию ${component.char}`"
          lang="zh"
        >{{ component.char }}</a>
        <span v-else class="glyph-tile" lang="zh">{{ component.char }}</span>
      </template>
    </span>
    <span class="connection-arrow" aria-label="Образуют">→</span>
    <span class="glyph-tile glyph-tile--result" lang="zh" :title="character.translation">{{ character.char }}</span>
    <small>{{ label }}</small>
  </div>
</template>
