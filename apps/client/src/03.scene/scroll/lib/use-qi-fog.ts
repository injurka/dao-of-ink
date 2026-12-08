import type { Mesh, MeshGeometry, Shader } from 'pixi.js'
import type { Ref } from 'vue'
import type { QiFogPalette } from './create-qi-fog-mesh'
import type { ScreenName } from '~/02.shared/stores/ui.store'
import { createQiFogMesh } from './create-qi-fog-mesh'
import { usePixiApp } from './use-pixi-app'

export interface UseQiFogOptions {
  activeScreen: ScreenName
  palette: QiFogPalette
}

export function useQiFog(containerRef: Ref<HTMLElement | null>, options: UseQiFogOptions) {
  const { app, isReady } = usePixiApp(containerRef, { activeScreen: options.activeScreen })

  let mesh: Mesh<MeshGeometry, Shader> | null = null
  let stopTicker: (() => void) | undefined

  const stopWatch = watch([isReady, app], ([ready, pixi]) => {
    if (!ready || !pixi || mesh)
      return

    const { mesh: fogMesh, uniforms } = createQiFogMesh(options.palette)
    mesh = fogMesh
    pixi.stage.addChild(fogMesh)

    const startTime = performance.now()

    const animateFog = () => {
      uniforms.uniforms.uTime = (performance.now() - startTime) * 0.001
    }

    pixi.ticker.add(animateFog)
    stopTicker = () => pixi.ticker.remove(animateFog)
    pixi.render()
  }, { immediate: true })

  onBeforeUnmount(() => {
    stopWatch()
    stopTicker?.()

    if (mesh) {
      mesh.destroy()
      mesh = null
    }
  })
}
