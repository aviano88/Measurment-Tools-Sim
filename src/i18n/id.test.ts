import { describe, expect, it } from 'vitest';
import { SHARED_RULES } from '../core/check/shared-rules';
import { type MessageKey, t } from './id';

describe('t', () => {
  it('resolves nested keys and fills params', () => {
    expect(t('home.trainee', { name: 'Budi' })).toBe('Peserta: Budi');
    expect(t('tools.jangka-sorong.title')).toBe('Jangka Sorong');
  });

  it('keeps unknown placeholders and returns unknown keys as-is', () => {
    expect(t('home.trainee')).toBe('Peserta: {name}');
    expect(t('nope.key' as MessageKey)).toBe('nope.key');
  });
});

describe('keys produced by core', () => {
  it('every shared diagnosis and criterion key has a string', () => {
    const keys = [
      ...SHARED_RULES.map((rule) => rule.messageKey),
      ...['value', 'sigFigs', 'unit', 'uncertainty'].flatMap((c) => [
        `check.${c}.pass`,
        `check.${c}.fail`,
      ]),
    ];
    for (const key of keys) expect(t(key as MessageKey), key).not.toBe(key);
  });
});
