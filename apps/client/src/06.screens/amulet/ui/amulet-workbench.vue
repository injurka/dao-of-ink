<script setup lang="ts">
import type { CharacterData } from '@dao-of-ink/data'
import type { SpellFormulaId } from '@dao-of-ink/domain'
import { useEventListener, useMediaQuery } from '@vueuse/core'
import KitCharacterDragPreview from '~/01.kit/kit-character-card/ui/kit-character-drag-preview.vue'
import { getElementCenter, useVfx } from '~/01.kit/kit-vfx'
import { useCardDrag } from '~/02.shared/composables/use-card-drag'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { useUiStore } from '~/02.shared/stores/ui.store'
import { useAmuletStore } from '~/04.features/amulet/model/amulet.store'
import AmuletArchive from './amulet-archive.vue'
import AmuletPaper from './amulet-paper.vue'
import AmuletShelf from './amulet-shelf.vue'

type RitualItem = { kind: 'formula', char: string, formulaId: SpellFormulaId | null }
  | { kind: 'tablet', char: string, pinyin: string, character: CharacterData, from?: number }
type Landing = { element: HTMLElement, kind: 'hanger' | 'shelf' }
  | { element: HTMLElement, kind: 'slot', index: number }
type Drawer = 'shelf' | 'formulas'

const amulet = useAmuletStore()
const ui = useUiStore()
const vfx = useVfx()
const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
const stage = useTemplateRef<HTMLElement>('stage')

const drawer = ref<Drawer | null>(null)
const selected = shallowRef<CharacterData | null>(null)
const hover = shallowRef<Landing | null>(null)

const drag = useCardDrag<RitualItem, Landing>({
  allowTouch: true,
  sounds: { place: 'wood', miss: 'remove' },
  resolveTarget,
  onDrop: drop,
  onHoverChange: target => hover.value = target,
  onDragStart: () => selected.value = null,
})

const stamping = ref(false)
const burning = shallowRef<readonly (CharacterData | null)[]>([])
const status = ref('')
let impactTimer: ReturnType<typeof setTimeout> | undefined
let stampTimer: ReturnType<typeof setTimeout> | undefined

const overPaper = computed(() => {
  const target = hover.value

  if (!target || target.kind === 'shelf')
    return null

  return target.kind === 'slot' ? target.index : 'hanger'
})

watch(() => ui.currentScreen, (screen) => {
  if (screen !== 'amulet')
    hideTools()
})
watch(() => amulet.selectedFormulaId, (formula) => {
  if (formula === undefined)
    hideTools()
})

function hideTools() {
  drawer.value = null
  selected.value = null
  status.value = ''
  drag.cancel()
  stopStamp()
}
function toggleDrawer(next: Drawer) {
  if (drawer.value === next) {
    closeDrawer()
  }
  else {
    selected.value = null
    drawer.value = next
  }

  playUiSound('select')
}
function closeDrawer() {
  const selector = drawer.value === 'shelf' ? '[aria-controls="amulet-shelf"]' : '[data-amulet-hanger]'

  selected.value = null
  drawer.value = null
  stage.value?.querySelector<HTMLButtonElement>(selector)?.focus({ preventScroll: true })
}
function hangFormula(formulaId: SpellFormulaId | null) {
  if (!amulet.selectFormula(formulaId))
    return false

  stopStamp()
  closeDrawer()
  status.value = ''
  const point = getElementCenter(stage.value?.querySelector<HTMLElement>('[data-amulet-hanger]'))

  if (point)
    vfx.qiRipple({ ...point, scale: 0.8 })

  return true
}
function selectFormula(formulaId: SpellFormulaId | null) {
  if (hangFormula(formulaId))
    playUiSound('wood')
}
function pickFormula(event: PointerEvent, formulaId: SpellFormulaId | null, char: string) {
  if (!amulet.isSealing)
    drag.onPointerDown(event, { kind: 'formula', char, formulaId })
}
function pickTablet(event: PointerEvent, character: CharacterData, from?: number) {
  drag.onPointerDown(event, {
    kind: 'tablet',
    char: character.char,
    pinyin: character.pinyin,
    character,
    from,
  })
}

function resolveTarget(x: number, y: number, item: RitualItem): Landing | null {
  const selector = item.kind === 'formula'
    ? '[data-amulet-hanger], [data-amulet-placeholder]'
    : '[data-amulet-slot], #amulet-shelf'
  const element = document.elementFromPoint(x, y)?.closest<HTMLElement>(selector)

  if (!element || !stage.value?.contains(element) || amulet.isSealing || burning.value.length)
    return null

  if (item.kind === 'formula')
    return { element, kind: 'hanger' }

  if (element.id === 'amulet-shelf')
    return item.from === undefined ? null : { element, kind: 'shelf' }

  return { element, kind: 'slot', index: Number(element.dataset.amuletSlot) }
}

function drop(item: RitualItem, target: Landing) {
  if (item.kind === 'formula')
    return target.kind === 'hanger' && hangFormula(item.formulaId)

  if (target.kind === 'slot') {
    return place(
      item.character,
      target.index,
      item.from,
      target.element,
    )
  }

  if (target.kind === 'shelf' && item.from !== undefined) {
    status.value = ''

    return amulet.removeCharacter(item.from)
  }

  return false
}

function place(
  character: CharacterData,
  index: number,
  from?: number,
  element?: HTMLElement,
) {
  if (!amulet.placeCharacter(character.id, index, from))
    return false

  selected.value = null
  status.value = ''
  const point = getElementCenter(element ?? stage.value?.querySelector<HTMLElement>(`[data-amulet-slot="${index}"]`))

  if (point && from !== index) {
    vfx.qiRipple({ ...point, scale: 0.72 })
    playInkWave()
  }

  return true
}

function chooseCharacter(character: CharacterData) {
  selected.value = selected.value?.id === character.id ? null : character
  playUiSound('select')
}

function clickSlot(index: number) {
  if (selected.value) {
    playUiSound(place(selected.value, index) ? 'wood' : 'remove')
  }
  else if (amulet.removeCharacter(index)) {
    status.value = ''
    playUiSound('wood')
  }
  else if (drawer.value !== 'shelf') {
    toggleDrawer('shelf')
  }
}
function clearPaper() {
  amulet.clearScroll()
  stopStamp()
  selected.value = null
  status.value = ''
  playUiSound('remove')
}
async function seal() {
  if (amulet.isSealing || !amulet.canSeal)
    return

  status.value = ''

  if (amulet.selectedFormulaId === null) {
    try {
      const preview = await amulet.checkFreePhrase()

      if (!preview)
        return

      selected.value = null
      status.value = preview.valid ? 'Фраза записана в журнал.' : preview.sageFeedback
      playUiSound(preview.valid ? 'seal' : 'remove')
    }
    catch {
      status.value = 'Не удалось сохранить фразу. Попробуйте ещё раз.'
    }

    return
  }

  const attempted = amulet.slots.slice()

  try {
    const result = await amulet.sealAmulet()

    if (!result) {
      status.value = 'Не удалось запечатать амулет.'

      return
    }

    if ('burned' in result) {
      selected.value = null
      rejectSeal(attempted, result.feedback)

      return
    }

    const crafted = result
    selected.value = null

    if (!stage.value || ui.currentScreen !== 'amulet')
      return

    stamping.value = !reducedMotion.value
    const impact = () => {
      playUiSound('seal')
      const point = getElementCenter(stage.value?.querySelector<HTMLElement>('.seal-imprint'))

      if (point) {
        vfx.qiRipple({ ...point, tone: 'crimson', scale: 1.15 + amulet.visualTier * 0.35 })

        if (crafted.withoutStencil || amulet.visualTier >= 2)
          vfx.qiRipple({ ...point, scale: crafted.withoutStencil ? 2.8 : 2 })
      }
    }

    impactTimer = setTimeout(impact, stamping.value ? 740 : 0)
    stampTimer = setTimeout(stopStamp, 1250)
  }
  catch {
    status.value = 'Не удалось сохранить амулет.'
  }
}
function rejectSeal(attempted: readonly (CharacterData | null)[], feedback: string) {
  if (!stage.value || ui.currentScreen !== 'amulet')
    return

  status.value = feedback || 'Фраза не запечаталась. Таблички сгорели.'
  playUiSound('remove')

  if (reducedMotion.value)
    return

  burning.value = attempted
  const point = getElementCenter(stage.value.querySelector<HTMLElement>('[data-amulet-paper]'))

  if (point) {
    vfx.qiRipple({ ...point, tone: 'crimson', scale: 1.4 })
    vfx.inkMist({ ...point, tone: 'crimson', radius: 85 })
  }

  stampTimer = setTimeout(stopStamp, 720)
}

function stopStamp() {
  clearTimeout(impactTimer)
  clearTimeout(stampTimer)
  stamping.value = false
  burning.value = []
}

function playInkWave() {
  const wave = stage.value?.querySelector<HTMLElement>('[data-amulet-wave]')

  if (!wave || reducedMotion.value)
    return

  for (const animation of wave.getAnimations())
    animation.cancel()

  wave.animate([
    { backgroundPositionY: '-70%', opacity: 0 },
    { opacity: 0.85, offset: 0.34 },
    { backgroundPositionY: '180%', opacity: 0 },
  ], { duration: 480, easing: 'ease-out' })
}

useEventListener(window, 'keydown', (event) => {
  if (ui.currentScreen !== 'amulet' || event.defaultPrevented || event.repeat)
    return

  if (event.key === 'Escape' && (drag.isDragging.value || drawer.value || selected.value !== null)) {
    event.preventDefault()
    drag.cancel()
    selected.value = null

    if (drawer.value)
      closeDrawer()
  }

  if (event.key === 'Enter' && (event.target === document.body || event.target === stage.value) && amulet.canSeal) {
    event.preventDefault()
    void seal()
  }
})

onBeforeUnmount(() => {
  stopStamp()
})
</script>

<template>
  <section
    ref="stage"
    class="ritual-stage h-full min-h-0 w-full"
    aria-label="Мастерская амулетов"
  >
    <Transition name="ritual-drawer">
      <AmuletShelf
        v-if="drawer === 'shelf'"
        class="ritual-shelf"
        :selected-id="selected?.id"
        @close="closeDrawer"
        @choose="chooseCharacter"
        @pick-up="pickTablet"
      />
    </Transition>

    <div class="ritual-center relative flex h-full min-h-0 min-w-0 flex-col">
      <AmuletPaper
        :over="overPaper"
        :formulas-open="drawer === 'formulas'"
        :shelf-open="drawer === 'shelf'"
        :status="status"
        :stamping="stamping"
        :burning="burning"
        @open-formulas="toggleDrawer('formulas')"
        @open-shelf="toggleDrawer('shelf')"
        @slot-click="clickSlot"
        @pick-up="pickTablet"
        @clear="clearPaper"
        @seal="seal"
      />
    </div>

    <Transition name="ritual-drawer">
      <AmuletArchive
        v-if="drawer === 'formulas'"
        class="ritual-formulas"
        @close="closeDrawer"
        @select="selectFormula"
        @pick-up="pickFormula"
      />
    </Transition>

    <KitCharacterDragPreview
      :variant="drag.dragItem.value?.kind === 'formula' ? 'paper' : 'wood'"
      :active="drag.isDragging.value"
      :char="drag.dragItem.value?.char ?? null"
      :pinyin="drag.dragItem.value && 'pinyin' in drag.dragItem.value ? drag.dragItem.value.pinyin : undefined"
      :x="drag.dragPos.x"
      :y="drag.dragPos.y"
      :rotation="reducedMotion ? 0 : drag.dragRotation.value"
      :tilt-x="reducedMotion ? 0 : drag.dragTiltX.value"
      :tilt-y="reducedMotion ? 0 : drag.dragTiltY.value"
      :scale="drag.dragScale.value"
      :is-over-target="drag.isOverTarget.value"
    />
  </section>
</template>

<style scoped>
.ritual-stage {
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr) minmax(0, 26rem) minmax(0, 1fr);
  column-gap: clamp(0.35rem, 2vw, 2rem);
  margin: auto;
  max-height: 46rem;
}

.ritual-center {
  grid-area: 1 / 2;
  align-self: center;
  max-height: 42rem;
}
.ritual-shelf {
  grid-area: 1 / 1;
  justify-self: start;
}
.ritual-formulas {
  grid-area: 1 / 3;
  justify-self: end;
}

.ritual-shelf,
.ritual-formulas {
  width: min(100%, 20rem);
  max-height: 34rem;
  align-self: center;
  height: 100%;
  z-index: 1;
}

.ritual-drawer-enter-active,
.ritual-drawer-leave-active {
  transition:
    opacity 180ms ease,
    transform 180ms ease;
}

.ritual-drawer-leave-active {
  pointer-events: none;
}

.ritual-shelf.ritual-drawer-enter-from,
.ritual-shelf.ritual-drawer-leave-to {
  transform: translateX(-0.65rem);
  opacity: 0;
}

.ritual-formulas.ritual-drawer-enter-from,
.ritual-formulas.ritual-drawer-leave-to {
  transform: translateX(0.65rem);
  opacity: 0;
}

@media (max-width: 840px) {
  .ritual-stage {
    grid-template-columns: minmax(0, 1fr);
  }

  .ritual-center,
  .ritual-shelf,
  .ritual-formulas {
    grid-area: 1 / 1;
  }

  .ritual-shelf {
    width: min(44%, 17rem);
  }

  .ritual-formulas {
    width: min(48%, 18rem);
  }

  .ritual-center {
    width: min(100%, 32rem);
    justify-self: center;
  }

  .ritual-shelf :deep(.picker-header),
  .ritual-formulas :deep(.game-side-panel-header) {
    padding: 0.35rem 0.45rem;
  }

  .ritual-shelf :deep(button[aria-controls] > span:last-child:not(:first-child)) {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

  .ritual-shelf :deep(input) {
    padding-inline: 1.6rem 0.65rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ritual-drawer-enter-active,
  .ritual-drawer-leave-active {
    transition: none;
  }
}
</style>
