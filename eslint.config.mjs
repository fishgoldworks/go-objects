import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import { readabilityPlugins, readabilityRules } from './scripts/readability.mjs';

export default [
  {
    ignores: [
      'package/**',
      'artifacts/**',
      '.go-objects-build-*/**',
      '**/.tmp/**',
      '**/temp/**',
      'coverage/**',
      'node_modules/**'
    ]
  },
  {
    ...js.configs.recommended,
    files: ['**/*.{js,cjs,mjs,jsx}'],
    languageOptions: { ecmaVersion: 'latest', globals: {}, sourceType: 'commonjs' }
  },
  { files: ['**/*.mjs'], languageOptions: { sourceType: 'module' } },
  {
    files: ['scripts/**/*.{js,cjs,mjs}', 'benchmarks/**/*.{js,cjs,mjs}', 'test/**/*.{js,cjs,mjs}', 'eslint.config.mjs'],
    ignores: ['test/browser/**'],
    languageOptions: { globals: globals.node }
  },
  // The portable clone implementation checks this optional host intrinsic before using it.
  { files: ['src/internal/clone.js'], languageOptions: { globals: { Buffer: 'readonly' } } },
  {
    files: ['test/browser/**/*.js'],
    ignores: ['test/browser/bundles.test.js'],
    languageOptions: { sourceType: 'script', globals: globals.browser }
  },
  // This shared browser fixture also exposes its contract to the Node bundle runner.
  { files: ['test/browser/bundle-contract.js'], languageOptions: { globals: { module: 'readonly' } } },
  // Loader regressions execute browser bundle bytes inside Node-owned VM contexts.
  {
    files: ['test/browser/bundles.test.js'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node }
  },
  ...tseslint.configs.recommended.map((config) => ({ ...config, files: ['**/*.{ts,cts,mts,tsx}'] })),
  {
    files: ['**/*.{js,cjs,mjs,jsx}'],
    rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' }] }
  },
  // CommonJS declaration entrypoints and consumer fixtures intentionally use import-equals.
  {
    files: ['**/*.d.ts', '**/*.cts', 'test/types/*.ts'],
    rules: { '@typescript-eslint/no-require-imports': ['error', { allowAsImport: true }] }
  },
  // These bindings and expressions assert compiler inference without runtime consumption.
  {
    files: ['test/types/*.{ts,cts,mts}'],
    rules: { '@typescript-eslint/no-unused-vars': 'off', '@typescript-eslint/no-unused-expressions': 'off' }
  },
  {
    name: 'go-objects/readability',
    files: ['**/*.{js,cjs,mjs,jsx,ts,cts,mts,tsx}'],
    plugins: readabilityPlugins,
    rules: {
      ...readabilityRules,
      'no-restricted-syntax': [
        'error',
        {
          selector: 'IfStatement > ReturnStatement',
          message: 'Put conditional returns inside braces, with the return on its own line.'
        }
      ]
    }
  },
  // This byte-identical canonical checker has an external owner; retain its correctness checks.
  {
    files: ['scripts/lib/check-library-readme.cjs'],
    rules: {
      'jsdoc/lines-before-block': 'off',
      '@stylistic/padding-line-between-statements': 'off',
      'no-restricted-syntax': 'off'
    }
  }
];
