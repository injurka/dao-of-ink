<script setup lang="ts">
import type { CoachPlacement } from '~/01.kit/kit-coach-mark/ui/kit-coach-mark.vue'
import KitCoachMark from '~/01.kit/kit-coach-mark/ui/kit-coach-mark.vue'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useAmuletStore } from '~/04.features/amulet/model/amulet.store'
import { useOnboardingStore } from '~/04.features/onboarding/model/onboarding.store'
import { useResearchStore } from '~/04.features/research/model/research.store'
import { useShopStore } from '~/04.features/shop/model/shop.store'
import { useWritingStore } from '~/04.features/writing/model/writing.store'
import MingScrollGuide from './ming-scroll-guide.vue'
import WelcomeGuide from './welcome-guide.vue'

interface CoachConfig {
  target: string
  title: string
  text: string
  next?: string
  complete?: boolean
  amulet?: boolean
  placement?: CoachPlacement
  spotlight?: boolean
}

const props = defineProps<{ isResourceLegendOpen: boolean, shopIllustration: string }>()

const ui = useUiStore()
const onboarding = useOnboardingStore()
const writing = useWritingStore()
const shop = useShopStore()
const research = useResearchStore()
const amulet = useAmuletStore()
const inventory = useInventoryStore()
const guidedGlyphs = new Map([['R-shui', '水'], ['R-ri', '日'], ['R-yue', '月'], ['R-ni', '你'], ['R-mai', '买']])

const activeCoach = computed<CoachConfig | null>(() => {
  if (props.isResourceLegendOpen)
    return null

  const screen = ui.currentScreen

  if (screen === 'shop' && shop.visitResult)
    return null

  const guidedTarget = onboarding.guidedTraceTargetId
  const guidedGlyph = guidedTarget ? guidedGlyphs.get(guidedTarget) : undefined

  if (guidedGlyph && screen === 'writing') {
    if (writing.isRecognizing)
      return null

    if (writing.mode !== 'free' || writing.isReviewOpen) {
      return {
        target: '[data-coach="writing-mode-free"]',
        title: 'Вернитесь к прописи',
        text: `Откройте свободное письмо, чтобы подготовить ${guidedGlyph}.`,
      }
    }

    return writing.draftStrokeCount >= 4
      ? {
          target: '[data-coach="writing-submit"]',
          title: `Проверьте ${guidedGlyph}`,
          text: 'Нажмите «Создать», чтобы получить таблички.',
          spotlight: false,
        }
      : {
          target: '[data-coach="writing-canvas"]',
          title: `Напишите ${guidedGlyph}`,
          text: onboarding.guidedTraceTablets === 3
            ? 'Обведите черты по образцу. Получите три таблички для гостя, обмена и свитка.'
            : 'Обведите черты по образцу. На эту учебную табличку тушь не тратится.',
          placement: 'left',
          spotlight: false,
        }
  }

  switch (onboarding.chapterZeroStep) {
    case 'water-lesson':
      return {
        target: '[data-coach="lesson-R-shui"]',
        title: 'Странствующий каллиграф',
        text: 'Примите бесплатный урок 水 (shuǐ) — «вода».',
        placement: 'right',
        spotlight: false,
      }
    case 'water-writing':
      if (screen !== 'writing') {
        return {
          target: '[data-coach="nav-writing"]',
          title: 'За каллиграфический стол',
          text: 'Откройте «Каллиграфию», чтобы написать 水.',
        }
      }

      if (!onboarding.hasSeenHint('ch0-writing-panel')) {
        return {
          target: '[data-writing-compendium], [data-coach="writing-compendium-toggle"]',
          title: 'Прописи',
          text: 'Это панель доступных иероглифов для написания.',
          next: 'ch0-writing-panel',
          placement: 'left',
        }
      }

      if (!onboarding.hasSeenHint('ch0-writing-ink')) {
        return {
          target: '[data-coach="writing-ink"]',
          title: 'Запас туши',
          text: 'Тушь расходуется на письмо. Для первой таблички её хватит на сколько угодно попыток.',
          next: 'ch0-writing-ink',
          placement: 'right',
        }
      }

      if (!onboarding.hasSeenHint('ch0-writing-canvas')) {
        return {
          target: '[data-coach="writing-canvas"]',
          title: 'Лист для письма',
          text: 'Здесь вы будете обводить черты знака по образцу.',
          next: 'ch0-writing-canvas',
        }
      }

      if (writing.freeTargetId !== 'R-shui') {
        return {
          target: '[data-compendium-char="水"], [data-coach="writing-compendium-toggle"]',
          title: 'Выберите 水',
          text: 'Нажмите на карточку воды в «Прописях», чтобы открыть трафарет.',
          placement: 'left',
        }
      }

      if (writing.isRecognizing)
        return null

      return writing.draftStrokeCount >= 4
        ? {
            target: '[data-coach="writing-submit"]',
            title: 'Проверьте знак',
            text: 'Нажмите «Создать». Если черта пошла не туда, её можно стереть и попробовать ещё раз.',
            spotlight: false,
          }
        : {
            target: '[data-coach="writing-canvas"]',
            title: 'Напишите 水',
            text: 'Обведите четыре черты по порядку, показанному на трафарете.',
            placement: 'left',
            spotlight: false,
          }
    case 'shelf':
      return {
        target: '[data-coach="shop-shelf"], [data-coach="shop-shelf-toggle"]',
        title: 'Полка с табличками',
        text: 'Здесь лежат все таблички, которые можно отдать гостям. На полке уже есть ваше 水.',
        placement: 'left',
        next: 'ch0-shelf',
      }
    case 'water-sale':
      if (shop.isBusy)
        return null

      if (!onboarding.hasSeenHint('ch0-customer')) {
        return {
          target: '[data-coach="shop-customer"]',
          title: 'Первый гость',
          text: 'Ли нужна табличка 水, чтобы вода не залила чайный навес. Положите знак на прилавок и отдайте его гостю.',
          next: 'ch0-customer',
        }
      }

      return shop.counterTabletId === 'R-shui'
        ? {
            target: '[data-coach="shop-deliver"]',
            title: 'Передайте табличку',
            text: 'Нажмите «Передать знак», чтобы получить оплату.',
            spotlight: false,
          }
        : {
            target: '[data-coach="shop-tablet-shui"], [data-coach="shop-shelf-toggle"]',
            title: 'Положите 水 на прилавок',
            text: 'Откройте «Предметы» и нажмите на табличку 水.',
            placement: 'left',
            spotlight: false,
          }
    case 'resources':
      return {
        target: '[data-coach="hud-resources"]',
        title: 'Ресурсы и прогресс',
        text: 'Вы получили медь и Дао. Нажмите на счётчики, чтобы узнать, для чего они нужны.',
        placement: 'bottom',
      }
    case 'sun-lesson':
      return {
        target: '[data-coach="lesson-R-ri"]',
        title: 'Каллиграф вернулся',
        text: 'На выручку от продажи купите урок 日 (rì) — «солнце».',
        placement: 'right',
        spotlight: false,
      }
    case 'dawn':
      return {
        target: '[data-coach="shop-next-day"]',
        title: 'Первая смена завершена',
        text: 'Откройте новый день. На рассвете станут доступны «Память» и «Повторение».',
        spotlight: false,
      }
    case 'memory':
      return {
        target: '[data-coach="writing-mode-memory"]',
        title: 'Память',
        text: 'Пишите по значению и пиньиню, чтобы лучше запомнить знак. Удачный ответ пополнит таблички без расхода туши. Каждый знак из дневной очереди засчитывается один раз.',
        next: 'ch0-memory',
        placement: 'bottom',
      }
    case 'review':
      return {
        target: '[data-coach="writing-mode-review"]',
        title: 'Повторение',
        text: 'Вспоминайте значения знаков, чтобы восстановить тушь. Дневную подборку можно пройти один раз. На рассвете обновятся задания обоих режимов.',
        next: 'ch0-review',
        placement: 'bottom',
      }
    case 'book':
      if (screen !== 'book') {
        return {
          target: '[data-coach="nav-book"]',
          title: 'Книга Дао',
          text: 'Откройте Книгу Дао, чтобы узнать больше о знаке, который вы написали.',
        }
      }

      if (onboarding.hasSeenHint('ch0-book-water')) {
        return {
          target: '[data-coach="book-water-detail"]',
          title: '水 · shuǐ · вода',
          text: 'В словаре можно послушать произношение, посмотреть порядок черт и узнать, сколько табличек осталось. Теперь загляните в Лавку. У Ли появилась новая просьба.',
          complete: true,
        }
      }

      if (onboarding.hasSeenHint('ch0-book-nature')) {
        return {
          target: '[data-branch-sign="R-shui"]',
          title: 'Найдите воду',
          text: 'Откройте карточку «Вода», чтобы посмотреть, что Книга Дао знает о 水.',
        }
      }

      return {
        target: '[data-coach="book-nature"]',
        title: 'Природа и стихии',
        text: 'Трактат собирает знаки по темам. В этой ветви живут вода, солнце и другие явления природы. Откройте её.',
        placement: 'bottom',
      }
    case 'sun-order':
      if (screen !== 'shop') {
        return {
          target: '[data-coach="nav-shop"]',
          title: 'Ли ждёт в Лавке',
          text: 'Возвращайтесь к прилавку и передайте Ли табличку солнца 日.',
        }
      }

      if (!onboarding.hasSeenHint('ch0-sun-order')) {
        return {
          target: '[data-coach="shop-customer"]',
          title: 'Солнце для рассады',
          text: 'На этот раз Ли просит 日. Напишите знак солнца и принесите его в Лавку.',
          next: 'ch0-sun-order',
        }
      }

      if (guidedTarget) {
        return {
          target: '[data-coach="nav-writing"]',
          title: 'Подготовьте 日',
          text: 'Откройте Каллиграфию и напишите знак солнца.',
        }
      }

      return shop.counterTabletId === 'R-ri'
        ? {
            target: '[data-coach="shop-deliver"]',
            title: 'Передайте солнце',
            text: 'Нажмите «Передать знак», чтобы помочь Ли.',
            spotlight: false,
          }
        : {
            target: '[data-coach="shop-tablet-sun"], [data-coach="shop-shelf-toggle"]',
            title: 'Положите 日 на прилавок',
            text: 'Выберите табличку солнца в «Предметах».',
            spotlight: false,
          }
    case 'moon-barter':
      if (screen !== 'shop') {
        return {
          target: '[data-coach="nav-shop"]',
          title: 'Каллиграф ждёт в Лавке',
          text: 'Вернитесь к прилавку, чтобы обменять 水 и 日 на урок 月.',
        }
      }

      if (!onboarding.hasSeenHint('ch0-moon-barter')) {
        return {
          target: '[data-coach="barter-R-yue"]',
          title: 'Урок за таблички',
          text: 'Каллиграф отдаст урок 月 за одну табличку 水 и одну 日. Положите их с полки в места с этими знаками.',
          next: 'ch0-moon-barter',
          spotlight: false,
        }
      }

      if (guidedGlyph) {
        return {
          target: '[data-coach="nav-writing"]',
          title: `Пополните запас ${guidedGlyph}`,
          text: 'Напишите недостающую табличку и вернитесь к каллиграфу.',
        }
      }

      return {
        target: shop.canSubmitBarter ? '[data-coach="confirm-barter"]' : '[data-coach="barter-R-yue"]',
        title: 'Обменяйте 水 и 日',
        text: shop.canSubmitBarter
          ? 'Нажмите «Отдать таблички», чтобы получить урок 月.'
          : 'Перетащите 水 и 日 с полки на прилавок или нажмите на нужные таблички.',
        placement: shop.canSubmitBarter ? 'right' : undefined,
        spotlight: false,
      }
    case 'moon-writing':
      return null
    case 'ming-purchase':
      return {
        target: '[data-coach="lesson-M-scroll-ming"]',
        title: 'Купите Свиток Света',
        text: 'У каллиграфа появился свиток 明. После покупки гид покажет, как его собрать.',
        placement: 'right',
        spotlight: false,
      }
    case 'ming-scroll':
      if (onboarding.isMingGuidePending || !guidedGlyph)
        return null

      return {
        target: '[data-coach="nav-writing"]',
        title: `Восстановите ${guidedGlyph}`,
        text: 'Для Свитка Света нужны 日 и 月. Напишите недостающую табличку.',
      }
    case 'svo-lesson': {
      const offered = inventory.characterLessonOffers[0]

      if (!offered)
        return null

      return {
        target: `[data-coach="lesson-${offered.id}"]`,
        title: `Урок ${offered.char}`,
        text: `Каллиграф предлагает знак ${offered.char} — «${offered.translation}». Возьмите урок и напишите табличку.`,
        placement: 'right',
        spotlight: false,
      }
    }
    case 'svo-purchase':
      return {
        target: '[data-coach="lesson-M-formula-svo"]',
        title: 'Трафарет первой фразы',
        text: 'Все три таблички готовы. Возьмите формулу, чтобы собрать 你买水 — «Ты покупаешь воду».',
        placement: 'right',
        spotlight: false,
      }
    case 'svo-assembly': {
      if (amulet.canSeal) {
        return {
          target: '[data-coach="first-amulet-seal"]',
          title: 'Запечатайте первую фразу',
          text: 'Получилось 你买水 — «Ты покупаешь воду». Нажмите «Запечатать».',
          spotlight: false,
        }
      }

      return {
        target: '[data-amulet-paper]',
        title: 'Соберите 你买水',
        text: 'Откройте «Полку». Положите 你 в гнездо «Кто», 买 в «Действие», 水 в «Объект».',
        spotlight: false,
      }
    }
    default:
      if (!onboarding.isChapterZero && !onboarding.isMingGuidePending && onboarding.isAmuletUnlocked && screen !== 'amulet' && !onboarding.hasSeenHint('amulet-unlocked')) {
        return {
          target: '[data-coach="nav-amulet"]',
          title: 'Открыта мастерская амулетов',
          text: 'У вас появилась первая грамматическая формула. Теперь можно составлять запечатанные фразы-амулеты.',
          amulet: true,
          spotlight: false,
        }
      }

      return null
  }
})
const selectors = computed(() => activeCoach.value?.target.split(', ') ?? [])

watch(() => onboarding.chapterZeroStep, (step) => {
  if (step === 'svo-assembly') {
    amulet.selectFormula('F-svo')
    void onboarding.markHintSeen('amulet-unlocked')
  }
}, { immediate: true })

watch([() => onboarding.chapterZeroStep, () => ui.currentScreen, () => onboarding.isMingGuidePending], ([step, screen, pending]) => {
  if ((pending || (step === 'ming-scroll' && screen === 'scroll')) && research.activeScroll?.id !== 'scroll-ming' && !research.isLoading)
    ui.openScroll('C-ming')
}, { flush: 'post', immediate: true })

function advanceCoach() {
  const coach = activeCoach.value

  if (!coach)
    return

  playUiSound('select')

  if (coach.next) {
    void onboarding.markHintSeen(coach.next)
  }
  else if (coach.complete) {
    void onboarding.completeBookGuide()
  }
  else if (coach.amulet) {
    void onboarding.markHintSeen('amulet-unlocked')
    ui.setScreen('amulet')
  }
}
</script>

<template>
  <WelcomeGuide
    v-if="onboarding.chapterZeroStep === 'welcome'"
    :illustration="shopIllustration"
    @close="onboarding.markHintSeen('ch0-welcome')"
  />
  <MingScrollGuide
    v-if="onboarding.isMingGuidePending && ui.currentScreen === 'scroll'"
    @close="onboarding.markHintSeen('ch1-ming-guide')"
  />
  <KitCoachMark
    v-if="activeCoach"
    :selectors="selectors"
    :title="activeCoach.title"
    :text="activeCoach.text"
    :placement="activeCoach.placement"
    :action-label="activeCoach.amulet ? 'В «Амулеты»' : (activeCoach.next || activeCoach.complete ? 'Понятно' : undefined)"
    :spotlight="activeCoach.spotlight ?? true"
    :dismiss-label="activeCoach.amulet ? 'Позже' : undefined"
    @dismiss="onboarding.markHintSeen('amulet-unlocked')"
    @action="advanceCoach"
  />
</template>
