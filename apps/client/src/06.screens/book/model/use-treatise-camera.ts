import type { ComputedRef, Ref } from 'vue'
import type { TreatiseGraphGeometry } from '../lib/treatise-graph-geometry'
import { useElementSize } from '@vueuse/core'
import { computed, ref, watch } from 'vue'

interface Point { x: number, y: number }

export function useTreatiseCamera(view: Ref<HTMLElement | null>, sheets: ComputedRef<TreatiseGraphGeometry[]>, current: Ref<number>) {
  const { width: viewWidth, height: viewHeight } = useElementSize(view)
  const geometry = computed(() => {
    const width = Math.max(...sheets.value.map(sheet => sheet.width))
    const step = Math.max(...sheets.value.map(sheet => sheet.height)) + (sheets.value.length > 1 ? 36 : 0)

    return { width, step, height: step * sheets.value.length }
  })
  const scale = ref(1)
  const left = ref(0)
  const top = ref(0)
  const pointers = new Map<number, Point>()
  let origin: Point | undefined
  let dragged = false

  const style = computed(() => ({
    width: `${geometry.value.width}px`,
    height: `${geometry.value.height}px`,
    transform: `translate(${left.value}px, ${top.value}px) scale(${scale.value})`,
  }))

  const row = computed(() => Math.min(sheets.value.length - 1, Math.max(0, Math.floor((viewHeight.value / 2 - top.value) / scale.value / geometry.value.step))))
  const visible = computed(() => {
    const step = scale.value * geometry.value.step
    const gap = sheets.value.length > 1 ? 18 * scale.value : 0
    const first = Math.max(0, Math.floor((-top.value + gap) / step))
    const end = Math.ceil((viewHeight.value - top.value - gap) / step)

    return sheets.value.slice(first, end).map((sheet, i) => ({
      index: first + i,
      left: (geometry.value.width - sheet.width) / 2,
      top: (first + i + 0.5) * geometry.value.step - sheet.height / 2,
    }))
  })

  function center() {
    return { x: viewWidth.value / 2, y: viewHeight.value / 2 }
  }

  function move(x: number, y: number) {
    const { width, height } = geometry.value
    const mid = center()

    // Оставляем хотя бы часть листа в поле зрения.
    left.value = Math.max(40 - width * scale.value, Math.min(2 * mid.x - 40, x))
    top.value = Math.max(40 - height * scale.value, Math.min(2 * mid.y - 40, y))
  }

  function fit(index = row.value) {
    const mid = center()
    const { width, step } = geometry.value

    if (!mid.x || !mid.y)
      return

    const sheet = sheets.value[index]!
    scale.value = Math.max(0.1, Math.min(1.2, (mid.x * 2 - 12) / sheet.width, (mid.y * 2 - 12) / sheet.height))
    move(mid.x - width * scale.value / 2, mid.y - (index + 0.5) * step * scale.value)
  }

  function focus(id: string, index = row.value) {
    const sheet = sheets.value[index]
    const box = sheet?.nodeBoxById.get(id)

    if (!box || !sheet)
      return

    const { width, step } = geometry.value
    const mid = center()
    scale.value = Math.max(1, scale.value)
    const x = (width - sheet.width + box.width) / 2 + box.x
    const y = (index + 0.5) * step + box.y + (box.height - sheet.height) / 2
    move(mid.x - x * scale.value, mid.y - y * scale.value)
  }

  function zoom(factor: number, from = center(), to = from) {
    const next = Math.max(0.1, Math.min(2.5, scale.value * factor))
    const ratio = next / scale.value
    scale.value = next
    move(to.x + (left.value - from.x) * ratio, to.y + (top.value - from.y) * ratio)
  }

  function point(event: MouseEvent) {
    const rect = view.value!.getBoundingClientRect()

    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  function wheel(event: WheelEvent) {
    if (event.altKey || !event.deltaY)
      return

    event.preventDefault()

    if (sheets.value.length > 1 && !event.ctrlKey && !event.metaKey) {
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : 1)
      const mid = center()
      const limit = geometry.value.height * scale.value - mid.y
      move(left.value, Math.max(-limit, Math.min(mid.y, top.value - delta)))

      return
    }

    zoom(Math.exp(-Math.sign(event.deltaY) * 0.15), point(event))
  }

  function down(event: PointerEvent) {
    if (event.button !== 0 || pointers.size >= 2)
      return

    const p = point(event)

    if (!pointers.size) {
      origin = p
      dragged = false
    }
    else {
      dragged = true
    }

    pointers.set(event.pointerId, p)
    // Сохраняем адресата обычного клика по знаку даже при захвате указателя.
    const target = event.target as Element
    const owner = target.closest('button') ?? view.value!
    owner.setPointerCapture(event.pointerId)
  }

  function drag(event: PointerEvent) {
    const before = pointers.get(event.pointerId)

    if (!before || !origin)
      return

    const now = point(event)

    if (!dragged && Math.hypot(now.x - origin.x, now.y - origin.y) < 5)
      return

    dragged = true
    const second = [...pointers.values()].find(p => p !== before)

    if (second) {
      const distance = (p: Point) => Math.max(1, Math.hypot(second.x - p.x, second.y - p.y))
      const middle = (p: Point) => ({ x: (second.x + p.x) / 2, y: (second.y + p.y) / 2 })
      zoom(distance(now) / distance(before), middle(before), middle(now))
    }
    else {
      move(left.value + now.x - before.x, top.value + now.y - before.y)
    }

    pointers.set(event.pointerId, now)
  }

  function end(event: PointerEvent) {
    pointers.delete(event.pointerId)

    if (!pointers.size)
      origin = undefined
  }

  function click(event: MouseEvent) {
    if (dragged && event.detail > 0) {
      event.preventDefault()
      event.stopPropagation()
    }
  }

  watch([geometry, viewWidth, viewHeight], () => fit(Math.min(current.value, sheets.value.length - 1)), { flush: 'post' })
  watch(row, (index) => {
    current.value = index
  }, { flush: 'post' })

  return {
    scale,
    style,
    visible,
    fit: () => fit(row.value),
    goTo: (index: number) => fit(index),
    focus,
    zoom,
    down,
    drag,
    end,
    click,
    wheel,
  }
}
