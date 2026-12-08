import type { InjectionKey, Ref } from 'vue'
import { Container } from 'pixi.js'
import { usePixiApp } from './use-pixi-app'

type PixiLayerName = 'bgLayer' | 'fxLayer' | 'dragLayer'
const pixiKey: InjectionKey<ReturnType<typeof providePixiApp>> = Symbol('scroll-pixi')

export function providePixiApp(host: Ref<HTMLElement | null>) {
  const context = usePixiApp(host)
  const layers: Record<PixiLayerName, Container> = {
    bgLayer: new Container({ label: 'background', zIndex: 0 }),
    fxLayer: new Container({ label: 'effects', zIndex: 50 }),
    dragLayer: new Container({ label: 'drag', zIndex: 100 }),
  }
  watch(context.isReady, (ready) => {
    const app = context.app.value

    if (!ready || !app)
      return

    app.stage.sortableChildren = true
    app.stage.addChild(...Object.values(layers))
  }, { flush: 'sync' })
  const shared = { ...context, layers }
  provide(pixiKey, shared)

  return shared
}

export function usePixiLayer(name: PixiLayerName) {
  const context = inject(pixiKey)

  if (!context)
    throw new Error('Scroll Pixi renderer was not provided')

  return { app: context.app, isReady: context.isReady, layer: context.layers[name] }
}
