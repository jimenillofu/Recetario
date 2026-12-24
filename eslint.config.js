import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['node_modules/', 'publicar/', 'test-results/', 'playwright-report/'] },
  js.configs.recommended,
  { rules: { eqeqeq: ['error', 'always', { null: 'ignore' }], 'no-var': 'error', 'prefer-const': 'error' } },
  { files: ['js/**'], languageOptions: { globals: globals.browser } },
  { files: ['sw.js'], languageOptions: { sourceType: 'script', globals: globals.serviceworker } },
  { files: ['tests/**', '*.config.js'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
  {
    files: ['google/**/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: Object.fromEntries(['console', 'Logger', 'DriveApp', 'SpreadsheetApp', 'PropertiesService', 'LockService', 'CacheService', 'Utilities', 'Session', 'ContentService', 'HtmlService'].map((x) => [x, 'readonly'])),
    },
    rules: { 'no-unused-vars': ['error', { varsIgnorePattern: '^(instalar|doGet|doPost)$', caughtErrors: 'none' }] },
  },
];
