import { describe, expect, it } from 'vitest';
import { mergeValidated, oneOf, range } from './validate';

const defaults = {
  title: 'A',
  mode: 'half-even',
  nested: { score: 70, flag: true },
  list: [1, 2],
};
const rules = { mode: oneOf('half-even', 'half-up'), 'nested.score': range(0, 100, true) };

describe('mergeValidated', () => {
  it('accepts valid input without issues', () => {
    const input = { title: 'B', mode: 'half-up', nested: { score: 80, flag: false }, list: [3] };
    expect(mergeValidated(defaults, input, 'f.json', rules)).toEqual({ value: input, issues: [] });
  });

  it('falls back per key and reports file and key', () => {
    const input = { title: 5, mode: 'up', nested: { score: 101 }, list: [], extra: 1 };
    const { value, issues } = mergeValidated(defaults, input, 'f.json', rules);

    expect(value).toEqual({ ...defaults, list: [] });
    expect(issues).toEqual([
      { file: 'f.json', key: 'title', kind: 'type', expected: 'string' },
      { file: 'f.json', key: 'mode', kind: 'value', expected: 'half-even | half-up' },
      { file: 'f.json', key: 'nested.score', kind: 'value', expected: 'integer 0–100' },
      { file: 'f.json', key: 'nested.flag', kind: 'missing' },
      { file: 'f.json', key: 'extra', kind: 'unknown' },
    ]);
  });

  it('falls back entirely when the root is not an object', () => {
    const { value, issues } = mergeValidated(defaults, [1], 'f.json');
    expect(value).toBe(defaults);
    expect(issues).toEqual([{ file: 'f.json', key: '', kind: 'type', expected: 'object' }]);
  });
});
