<script setup lang="ts">
import { progressionPlan } from '@dao-of-ink/data'
import { createProgressionState, getSpellFormulaById, isStepComplete, recordProgressionAction } from '@dao-of-ink/domain'
import { computed, onMounted, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import CampaignMap from './campaign-map.vue'
import CharacterConnection from './character-connection.vue'
import {
  chapters,
  characterById,
  getCustomerRequest,
  getGlyphs,
  getTutorialVisitors,
  makeStepScenario,
  previewCombinations,
  previewShop,
  scrollById,
  storyScenes,
  visitSource,
} from './scenario'
import ShopPreview from './shop-preview.vue'
import StepDetails from './step-details.vue'
import { tutorialRoute } from './tutorial-scenario'

const graph = useTemplateRef<HTMLOListElement>('graph')

const route = ref(window.location.hash.slice(1))
const day = ref(2)
const reputation = ref(10)
const knownIds = ref<string[]>([])
const formulaIds = ref<string[]>([])
const completedScrollIds = ref<string[]>([])
const storyCount = ref(0)
const storyCompletedToday = ref(false)
const progression = ref(createProgressionState())

const step = computed(() => progressionPlan.find(step => step.id === route.value.split('/')[0]) ?? progressionPlan[0]!)
const chapter = computed(() => chapters.find(chapter => chapter.number === step.value.chapter)!)
const chapterScenes = computed(() => storyScenes.filter(customer => customer.campaign?.chapter === chapter.value.number))
const tutorialFrames = computed(() => tutorialRoute.filter(frame => frame.step.id === step.value.id))
const tutorial = computed(() => tutorialFrames.value.find(frame => frame.id === route.value.split('/')[1]) ?? tutorialFrames.value[0])
const sample = computed(() => makeStepScenario(step.value))
const editableSigns = computed(() => [...new Set([...sample.value.characterIds, ...step.value.newCharacters])])
const stepIndex = computed(() => progressionPlan.indexOf(step.value))
const frameIndex = computed(() => tutorial.value ? tutorialRoute.indexOf(tutorial.value) : -1)
const previous = computed(() => {
  if (frameIndex.value > 0) {
    const frame = tutorialRoute[frameIndex.value - 1]!

    return `${frame.step.id}/${frame.id}`
  }

  const previousStep = progressionPlan[stepIndex.value - 1]

  if (!previousStep)
    return undefined

  if (previousStep.chapter === 0) {
    const lastFrame = tutorialRoute.filter(frame => frame.step.id === previousStep.id).at(-1)

    return lastFrame ? `${previousStep.id}/${lastFrame.id}` : previousStep.id
  }

  return previousStep.id
})
const next = computed(() => {
  if (frameIndex.value >= 0 && frameIndex.value < tutorialRoute.length - 1) {
    const frame = tutorialRoute[frameIndex.value + 1]!

    return `${frame.step.id}/${frame.id}`
  }

  return progressionPlan[stepIndex.value + 1]?.id
})
const shop = computed(() => tutorial.value
  ? null
  : previewShop({
      step: step.value,
      progression: progression.value,
      day: Math.max(1, Math.floor(Number(day.value) || 1)),
      reputation: Math.max(0, Math.floor(Number(reputation.value) || 0)),
      characterIds: knownIds.value,
      formulaIds: formulaIds.value,
      completedScrollIds: completedScrollIds.value,
      storyCount: storyCount.value,
      storyCompletedToday: storyCompletedToday.value,
    }))
const visits = computed(() => tutorial.value ? getTutorialVisitors(tutorial.value) : (shop.value?.queue ?? []))
const currentProgression = computed(() => tutorial.value?.progression ?? progression.value)
const isComplete = computed(() => isStepComplete(step.value, currentProgression.value))
const knownCount = computed(() => tutorial.value?.unlockedCharacters.length ?? knownIds.value.length)
const combinations = computed(() => previewCombinations(
  step.value,
  currentProgression.value,
  tutorial.value?.unlockedCharacters ?? knownIds.value,
  tutorial.value ? [] : completedScrollIds.value,
  tutorial.value,
))
const stageCounts = computed(() => {
  const counts = new Map<string, number>()

  for (const frame of tutorialRoute)
    counts.set(frame.step.id, (counts.get(frame.step.id) ?? 0) + 1)

  return counts
})
const tabletGlyphs = computed(() => Object.entries(tutorial.value?.tablets ?? {})
  .filter(([, count]) => count > 0)
  .map(([id]) => characterById.get(id)?.char ?? id)
  .join(' '))

watch(step, resetPreview, { immediate: true })
watch([step, graph], () => {
  const active = graph.value?.querySelector('[aria-current="step"]')
  active?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}, { flush: 'post' })

function resetPreview() {
  day.value = sample.value.day
  reputation.value = 10
  knownIds.value = [...sample.value.characterIds]
  formulaIds.value = [...sample.value.formulaIds]
  completedScrollIds.value = [...sample.value.completedScrollIds]
  storyCount.value = sample.value.storyCount
  storyCompletedToday.value = false
  progression.value = sample.value.progression
}
function recordAction(id: string) {
  const updated = recordProgressionAction(progression.value, id)

  if (updated === progression.value)
    return

  progression.value = updated
  const [kind, subject] = id.split(':', 2)
  let newCharacterId: string | undefined

  if (kind === 'scroll') {
    completedScrollIds.value = [...new Set([...completedScrollIds.value, subject])]
    newCharacterId = scrollById.get(subject)?.targetCharacterId
  }
  else if (kind === 'trace' || kind === 'lesson') {
    newCharacterId = subject
  }

  if (newCharacterId && !knownIds.value.includes(newCharacterId))
    knownIds.value.push(newCharacterId)
}
function syncRoute() {
  route.value = window.location.hash.slice(1)
}

onMounted(() => window.addEventListener('hashchange', syncRoute))
onUnmounted(() => window.removeEventListener('hashchange', syncRoute))
</script>

<template>
  <div class="workspace">
    <aside class="sidebar">
      <a class="brand" href="#ch0-step01">
        <span class="brand-seal" aria-hidden="true">印</span>
        <span>Dao of Ink <small>Псевдо-сендбокс</small></span>
      </a>
      <nav aria-label="Главы кампании">
        <h2>Главы кампании</h2>
        <ol class="chapter-nav">
          <li v-for="entry in chapters" :key="entry.number">
            <a
              :href="`#${entry.steps[0]?.id}`"
              :aria-current="entry.number === chapter.number ? 'page' : undefined"
            >
              <span class="chapter-index">{{ String(entry.number).padStart(2, '0') }}</span>
              <span>{{ entry.title }}</span>
            </a>
          </li>
        </ol>
      </nav>
    </aside>

    <main>
      <header class="main-header">
        <div>
          <p class="eyebrow">
            Глава {{ String(chapter.number).padStart(2, '0') }}
          </p>
          <h1>{{ chapter.title }}</h1>
        </div>
        <div class="header-counts" aria-label="Сведения о главе">
          <span><strong>{{ chapter.steps.length }}</strong> шагов</span>
          <span><strong>{{ chapter.steps.reduce((sum, item) => sum + item.newCharacters.length, 0) }}</strong> новых знаков</span>
        </div>
      </header>

      <section class="panel map-panel" aria-labelledby="graph-heading">
        <header class="panel-header">
          <div>
            <h2 id="graph-heading">
              Маршрут главы
            </h2>
            <p>Выбери шаг, чтобы увидеть условия и доступный контент.</p>
          </div>
          <div class="route-controls" aria-label="Переход по маршруту">
            <a
              v-if="previous"
              class="control"
              :href="`#${previous}`"
              aria-label="Предыдущий этап"
            >←</a>
            <a v-if="next" class="control control--primary" :href="`#${next}`">Дальше <span aria-hidden="true">→</span></a>
            <span v-else class="route-end">Конец кампании</span>
          </div>
        </header>
        <ol ref="graph" class="route-graph" aria-label="Шаги главы">
          <li v-for="item in chapter.steps" :key="item.id">
            <a
              class="graph-node"
              :href="`#${item.id}`"
              :aria-current="item.id === step.id ? 'step' : undefined"
            >
              <span class="node-index">{{ String(item.shift).padStart(2, '0') }}</span>
              <strong>{{ item.title }}</strong>
              <span v-if="item.newCharacters.length" class="node-glyphs" lang="zh">{{ getGlyphs(item.newCharacters) }}</span>
            </a>
          </li>
        </ol>
        <nav v-if="tutorial" class="tutorial-nav" aria-label="Этапы обучения внутри шага">
          <a
            v-for="frame in tutorialFrames"
            :key="frame.id"
            :href="`#${step.id}/${frame.id}`"
            :aria-current="frame.id === tutorial.id ? 'step' : undefined"
          >{{ frame.title }}</a>
        </nav>
      </section>

      <div class="details-grid">
        <div class="detail-column">
          <StepDetails
            :step="step"
            :progression="currentProgression"
            :tutorial="tutorial"
            @action="recordAction"
          />
          <section v-if="combinations.length" class="panel" aria-labelledby="combination-heading">
            <header class="panel-header">
              <div>
                <h2 id="combination-heading">
                  Доступные сочетания
                </h2>
                <p>По известным знакам. Для сборки понадобятся таблички.</p>
              </div>
              <span class="panel-count">{{ combinations.length }}</span>
            </header>
            <div class="combination-list">
              <CharacterConnection
                v-for="{ character, label } in combinations"
                :key="character.id"
                :character="character"
                :label="label"
              />
            </div>
          </section>
          <section v-if="chapterScenes.length" class="panel story-panel" aria-labelledby="story-heading">
            <header class="panel-header">
              <h2 id="story-heading">
                Сюжетные встречи главы
              </h2>
              <span class="panel-count">{{ chapterScenes.length }}</span>
            </header>
            <ol class="chapter-scenes">
              <li v-for="customer in chapterScenes" :key="customer.id">
                <span>
                  <a v-if="visitSource.has(customer.id)" :href="`#${visitSource.get(customer.id)?.id}`">
                    <strong>{{ customer.campaign?.sceneTitle }} <span aria-hidden="true">↗</span></strong>
                  </a>
                  <strong v-else>{{ customer.campaign?.sceneTitle }}</strong>
                  <small>
                    {{ customer.name }}
                    <template v-if="!visitSource.has(customer.id)">
                      · с дня {{ customer.campaign?.minDay }}
                    </template>
                  </small>
                </span>
                <span class="candidate-request" lang="zh">{{ getCustomerRequest(customer) }}</span>
              </li>
            </ol>
          </section>
        </div>

        <div class="detail-column">
          <ShopPreview
            v-model:day="day"
            :visits="visits"
            :preview="shop"
          />
          <section class="panel setup-panel" aria-labelledby="scenario-heading">
            <header class="panel-header">
              <div>
                <h2 id="scenario-heading">
                  {{ tutorial ? 'Состояние игрока' : 'Условия симуляции' }}
                </h2>
                <p v-if="!tutorial">
                  Открытия предыдущих шагов учтены в исходном наборе.
                </p>
              </div>
              <button
                v-if="!tutorial"
                class="control"
                type="button"
                @click="resetPreview"
              >
                Сбросить
              </button>
            </header>

            <template v-if="tutorial">
              <dl class="facts">
                <div><dt>Игровой день</dt><dd>{{ tutorial.day }}</dd></div>
                <div><dt>Дао</dt><dd>{{ tutorial.reputation }}</dd></div>
                <div>
                  <dt>Известные знаки</dt><dd lang="zh">
                    {{ getGlyphs(tutorial.unlockedCharacters) || '—' }}
                  </dd>
                </div>
                <div>
                  <dt>Таблички на полке</dt><dd lang="zh">
                    {{ tabletGlyphs || '—' }}
                  </dd>
                </div>
                <div v-if="tutorial.ownsSvo">
                  <dt>Формула</dt>
                  <dd>{{ getSpellFormulaById('F-svo')?.shortTitle }}</dd>
                </div>
              </dl>
            </template>
            <template v-else>
              <div class="fields">
                <label>Дао <input
                  v-model.number="reputation"
                  type="number"
                  min="0"
                  step="1"
                ></label>
              </div>
              <label class="select-field">
                Сюжетный журнал
                <select v-model.number="storyCount">
                  <option :value="0">Сюжетные сделки ещё не совершены</option>
                  <option
                    v-for="(customer, index) in storyScenes"
                    :key="customer.id"
                    :value="index + 1"
                  >
                    {{ index + 1 }} · {{ customer.campaign?.sceneTitle }}
                  </option>
                </select>
              </label>
              <label v-if="storyCount > 0" class="check-line">
                <input v-model="storyCompletedToday" type="checkbox">
                Последняя сюжетная сделка состоялась сегодня
              </label>
              <details class="disclosure">
                <summary>Известные знаки <span class="count">{{ knownCount }}</span></summary>
                <div class="glyph-options">
                  <label
                    v-for="id in editableSigns"
                    :key="id"
                    :title="characterById.get(id)?.translation"
                  >
                    <input v-model="knownIds" type="checkbox" :value="id">
                    <span lang="zh">{{ characterById.get(id)?.char ?? id }}</span>
                  </label>
                </div>
              </details>
              <details v-if="sample.formulaIds.length" class="disclosure">
                <summary>Известные формулы <span class="count">{{ formulaIds.length }}</span></summary>
                <div class="formula-options">
                  <label v-for="id in sample.formulaIds" :key="id" class="check-line">
                    <input v-model="formulaIds" type="checkbox" :value="id">
                    {{ getSpellFormulaById(id)?.title ?? id }}
                  </label>
                </div>
              </details>
              <p v-if="isComplete" class="complete-status" role="status">
                ✓ Условия перехода выполнены
              </p>
            </template>
          </section>
        </div>
      </div>

      <CampaignMap
        :chapters="chapters"
        :current-step-id="step.id"
        :stage-counts="stageCounts"
      />
    </main>
  </div>
</template>
