<script setup lang="ts">
import { progressionPlan } from '@dao-of-ink/data'
import { createProgressionState, getSpellFormulaById, isStepComplete, recordProgressionAction } from '@dao-of-ink/domain'
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import CampaignMap from './campaign-map.vue'
import ChapterRoute from './chapter-route.vue'
import CharacterConnection from './character-connection.vue'
import {
  chapters,
  characterById,
  getCustomerRequest,
  getGlyphs,
  getRequirements,
  getStepConnections,
  getTutorialVisitors,
  makeStepScenario,
  previewCombinations,
  previewShop,
  scrollById,
  stepFormulaId,
  storyScenes,
  visitSource,
} from './scenario'
import ShopPreview from './shop-preview.vue'
import StepDetails from './step-details.vue'
import { tutorialRoute } from './tutorial-scenario'
import TutorialTransition from './tutorial-transition.vue'

interface RouteEntry {
  stepId: string
  title: string
  path: string
}

const routeEntries: RouteEntry[] = progressionPlan.flatMap((step) => {
  const frames = tutorialRoute.filter(frame => frame.step.id === step.id)

  return frames.length
    ? frames.map(frame => ({ stepId: step.id, title: frame.title, path: `${step.id}/${frame.id}` }))
    : [{ stepId: step.id, title: step.title, path: step.id }]
})
const views = { route: 'Маршрут', campaign: 'Кампания', shop: 'Лавка' }

const hash = ref(window.location.hash.slice(1))
const day = ref(2)
const reputation = ref(10)
const knownIds = ref<string[]>([])
const formulaIds = ref<string[]>([])
const completedScrollIds = ref<string[]>([])
const storyCount = ref(0)
const storyCompletedToday = ref(false)
const progression = ref(createProgressionState())

const routePath = computed(() => hash.value.split('?')[0] ?? '')
const view = computed(() => {
  const name = new URLSearchParams(hash.value.split('?')[1]).get('view')

  return name === 'campaign' || name === 'shop' ? name : 'route'
})
const step = computed(() => progressionPlan.find(step => step.id === routePath.value.split('/')[0]) ?? progressionPlan[0]!)
const chapter = computed(() => chapters.find(entry => entry.number === step.value.chapter)!)
const chapterName = computed(() => String(chapter.value.number).padStart(2, '0'))
const chapterScenes = computed(() => storyScenes.filter(customer => customer.campaign?.chapter === chapter.value.number))
const tutorialFrames = computed(() => tutorialRoute.filter(frame => frame.step.id === step.value.id))
const tutorial = computed(() => tutorialFrames.value.find(frame => `${frame.step.id}/${frame.id}` === routePath.value)
  ?? tutorialFrames.value.find(frame => frame.stage === routePath.value.split('/')[1])
  ?? tutorialFrames.value[0])
const path = computed(() => tutorial.value ? `${step.value.id}/${tutorial.value.id}` : step.value.id)
const position = computed(() => routeEntries.findIndex(entry => entry.path === path.value))
const previous = computed(() => routeEntries[position.value - 1])
const next = computed(() => routeEntries[position.value + 1])
const chapterRoute = computed(() => routeEntries.filter(entry => chapter.value.steps.some(step => step.id === entry.stepId)))
const chapterPosition = computed(() => chapterRoute.value.findIndex(entry => entry.path === path.value) + 1)
const nextLabel = computed(() => {
  if (next.value?.stepId === step.value.id)
    return 'Далее'

  return chapter.value.steps.some(entry => entry.id === next.value?.stepId) ? 'Следующий шаг' : 'Следующая глава'
})
const sample = computed(() => makeStepScenario(step.value))
const currentProgression = computed(() => tutorial.value?.progression ?? progression.value)
const isComplete = computed(() => isStepComplete(step.value, currentProgression.value))
const requirements = computed(() => getRequirements(step.value, currentProgression.value))
const editableSigns = computed(() => [...new Set([...sample.value.characterIds, ...step.value.newCharacters])])
const editableFormulas = computed(() => [...new Set([
  ...sample.value.formulaIds,
  ...(step.value.grants?.formula ? [step.value.grants.formula] : []),
])])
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
const combinations = computed(() => previewCombinations(
  step.value,
  currentProgression.value,
  tutorial.value?.unlockedCharacters ?? knownIds.value,
  tutorial.value?.completedScrollIds ?? completedScrollIds.value,
  tutorial.value,
).filter(({ character }) => !getStepConnections(step.value).some(connection => connection.character.id === character.id)))
const tablets = computed(() => Object.entries(tutorial.value?.tablets ?? {})
  .filter(([, count]) => count > 0)
  .map(([id, count]) => ({ id, glyph: characterById.get(id)?.char ?? id, count })))
const landing = computed(() => view.value === 'campaign' ? 'Карта кампании' : view.value === 'shop' ? 'Лавка' : chapter.value.title)
const subtitle = computed(() => {
  if (view.value === 'campaign')
    return 'Сравни наполнение глав и найди нужный шаг по названию или знаку.'

  if (view.value === 'shop')
    return `Глава ${chapterName.value} · ${tutorial.value?.title ?? step.value.title}`

  return tutorial.value
    ? 'От первого урока письма до собственного амулета.'
    : 'Учебные шаги главы, их условия и открытия.'
})

watch(step, resetPreview, { immediate: true })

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
  if (!requirements.value.some(requirement => !requirement.done && requirement.actions.includes(id)))
    return

  const prior = progression.value
  const priorFormula = stepFormulaId(step.value, prior)
  const updated = recordProgressionAction(prior, id)
  // Каждый клик обозначает отдельную попытку, в том числе два повторения подряд.
  progression.value = updated === prior ? { ...prior, completedActionIds: [...prior.completedActionIds, id] } : updated

  const [kind, subject] = id.split(':', 2)
  const newCharacterId = kind === 'scroll' ? scrollById.get(subject)?.targetCharacterId : undefined

  if (kind === 'scroll' && !completedScrollIds.value.includes(subject))
    completedScrollIds.value.push(subject)

  const learned = newCharacterId ?? (kind === 'trace' || kind === 'lesson' ? subject : undefined)

  if (learned && !knownIds.value.includes(learned))
    knownIds.value.push(learned)

  const unlockedFormula = stepFormulaId(step.value, progression.value)

  if (unlockedFormula && unlockedFormula !== priorFormula && !formulaIds.value.includes(unlockedFormula))
    formulaIds.value.push(unlockedFormula)

  if (kind === 'visit' && storyScenes[storyCount.value]?.id === subject) {
    storyCount.value++
    storyCompletedToday.value = true
  }
}

function syncRoute() {
  hash.value = window.location.hash.slice(1)
}

function selectRoute(event: Event) {
  if (event.target instanceof HTMLSelectElement)
    window.location.hash = event.target.value
}

onMounted(() => window.addEventListener('hashchange', syncRoute))
onUnmounted(() => window.removeEventListener('hashchange', syncRoute))
</script>

<template>
  <div class="workspace">
    <aside class="sidebar">
      <a class="brand" href="#ch0-step01">
        <span class="brand-seal" aria-hidden="true" lang="zh">印</span>
        <span><strong>Dao of Ink</strong><small>Просмотрщик прогрессии</small></span>
      </a>
      <nav class="chapter-nav" aria-label="Главы кампании">
        <h2>Главы кампании</h2>
        <ol>
          <li v-for="entry in chapters" :key="entry.number">
            <a :href="`#${entry.steps[0]?.id}${view === 'shop' ? '?view=shop' : ''}`" :aria-current="entry.number === chapter.number ? 'page' : undefined">
              <span class="chapter-index-number">{{ String(entry.number).padStart(2, '0') }}</span>
              <span>{{ entry.title }}</span>
            </a>
          </li>
        </ol>
      </nav>
    </aside>

    <main>
      <header class="topbar">
        <nav class="view-nav" aria-label="Разделы просмотрщика">
          <a
            v-for="(label, name) in views"
            :key="name"
            :href="`#${path}${name === 'route' ? '' : `?view=${name}`}`"
            :aria-current="view === name ? 'page' : undefined"
          >{{ label }}</a>
        </nav>
        <span v-if="view !== 'campaign'" class="topbar-location">Глава {{ chapterName }} <span aria-hidden="true">/</span> Шаг {{ step.shift }}</span>
      </header>

      <div class="content">
        <header class="page-heading">
          <div>
            <p v-if="view === 'route'" class="eyebrow">
              Глава {{ chapterName }}
            </p>
            <h1>{{ landing }}</h1>
            <p>{{ subtitle }}</p>
          </div>
          <div v-if="view === 'route'" class="chapter-stat">
            <span>{{ tutorial ? 'Этап в главе' : 'Шаг в главе' }} <strong>{{ chapterPosition }} / {{ chapterRoute.length }}</strong></span>
            <progress :value="chapterPosition" :max="chapterRoute.length" :aria-label="tutorial ? 'Этап в главе' : 'Шаг в главе'" />
          </div>
        </header>

        <CampaignMap v-if="view === 'campaign'" :chapter="chapter.number" />

        <template v-else-if="view === 'route'">
          <label class="mobile-route">
            Перейти к действию
            <select :value="path" @change="selectRoute">
              <optgroup v-for="item in chapter.steps" :key="item.id" :label="`${item.shift}. ${item.title}`">
                <option v-for="entry in chapterRoute.filter(entry => entry.stepId === item.id)" :key="entry.path" :value="entry.path">{{ entry.title }}</option>
              </optgroup>
            </select>
          </label>
          <div class="route-layout">
            <ChapterRoute :steps="chapter.steps" :step="step" :frame="tutorial" />
            <div class="route-detail">
              <section class="focus-card" aria-labelledby="selected-heading">
                <div class="focus-topline">
                  <span>{{ tutorial?.activity ?? 'Учебный шаг' }}</span>
                  <span>{{ tutorial ? `День ${tutorial.day}` : step.optional ? 'Необязательный шаг' : `Шаг ${step.shift}` }}</span>
                </div>
                <h2 id="selected-heading">
                  {{ tutorial?.title ?? step.title }}
                </h2>
                <p v-if="tutorial">
                  {{ tutorial.action }}
                </p>
                <p v-else aria-live="polite">
                  {{ isComplete ? 'Условия перехода выполнены' : `Выполнено условий: ${requirements.filter(item => item.done).length} из ${requirements.length}` }}
                </p>
                <div class="focus-nav" aria-label="Переход по маршруту">
                  <a
                    v-if="previous"
                    class="control focus-back"
                    :href="`#${previous.path}`"
                    :title="previous.title"
                  >← <span>Назад</span></a>
                  <a
                    v-if="next"
                    class="control focus-next"
                    :href="`#${next.path}`"
                    :title="next.title"
                  >
                    {{ nextLabel }}
                    <span aria-hidden="true">→</span>
                  </a>
                  <span v-else>Конец кампании</span>
                </div>
              </section>

              <TutorialTransition v-if="tutorial" :frame="tutorial" :next-title="next?.title ?? ''" />

              <div v-if="tutorial" class="snapshot-grid">
                <section class="panel snapshot" aria-labelledby="snapshot-heading">
                  <header class="panel-header">
                    <h2 id="snapshot-heading">
                      На начало этапа
                    </h2>
                  </header>
                  <dl class="facts">
                    <div>
                      <dt>Известные знаки</dt><dd lang="zh">
                        {{ getGlyphs(tutorial.unlockedCharacters) || '—' }}
                      </dd>
                    </div>
                    <div>
                      <dt>Полка табличек</dt>
                      <dd v-if="tablets.length" class="tablet-list">
                        <span v-for="tablet in tablets" :key="tablet.id"><b lang="zh">{{ tablet.glyph }}</b> ×{{ tablet.count }}</span>
                      </dd>
                      <dd v-else>
                        Пуста
                      </dd>
                    </div>
                    <div><dt>Дао</dt><dd>{{ tutorial.reputation }}</dd></div>
                  </dl>
                </section>
                <section class="panel counter-card" aria-labelledby="counter-heading">
                  <header class="panel-header">
                    <h2 id="counter-heading">
                      У прилавка
                    </h2><a class="text-link" :href="`#${path}?view=shop`">Открыть лавку ↗</a>
                  </header>
                  <div v-if="visits[0]" class="counter-guest">
                    <span class="visit-mark" lang="zh">{{ visits[0].kind === 'merchant' ? '商' : '客' }}</span>
                    <div><strong>{{ visits[0].name }}</strong><p>{{ visits[0].label }} · <span lang="zh">{{ visits[0].request }}</span></p></div>
                  </div>
                  <p v-else class="empty">
                    Сейчас прилавок свободен.
                  </p>
                </section>
              </div>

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
                      Схемы составления
                    </h2><p>Компоненты изучены. Для сборки нужны таблички.</p>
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
            </div>
          </div>
        </template>

        <template v-else>
          <div class="shop-layout">
            <section v-if="!tutorial" class="panel setup-panel" aria-labelledby="setup-heading">
              <header class="panel-header">
                <div>
                  <h2 id="setup-heading">
                    Параметры дня
                  </h2><p>Исходный пример учитывает предыдущие шаги.</p>
                </div>
                <button class="control" type="button" @click="resetPreview">
                  Сбросить
                </button>
              </header>
              <div class="setup-body">
                <div class="fields">
                  <label>Игровой день <input
                    v-model.number="day"
                    type="number"
                    min="1"
                    step="1"
                  ></label>
                  <label>Дао <input
                    v-model.number="reputation"
                    type="number"
                    min="0"
                    step="1"
                  ></label>
                </div>
                <label class="select-field">
                  Последняя сюжетная сделка
                  <select v-model.number="storyCount">
                    <option :value="0">Сделок ещё не было</option>
                    <option v-for="(customer, index) in storyScenes" :key="customer.id" :value="index + 1">{{ customer.campaign?.sceneTitle }}</option>
                  </select>
                </label>
                <label v-if="storyCount > 0" class="check-line"><input v-model="storyCompletedToday" type="checkbox"> Сделка состоялась сегодня</label>
                <details class="disclosure">
                  <summary>Известные знаки <span class="count">{{ knownIds.length }}</span></summary>
                  <div class="glyph-options">
                    <label v-for="id in editableSigns" :key="id" :title="characterById.get(id)?.translation">
                      <input v-model="knownIds" type="checkbox" :value="id">
                      <span lang="zh">{{ characterById.get(id)?.char ?? id }}</span>
                    </label>
                  </div>
                </details>
                <details v-if="editableFormulas.length" class="disclosure">
                  <summary>Известные формулы <span class="count">{{ formulaIds.length }}</span></summary>
                  <div class="formula-options">
                    <label v-for="id in editableFormulas" :key="id" class="check-line">
                      <input v-model="formulaIds" type="checkbox" :value="id">
                      {{ getSpellFormulaById(id)?.title ?? id }}
                    </label>
                  </div>
                </details>
              </div>
            </section>
            <ShopPreview :day="tutorial?.day ?? day" :visits="visits" :preview="shop" />
          </div>

          <section v-if="chapterScenes.length" class="panel story-panel" aria-labelledby="story-heading">
            <header class="panel-header">
              <h2 id="story-heading">
                Сюжетные встречи главы
              </h2><span class="panel-count">{{ chapterScenes.length }}</span>
            </header>
            <ol class="chapter-scenes">
              <li v-for="customer in chapterScenes" :key="customer.id">
                <div>
                  <a v-if="visitSource.has(customer.id)" class="text-link" :href="`#${visitSource.get(customer.id)?.id}`">{{ customer.campaign?.sceneTitle }} ↗</a>
                  <strong v-else>{{ customer.campaign?.sceneTitle }}</strong>
                  <small>{{ customer.name }}<template v-if="!visitSource.has(customer.id)"> · с дня {{ customer.campaign?.minDay }}</template></small>
                </div>
                <span class="candidate-request" lang="zh">{{ getCustomerRequest(customer) }}</span>
              </li>
            </ol>
          </section>
        </template>
      </div>
    </main>
  </div>
</template>
