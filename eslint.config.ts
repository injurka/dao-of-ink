import antfu from '@antfu/eslint-config'
import vueSetupOrder from 'eslint-plugin-vue-setup-order'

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
    'vue-setup-order': vueSetupOrder,
  },
  rules: {
    'vue-setup-order/order': 'error',
  },
})
