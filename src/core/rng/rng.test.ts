import { describe, expect, it } from 'vitest';
import { cmp, dec, div, fromInt, sub } from '../decimal/dec';
import { createRng } from './rng';

describe('createRng', () => {
  it('is deterministic for a seed (fixed vector guards cross-device exam codes)', () => {
    const a = createRng(12345);
    const b = createRng(12345);
    const first = [a.u32(), a.u32(), a.u32()];
    expect([b.u32(), b.u32(), b.u32()]).toEqual(first);
    expect(first).toEqual([4207900869, 1317490944, 2079646450]);
    expect(createRng(1).u32()).not.toBe(createRng(2).u32());
  });

  it('int is inclusive and covers the whole range', () => {
    const rng = createRng(7);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const value = rng.int(-2, 3);
      expect(value).toBeGreaterThanOrEqual(-2);
      expect(value).toBeLessThanOrEqual(3);
      seen.add(value);
    }
    expect(seen.size).toBe(6);
    expect(() => rng.int(3, 1)).toThrow(RangeError);
  });

  it('decStep stays on the grid within bounds', () => {
    const rng = createRng(99);
    const min = dec('5');
    const max = dec('140');
    const step = dec('0.05');
    for (let i = 0; i < 500; i++) {
      const value = rng.decStep(min, max, step);
      expect(cmp(value, min)).toBeGreaterThanOrEqual(0);
      expect(cmp(value, max)).toBeLessThanOrEqual(0);
      const steps = div(sub(value, min), step, -6, 'trunc');
      expect(cmp(steps, div(steps, fromInt(1), 0, 'trunc'))).toBe(0);
    }
  });

  it('normal has roughly the requested mean and spread', () => {
    const rng = createRng(2024);
    const samples = Array.from({ length: 5000 }, () => rng.normal(10, 2));
    const mean = samples.reduce((a, b) => a + b, 0) / samples.length;
    const variance = samples.reduce((a, b) => a + (b - mean) ** 2, 0) / samples.length;
    expect(mean).toBeCloseTo(10, 1);
    expect(Math.sqrt(variance)).toBeCloseTo(2, 1);
  });
});
