import type { ApplicationOptions } from 'pixi.js'
import type { Ref } from 'vue'
import type { ScreenName } from '~/02.shared/stores/ui.store'
import { Application } from 'pixi.js'
import { useUiStore } from '~/02.shared/stores/ui.store'

export interface UsePixiAppOptions extends Partial<ApplicationOptions> {
  activeScreen?: ScreenName
}

export function usePixiApp(containerRef: Ref<HTMLElement | null>, options: UsePixiAppOptions = {}) {
  const { activeScreen = 'scroll', ...appOptions } = options
  const ui = useUiStore()
  const app = shallowRef<Application | null>(null)
  const isReady = ref(false)
  const error = shallowRef<unknown>(null)
  let disposed = false
  let observer: ResizeObserver | undefined

  watch(() => ui.currentScreen, (screen) => {
    if (!isReady.value)
      return

    if (screen === activeScreen)
      app.value?.start()
    else
      app.value?.stop()
  })

  onMounted(async () => {
    const host = containerRef.value

    if (!host)
      return

    const instance = new Application()

    try {
      await instance.init({
        resizeTo: host,
        backgroundAlpha: 0,
        preference: 'webgl',
        autoDensity: true,
        resolution: Math.min(window.devicePixelRatio || 1, 2),
        ...appOptions,
      })

      if (disposed) {
        instance.destroy({ removeView: true }, { children: true })

        return
      }

      host.appendChild(instance.canvas)
      instance.ticker.maxFPS = 60
      app.value = instance
      isReady.value = true
      observer = new ResizeObserver(() => instance.resize())
      observer.observe(host)

      if (ui.currentScreen !== activeScreen)
        instance.stop()
    }
    catch (cause) {
      error.value = cause
      console.warn('Не удалось запустить эффекты сцены', cause)
    }
  })

  onBeforeUnmount(() => {
    disposed = true
    observer?.disconnect()
  })
  onUnmounted(() => {
    app.value?.destroy({ removeView: true }, { children: true })
    app.value = null
    isReady.value = false
  })

  return { app, isReady, error }
}
