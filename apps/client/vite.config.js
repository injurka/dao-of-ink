import { fileURLToPath, URL } from 'node:url'
import { templateCompilerOptions } from '@tresjs/core'
import vue from '@vitejs/plugin-vue'
import UnoCSS from 'unocss/vite'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [
    vue({
      ...templateCompilerOptions,
    }),
    UnoCSS(),
    AutoImport({
      imports: [
        'vue',
        'pinia',
      ],
      dts: 'auto-imports.d.ts',
      dirs: [
        'src/02.shared/stores',
        'src/04.features/*/model',
      ],
      vueTemplate: true,
    }),
    Components({
      dts: 'components.d.ts',
      dirs: [
        'src/01.kit',
        'src/05.widgets',
        'src/06.screens',
      ],
    }),
  ],
  resolve: {
    alias: {
      '~': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
