import { describe, expect, it } from 'vitest';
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
