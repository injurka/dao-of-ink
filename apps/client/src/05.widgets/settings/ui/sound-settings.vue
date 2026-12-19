<script setup lang="ts">
import { useSoundscape } from '~/02.shared/composables/use-soundscape'
import { preferences } from '~/02.shared/lib/game-preferences'
import { playUiSound } from '~/02.shared/lib/ui-sound'

const soundscape = useSoundscape()

const channels = [
  { key: 'ambience', level: 'ambienceVolume', name: 'Окружение' },
  { key: 'music', level: 'musicVolume', name: 'Музыка' },
  { key: 'actions', level: 'actionVolume', name: 'Действия' },
] as const

function preview(channel: typeof channels[number]['key']) {
  if (channel === 'music')
    soundscape?.previewMusic()
  else if (channel === 'actions')
    playUiSound('wood')
}
</script>

<template>
  <section class="mt-4 rounded-xl border border-amber-200/16 bg-black/20 p-3 text-xs" aria-label="Звук">
    <label class="flex items-center justify-between gap-3 text-sm font-bold text-amber-100">
      Звуки игры
      <input v-model="preferences.sound" class="size-5 accent-amber-400" type="checkbox">
    </label>
    <p class="mb-1 mt-1 text-[11px] leading-snug text-amber-200/80">
      {{ soundscape?.label.value }}
    </p>

    <fieldset class="m-0 grid min-w-0 border-0 p-0 disabled:opacity-45" :disabled="!preferences.sound">
      <div v-for="channel in channels" :key="channel.key" class="sound-row">
        <label class="flex items-center gap-2 py-1.5">
          <input v-model="preferences[channel.key]" class="size-4 accent-amber-400" type="checkbox">
          <span>{{ channel.name }}</span>
        </label>
        <input
          v-model.number="preferences[channel.level]"
          type="range"
          min="0"
          max="100"
          step="5"
          :aria-label="`Громкость · ${channel.name}`"
          :disabled="!preferences[channel.key]"
          class="h-8 min-w-0 w-full accent-amber-400 disabled:opacity-35"
          @change="preview(channel.key)"
        >
        <span class="text-right font-mono text-amber-100/85">{{ preferences[channel.level] }}%</span>
      </div>
    </fieldset>

    <label class="sound-row mt-1 border-t border-amber-100/15 pt-1.5">
      <span>Произношение</span>
      <input
        v-model.number="preferences.speechVolume"
        type="range"
        min="5"
        max="100"
        step="5"
        aria-label="Громкость произношения"
        class="h-8 min-w-0 w-full accent-amber-400"
      >
      <span class="text-right font-mono text-amber-100/85">{{ preferences.speechVolume }}%</span>
    </label>
    <p class="m-0 text-[11px] leading-snug text-stone-400">
      Произношение работает отдельно. Во время речи фон стихает.
    </p>
  </section>
</template>

<style scoped>
.sound-row {
  display: grid;
  grid-template-columns: 8.25em minmax(0, 1fr) 3.2em;
  align-items: center;
  gap: 0.6em;
}
</style>
