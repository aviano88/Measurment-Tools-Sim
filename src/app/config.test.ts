import { describe, expect, it } from 'vitest';
import { APP_RULES, DEFAULT_APP_CONFIG, DEFAULT_STANDARDS } from './config';
import { mergeValidated } from './validate';

describe('shipped config files', () => {
  it('app.json passes its own rules', () => {
    const { issues } = mergeValidated(
      DEFAULT_APP_CONFIG,
      DEFAULT_APP_CONFIG,
      'app.json',
      APP_RULES,
    );
    expect(issues).toEqual([]);
  });

  it('every standards section names its source (SPEC §0.5)', () => {
    for (const [section, value] of Object.entries(DEFAULT_STANDARDS)) {
      expect(typeof value.source, section).toBe('string');
      expect(value.source.length, section).toBeGreaterThan(0);
    }
  });
});
