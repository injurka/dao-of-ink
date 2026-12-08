import { defineConfig, presetAttributify, presetIcons, presetWind4 } from 'unocss'

export default defineConfig({
  presets: [
    presetWind4(),
    presetAttributify(),
    presetIcons({
      scale: 1.2,
      warn: true,
    }),
  ],
  shortcuts: {
    'game-side-panel': 'flex h-full min-h-0 w-full flex-col overflow-hidden rounded-2xl border border-amber-200/18 bg-[#18130e]/92 shadow-[0_20px_50px_rgba(0,0,0,0.58)] backdrop-blur-md',
    'game-side-panel-header': 'shrink-0 border-b border-amber-200/10 bg-gradient-to-b from-[#281e15]/85 to-transparent px-4 pb-3 pt-3.5',
  },
  theme: {
    colors: {
      primary: '#1e1e1e',
      ink: '#0f0f0f',
    },
  },
})
