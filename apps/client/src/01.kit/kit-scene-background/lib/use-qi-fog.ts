import type { Ref } from 'vue'
import type { QiFogPalette } from '../model/qi-fog-palettes'
import { createQiFogMesh } from './create-qi-fog-mesh'
import { usePixiApp } from './use-pixi-app'

export interface UseQiFogOptions {
  isActive: () => boolean
  palette: QiFogPalette
  quality?: { resolution: number, maxFps: number }
}

/** Рисует анимированный шейдерный туман Ци на собственной Pixi-канве хоста. */
export function useQiFog(host: Ref<HTMLElement | null>, options: UseQiFogOptions) {
  const isCoarsePointer = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches
  const { app, isReady, error } = usePixiApp(host, {
    isActive: options.isActive,
    antialias: false,
    resolution: options.quality?.resolution ?? (isCoarsePointer ? 0.55 : 0.85),
  })
  let fog: ReturnType<typeof createQiFogMesh> | null = null
  let stopTicker: (() => void) | undefined

  const stopWatch = watch([isReady, app], ([ready, pixi]) => {
    if (!ready || !pixi || fog)
      return

    pixi.ticker.maxFPS = options.quality?.maxFps ?? (isCoarsePointer ? 30 : 45)
    const instance = createQiFogMesh(options.palette)
    const startTime = performance.now()

    const animateFog = () => {
      instance.uniforms.uniforms.uTime = (performance.now() - startTime) * 0.001
    }

    fog = instance
    pixi.stage.addChild(instance.mesh)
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
