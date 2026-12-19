import type { Ticker } from 'pixi.js'
import type { Ref } from 'vue'
import type { QiFogPalette } from '../model/qi-fog-palettes'
import { createQiFogMesh } from './create-qi-fog-mesh'
import { usePixiApp } from './use-pixi-app'

export interface UseQiFogOptions {
  isActive: () => boolean
  pulse: () => number
  palette: QiFogPalette
  quality?: { resolution: number, maxFps: number }
}

/** Рисует анимированный шейдерный туман Ци на собственной Pixi-канве хоста. */
export function useQiFog(host: Ref<HTMLElement | null>, options: UseQiFogOptions) {
  const isCoarsePointer = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
  const { app, isReady, error } = usePixiApp(host, {
    isActive: options.isActive,
    antialias: false,
    resolution: options.quality?.resolution ?? (isCoarsePointer ? 0.45 : 0.65),
  })
  let fog: ReturnType<typeof createQiFogMesh> | null = null
  let stopTicker: (() => void) | undefined

  watch(options.pulse, (count, previous) => {
    if (fog && options.isActive() && count > previous)
      fog.uniforms.uniforms.uPulse = 1
  })

  const stopWatch = watch([isReady, app], ([ready, pixi]) => {
    if (!ready || !pixi || fog)
      return

    pixi.ticker.maxFPS = options.quality?.maxFps ?? (isCoarsePointer ? 24 : 30)
    const instance = createQiFogMesh(options.palette)
    const state = instance.uniforms.uniforms
    const animateFog = (ticker: Ticker) => {
      // Advance only in visible time, without a jump after switching screens.
      const dt = Math.min(ticker.deltaMS, 80) * 0.001
      state.uTime += dt
      state.uPulse = Math.max(0, state.uPulse - dt * 0.65)
    }

    fog = instance
    pixi.stage.addChild(instance.mesh)
    pixi.render()
    pixi.ticker.add(animateFog)
    stopTicker = () => pixi.ticker.remove(animateFog)
  }, { immediate: true })

  onBeforeUnmount(() => {
    stopWatch()
    stopTicker?.()

    fog?.destroy()
    fog = null
  })

  return { isReady, error }
}
