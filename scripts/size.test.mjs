import { describe, expect, it } from 'vitest';
import { BUDGETS, evaluate } from './size.mjs';

const manifest = {
  'index.html': {
    file: 'assets/index.js',
    src: 'index.html',
    isEntry: true,
    imports: ['_shared.js'],
    css: ['assets/index.css'],
  },
  '_shared.js': { file: 'assets/shared.js' },
  'src/tools/mikrometer/index.ts': {
    file: 'assets/mikrometer.js',
    src: 'src/tools/mikrometer/index.ts',
    isDynamicEntry: true,
    imports: ['_shared.js'],
  },
  'src/learn/index.ts': {
    file: 'assets/learn.js',
    src: 'src/learn/index.ts',
    isDynamicEntry: true,
  },
};

describe('evaluate', () => {
  it('counts shared initial chunks once and flags exceeded budgets', () => {
    const gzip = {
      'index.html': 1000,
      'assets/index.js': 2000,
      'assets/index.css': 500,
      'assets/shared.js': 3000,
      'assets/mikrometer.js': BUDGETS.tool + 1,
      'assets/learn.js': 100,
    };
    const byName = Object.fromEntries(evaluate(manifest, gzip).map((g) => [g.name, g]));

    expect(byName.initial).toMatchObject({ bytes: 6500, ok: true });
    expect(byName['tool:mikrometer']).toMatchObject({ bytes: BUDGETS.tool + 1, ok: false });
    expect(byName['learn:src/learn/index.ts']).toMatchObject({ bytes: 100, ok: true });
    expect(byName.total.bytes).toBe(6500 + BUDGETS.tool + 1 + 100);
  });
});
