import antfu from '@antfu/eslint-config'
import { vueSetupOrderPlugin } from './tools/eslint/vue-setup-order'

export default antfu({
  vue: true,
  formatters: true,
  node: false,
  ignores: [
    '**/assets/**',
    '**/public/**',
    '**/vite-env.d.ts',
    '**/*.md',
    'auto-imports.d.ts',
    'bun.lock',
    '**/dist-electron/**',
    '**/release/**',
  ],
  rules: {
    /* eslint-disable antfu/consistent-list-newline */
    'style/padding-line-between-statements': ['error',
      { blankLine: 'always', prev: 'import', next: '*' },
      { blankLine: 'never', prev: 'import', next: 'import' },
      { blankLine: 'always', prev: '*', next: ['if', 'for', 'while', 'switch', 'try'] },
      { blankLine: 'always', prev: ['if', 'for', 'while', 'switch', 'try'], next: '*' },
      { blankLine: 'always', prev: '*', next: 'return' },
    ],
    /* eslint-enable antfu/consistent-list-newline */
    'vue/max-attributes-per-line': ['error', {
      singleline: {
        max: 3,
      },
      multiline: {
        max: 1,
      },
    }],
    'vue/first-attribute-linebreak': ['error', {
      singleline: 'ignore',
      multiline: 'below',
    }],
    'vue/html-closing-bracket-newline': ['error', {
      singleline: 'never',
      multiline: 'always',
    }],
    'style/function-paren-newline': ['error', { minItems: 4 }],
    'style/object-curly-newline': ['error', {
      ObjectExpression: { multiline: true, minProperties: 5, consistent: true },
      ObjectPattern: { multiline: true, minProperties: 5, consistent: true },
      ExportDeclaration: { multiline: true, minProperties: 5, consistent: true },
    }],
    'style/object-property-newline': ['error', {
      allowAllPropertiesOnSameLine: true,
    }],
  },
}, {
  files: ['**/*.vue'],
  plugins: {
    'vue-setup-order': vueSetupOrderPlugin,
  },
  rules: {
    'vue-setup-order/order': ['error', {
      groupBlankLines: true,
      order: [
        'import',
        'types',
        'defineProps',
        'composable',
        'ref',
        'computed',
        'watch',
        'function',
        'provide',
        'unknown',
        'onMounted',
      ],
    }],
  },
})
