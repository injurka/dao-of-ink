import type { InkPreparation } from '@dao-of-ink/domain'
import type { FederatedPointerEvent } from 'pixi.js'
import type { InkstoneTool, ScenePoint } from './inkstone-layout'
import { inkGrindingTarget, MAX_INKSTONE_DROPS, measureInkGrinding, MIN_INK_TEST_DISTANCE } from '@dao-of-ink/domain'
import { Application, Container, Graphics } from 'pixi.js'
import { playUiSound } from '~/02.shared/lib/ui-sound'
import { createInkstone, createInkstoneTool, createSamplePaper, destroyInkstoneTree } from './inkstone-art'
import { createInkstoneLiquid, paintInkSample } from './inkstone-effects'
import { getInkstoneLayout, isOnInkPaper, isOnInkstone, PAPER_SIZE } from './inkstone-layout'

export interface InkstoneStatus {
  drops: number
  progress: number
  brushLoaded: boolean
}

interface SceneCallbacks {
  onChange: (status: InkstoneStatus) => void
  onComplete: (preparation: InkPreparation) => void
}

interface Gesture {
  tool: InkstoneTool
  pointerId: number
  target: ScenePoint
  lastPoint: ScenePoint | null
  lastTime: number
}

function relativeTo(point: ScenePoint, origin: ScenePoint) {
  return { x: point.x - origin.x, y: point.y - origin.y }
}

export async function createInkstoneScene(host: HTMLElement, callbacks: SceneCallbacks, signal: AbortSignal) {
  const app = new Application()
  await app.init({
    preference: 'webgl',
    backgroundAlpha: 0,
    antialias: true,
    resolution: Math.min(2, window.devicePixelRatio || 1),
    autoDensity: true,
  })

  if (signal.aborted) {
    app.destroy(true, { children: true })

    return
  }

  const root = new Container()
  const stone = createInkstone()
  const liquid = createInkstoneLiquid()
  const paper = createSamplePaper()
  const sample = new Graphics()
  const paperMask = new Graphics()
    .rect(
      -PAPER_SIZE.x / 2 + 8,
      -PAPER_SIZE.y / 2 + 8,
      PAPER_SIZE.x - 16,
      PAPER_SIZE.y - 16,
    )
    .fill(0xFFFFFF)
  const tools = {
    dropper: createInkstoneTool('dropper'),
    stick: createInkstoneTool('stick'),
    brush: createInkstoneTool('brush'),
    cloth: createInkstoneTool('cloth'),
  }
  const toolIds = Object.keys(tools) as InkstoneTool[]
  const preparation: InkPreparation = { drops: 0, ground: 0, steady: 0, testDistance: 0 }
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

  const canvas = app.canvas
  const portrait = () => host.clientWidth < 520 && host.clientHeight > host.clientWidth * 0.85
  let layout = getInkstoneLayout(portrait())
  let scale = 1
  let gesture: Gesture | null = null
  let dockedDropper: ScenePoint | null = null
  let brushLoaded = false
  let completed = false
  let lastEffect = 0

  const progress = () => Math.min(1, preparation.ground / inkGrindingTarget(preparation.drops))
  const report = () => callbacks.onChange({ drops: preparation.drops, progress: progress(), brushLoaded })
  const observer = new ResizeObserver(resize)

  function home(tool: InkstoneTool) {
    return tool === 'dropper' && dockedDropper ? dockedDropper : layout.tools[tool]
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = host
    const nextLayout = getInkstoneLayout(portrait())

    if (nextLayout.width !== layout.width) {
      cancelGesture()
      dockedDropper = null
    }

    layout = nextLayout
    scale = Math.min(width / layout.width, height / layout.height)

    if (!scale)
      return

    app.renderer.resize(width, height)
    root.scale.set(scale)
    root.position.set((width - layout.width * scale) / 2, (height - layout.height * scale) / 2)
    stone.position.set(layout.stone.x, layout.stone.y)
    liquid.view.position.copyFrom(stone.position)
    paper.position.set(layout.paper.x, layout.paper.y)
    sample.position.copyFrom(paper.position)
    paperMask.position.copyFrom(paper.position)

    for (const id of toolIds) {
      const point = home(id)

      tools[id].node.position.set(point.x, point.y)
      tools[id].label.position.set(layout.tools[id].x - (id === 'brush' || id === 'dropper' ? 45 : 0), layout.tools[id].y + 22)
    }
  }

  function toScene(event: PointerEvent): ScenePoint {
    const rect = canvas.getBoundingClientRect()

    return {
      x: ((event.clientX - rect.left) * app.screen.width / rect.width - root.x) / scale,
      y: ((event.clientY - rect.top) * app.screen.height / rect.height - root.y) / scale,
    }
  }

  function pick(tool: InkstoneTool, event: FederatedPointerEvent) {
    if (completed || gesture || event.button !== 0)
      return

    const point = home(tool)
    gesture = {
      tool,
      pointerId: event.pointerId,
      target: { ...point },
      lastPoint: null,
      lastTime: event.timeStamp,
    }
    const { node } = tools[tool]
    root.setChildIndex(node, root.children.length - 1)
    node.cursor = 'grabbing'
    canvas.setPointerCapture(event.pointerId)
    playUiSound('wood')
  }

  function move(event: PointerEvent) {
    if (!gesture || event.pointerId !== gesture.pointerId)
      return

    const point = toScene(event)
    const previous = gesture.lastPoint
    const elapsed = event.timeStamp - gesture.lastTime
    gesture.target = point

    if (gesture.tool === 'stick' && previous) {
      grind(
        previous,
        point,
        elapsed,
        event.timeStamp,
      )
    }

    if (gesture.tool === 'brush')
      useBrush(previous, point, event.timeStamp)

    gesture.lastPoint = point
    gesture.lastTime = event.timeStamp
  }

  function grind(
    start: ScenePoint,
    end: ScenePoint,
    elapsed: number,
    time: number,
  ) {
    if (!preparation.drops || progress() >= 1 || !isOnInkstone(start, layout.stone) || !isOnInkstone(end, layout.stone))
      return

    const movement = measureInkGrinding(Math.hypot(end.x - start.x, end.y - start.y), elapsed)

    if (!movement.ground)
      return

    preparation.ground += movement.ground
    preparation.steady += movement.steady
    report()

    if (time - lastEffect > 95) {
      liquid.splash(relativeTo(end, layout.stone), 'ink')
      playUiSound('ink-grind')
      lastEffect = time
    }
  }

  function useBrush(start: ScenePoint | null, end: ScenePoint, time: number) {
    if (progress() < 1)
      return

    if (!brushLoaded && isOnInkstone(end, layout.stone)) {
      brushLoaded = true
      liquid.splash(relativeTo(end, layout.stone), 'drop')
      playUiSound('ink-dip')
      report()
    }

    if (!brushLoaded || !start || !isOnInkPaper(start, layout.paper) || !isOnInkPaper(end, layout.paper))
      return

    const distance = Math.hypot(end.x - start.x, end.y - start.y)

    if (distance < 1 || preparation.testDistance > 700)
      return

    paintInkSample(
      sample,
      relativeTo(start, layout.paper),
      relativeTo(end, layout.paper),
      distance,
      preparation.drops,
    )
    preparation.testDistance += distance

    if (time - lastEffect > 145) {
      playUiSound('ink-brush')
      lastEffect = time
    }
  }

  function pour(point: ScenePoint) {
    if (preparation.drops >= MAX_INKSTONE_DROPS || preparation.ground > 0 || !isOnInkstone(point, layout.stone))
      return

    preparation.drops++
    dockedDropper = { x: layout.stone.x - 45, y: layout.stone.y - 52 }
    liquid.splash(relativeTo(point, layout.stone), 'drop')
    playUiSound('ink-drop')
    report()
  }

  function wipe(point: ScenePoint) {
    if (isOnInkstone(point, layout.stone)) {
      Object.assign(preparation, { drops: 0, ground: 0, steady: 0, testDistance: 0 })
      brushLoaded = false
      dockedDropper = null
      liquid.clear()
    }
    else if (!isOnInkPaper(point, layout.paper)) {
      return
    }

    sample.clear()
    preparation.testDistance = 0
    playUiSound('ink-wipe')
    report()
  }

  function finish(event: PointerEvent) {
    if (!gesture || event.pointerId !== gesture.pointerId)
      return

    const { tool, target } = gesture
    const point = gesture.lastPoint ? toScene(event) : target
    cancelGesture()

    if (tool === 'dropper')
      pour(point)

    if (tool === 'cloth')
      wipe(point)

    if (tool === 'brush' && preparation.testDistance >= MIN_INK_TEST_DISTANCE) {
      completed = true
      playUiSound('place')
      callbacks.onComplete({ ...preparation })
    }
  }

  function cancelGesture() {
    if (!gesture)
      return

    tools[gesture.tool].node.cursor = 'grab'
    gesture = null
  }

  function trackCancellation(event: PointerEvent) {
    if (event.pointerId === gesture?.pointerId)
      cancelGesture()
  }

  root.addChild(
    stone,
    liquid.view,
    paper,
    paperMask,
    sample,
  )
  sample.mask = paperMask
  app.stage.addChild(root)

  for (const id of toolIds) {
    const { label, node } = tools[id]
    root.addChild(label, node)
    node.on('pointerdown', event => pick(id, event))
  }

  canvas.className = 'block touch-none select-none'
  host.appendChild(canvas)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', finish)
  canvas.addEventListener('pointercancel', trackCancellation)
  canvas.addEventListener('lostpointercapture', trackCancellation)

  app.ticker.add(({ deltaTime }) => {
    const ease = reducedMotion.matches ? 1 : 1 - 0.53 ** deltaTime

    for (const id of toolIds) {
      const { node, restAngle, label } = tools[id]
      label.visible = id !== 'dropper' || !dockedDropper
      const active = gesture?.tool === id ? gesture : null
      const target = active?.target ?? home(id)
      const tilt = active ? Math.max(-0.2, Math.min(0.2, (target.x - node.x) * 0.009)) : restAngle

      node.x += (target.x - node.x) * ease
      node.y += (target.y - node.y) * ease
      node.rotation += (tilt - node.rotation) * ease
    }

    liquid.updatePool(preparation.drops, progress(), deltaTime)
    liquid.updateFlecks(deltaTime)
  })

  resize()
  observer.observe(host)

  signal.addEventListener('abort', () => {
    observer.disconnect()
    destroyInkstoneTree(root)
    app.destroy(true, { children: true })
  }, { once: true })
}
