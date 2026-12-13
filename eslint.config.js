import eslint from '@eslint/js'
import globals from 'globals'

export default [
  eslint.configs.recommended,
  { files: ['src/**/*.js'], languageOptions: { globals: globals.browser } },
  {
    files: ['scripts/**/*.js', 'test/**/*.js', '*.config.js'],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['worker/**/*.js'],
    languageOptions: {
      globals: {
        ...globals.worker,
        WebSocketPair: 'readonly',
        WebSocketRequestResponsePair: 'readonly',
      },
    },
  },
]
