// Flat config based on the create-vue scaffold (without its optional oxlint integration).
import { globalIgnores } from 'eslint/config'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import pluginVue from 'eslint-plugin-vue'
import skipFormatting from 'eslint-config-prettier/flat'

export default defineConfigWithVueTs(
  {
    name: 'app/files-to-lint',
    files: ['**/*.{vue,ts,mts,tsx}']
  },

  globalIgnores(['**/dist/**', '**/dist-ssr/**', '**/coverage/**', 'docs/**', 'public/**']),

  ...pluginVue.configs['flat/essential'],
  vueTsConfigs.recommended,

  {
    name: 'app/conventions',
    rules: {
      // `verbose.value && console.log(...)` / `osd && osd.foo()` is a deliberate pattern here
      '@typescript-eslint/no-unused-expressions': ['error', { allowShortCircuit: true }]
    }
  },

  skipFormatting
)
