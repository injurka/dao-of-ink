import { merchantOffers } from '@dao-of-ink/data'
import { SPELL_FORMULAS } from '@dao-of-ink/domain'
import { defineConfig, presetAttributify, presetIcons, presetWind4 } from 'unocss'
import { branchIconClasses } from './src/06.screens/book/lib/branch-icons'

const formulaIconClasses = SPELL_FORMULAS.flatMap(formula => formula.slots.map(slot => slot.icon))
const merchantIconClasses = merchantOffers.map(offer => offer.icon)

export default defineConfig({
  safelist: [...new Set([...branchIconClasses, ...formulaIconClasses, ...merchantIconClasses])],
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
