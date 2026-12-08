import fs from 'node:fs'
import { fileURLToPath, URL } from 'node:url'
import { hoverCapabilityPostcss } from '@dao-of-ink/postcss-hover'
import { templateCompilerOptions } from '@tresjs/core'
import vue from '@vitejs/plugin-vue'
import UnoCSS from 'unocss/vite'
import AutoImport from 'unplugin-auto-import/vite'
import Components from 'unplugin-vue-components/vite'
import { defineConfig } from 'vite'

function relativePathsPlugin() {
  return {
    name: 'relative-paths-plugin',
    closeBundle() {
      const htmlPath = fileURLToPath(new URL('./dist/index.html', import.meta.url))

      if (fs.existsSync(htmlPath)) {
        let content = fs.readFileSync(htmlPath, 'utf-8')
        content = content
          .replaceAll('src="/assets/', 'src="./assets/')
          .replaceAll('href="/assets/', 'href="./assets/')
          .replaceAll('href="/fonts/', 'href="./fonts/')
        fs.writeFileSync(htmlPath, content, 'utf-8')
      }
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [
    relativePathsPlugin(),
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
      '~public': fileURLToPath(new URL('./public', import.meta.url)),
    },
  },
  css: {
    postcss: hoverCapabilityPostcss,
  },
})
