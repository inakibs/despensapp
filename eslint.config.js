import js from '@eslint/js'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import prettier from 'eslint-config-prettier'
import vue from 'eslint-plugin-vue'
import globals from 'globals'

export default defineConfigWithVueTs(
  { ignores: ['dist/', 'coverage/', 'playwright-report/', 'test-results/', 'supabase/.temp/'] },
  { languageOptions: { globals: globals.browser } },
  js.configs.recommended,
  vue.configs['flat/recommended'],
  vueTsConfigs.strict,
  {
    // Los componentes nunca acceden a datos directamente (CLAUDE.md, docs/03).
    files: ['src/**/*.vue'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@supabase/*', '@/infrastructure/*', '**/infrastructure/*'],
              message: 'Accede a los datos mediante un composable o servicio.',
            },
          ],
        },
      ],
      'vue/no-v-html': 'error',
    },
  },
  prettier,
)
