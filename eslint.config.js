import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

// Layer rules from docs/SPEC.md §4. A pattern matches any import path that contains one of the
// given folder names as a whole path segment.
const layer = (folders, message) => ({
  regex: `(^|/)(${folders.join('|')})(/|$)`,
  message,
});

const noThree = { group: ['three', 'three/*'], message: 'core/ must not import three.' };

export default defineConfig([
  { ignores: ['dist/', 'coverage/', 'node_modules/'] },
  js.configs.recommended,
  { files: ['**/*.ts'], extends: [tseslint.configs.recommended] },
  {
    files: ['scripts/**/*.mjs'],
    languageOptions: { globals: { process: 'readonly', console: 'readonly' } },
  },
  {
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            noThree,
            layer(
              ['app', 'scene', 'tools', 'modes', 'learn', 'ui', 'i18n', 'styles'],
              'core/ is pure logic: it must not import app/, scene/, tools/, modes/, learn/, ui/ or i18n/.',
            ),
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        'window',
        'document',
        'navigator',
        'location',
        'localStorage',
        'sessionStorage',
        'fetch',
        'requestAnimationFrame',
      ],
    },
  },
  {
    files: ['src/scene/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            layer(
              ['tools', 'modes', 'learn', 'ui'],
              'scene/ must not import tools/, modes/ or ui/.',
            ),
          ],
        },
      ],
    },
  },
  {
    // Shared tool contract (tools/types.ts, later the registry).
    files: ['src/tools/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [layer(['modes', 'learn', 'ui'], 'tools/ may import only core/ and scene/.')] },
      ],
    },
  },
  {
    files: ['src/tools/*/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            layer(['modes', 'learn', 'ui'], 'tools/ may import only core/ and scene/.'),
            {
              // From tools/<a>/file.ts, "../<b>/x" reaches into another tool.
              regex: '^\\.\\./[^./][^/]*/(?!index$)',
              message: 'Import another tool only through its index.ts, never its internals.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/ui/**/*.ts', 'src/modes/**/*.ts', 'src/learn/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '(^|/)tools/[^/]+/(?!index$)[^/]+',
              message: 'Import a tool only through its index.ts, never its internals.',
            },
          ],
        },
      ],
    },
  },
]);
