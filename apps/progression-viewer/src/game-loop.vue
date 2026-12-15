<script setup lang="ts">
import type { TutorialFrame } from './tutorial-scenario'
import { tutorialRoute } from './tutorial-scenario'

const learn = tutorialRoute.find(frame => frame.stage === 'water-lesson')
const write = tutorialRoute.find(frame => frame.stage === 'water-writing')
const branches = [
  { stage: 'water-sale', label: 'Продать гостю', result: 'Медь и Дао' },
  { stage: 'moon-barter', label: 'Обменять на урок', result: 'Новый знак · 月' },
  { stage: 'ming-scroll', label: 'Решить свиток', result: 'Составной знак · 明' },
  { stage: 'svo-assembly', label: 'Собрать фразу', result: 'Амулет · 你买水' },
].map(branch => ({
  ...branch,
  frame: tutorialRoute.find(frame => frame.stage === branch.stage && frame.id === frame.stage),
}))

function href(frame: TutorialFrame | undefined) {
  return frame ? `#${frame.step.id}/${frame.id}` : '#ch0-step01'
}
</script>

<template>
  <section class="panel game-loop" aria-labelledby="loop-heading">
    <header class="panel-header">
      <h2 id="loop-heading">
        Куда идут таблички
      </h2>
    </header>
    <div class="loop-flow">
      <a class="loop-node" :href="href(learn)"><strong>Выучить знак</strong><small>Урок каллиграфа</small></a>
      <span class="loop-arrow" aria-hidden="true">→</span>
      <a class="loop-node loop-node--hub" :href="href(write)"><strong>Написать знак</strong><small>Табличка на полке</small></a>
      <ul class="loop-branches">
        <li v-for="branch in branches" :key="branch.stage">
          <a class="loop-node" :href="href(branch.frame)"><strong>{{ branch.label }}</strong><small>{{ branch.result }}</small></a>
        </li>
      </ul>
    </div>
  </section>
</template>
