import { defineConfig, presetAttributify, presetIcons, presetWind4 } from 'unocss'

export default defineConfig({
  content: {
    pipeline: {
      include: [
        /\.(vue|svelte|[jt]sx|vine\.ts|mdx?|astro|elm|php|phtml|marko|html)($|\?)/,
        /\/(branch-icons\.ts|grammar-service\.ts|constructions\.ts|formula-slots\.ts|shop\.store\.ts|resident-orders\.ts|customers\.json|merchant-offers\.json)$/,
      ],
    },
    filesystem: [
      '../../packages/data/src/grammar/constructions.ts',
      '../../packages/data/src/grammar/formula-slots.ts',
      '../../packages/data/src/shop/customers.json',
      '../../packages/data/src/shop/resident-orders.ts',
      '../../packages/data/src/shop/merchant-offers.json',
    ],
  },
  presets: [
    presetWind4(),
    presetAttributify(),
    presetIcons({
      scale: 1.2,
      warn: true,
    }),
  ],
  shortcuts: {
    'game-panel-surface': 'overflow-hidden rounded-2xl border border-amber-200/18 shadow-[0_20px_50px_rgba(0,0,0,0.58)] backdrop-blur-[7px]',
    'game-panel-header': 'shrink-0 border-b border-amber-200/10 bg-gradient-to-b from-[#281e15]/55 to-transparent',
    'game-side-panel': 'game-panel-surface flex h-full min-h-0 w-full flex-col bg-[#18130e]/78',
    'game-side-panel-header': 'game-panel-header px-4 pb-3 pt-3.5',
  },
  theme: {
    font: {
      sans: 'var(--font-ui)',
      serif: 'var(--font-ui)',
      mono: 'var(--font-ui)',
    },
    colors: {
      primary: '#1e1e1e',
      ink: '#0f0f0f',
    },
  },
})
