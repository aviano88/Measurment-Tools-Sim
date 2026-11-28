import { describe, expect, it } from 'vitest';
import { constrainGap } from './constraints';

describe('constrainGap (SPEC §9.3, §9.9)', () => {
  it('outside jaws stop at the object and never close below it', () => {
    for (const measurement of ['outside', 'flats', 'thread'] as const) {
      const object = { measurement, value: 23.4 };
      expect(constrainGap(10, object, 150, 0)).toEqual({ gap: 23.4, contact: true });
      expect(constrainGap(30, object, 150, 0)).toEqual({ gap: 30, contact: false });
    }
  });

  it('inside jaws and the depth rod cannot open past the object', () => {
    for (const measurement of ['inside', 'depth'] as const) {
      const object = { measurement, value: 41.2 };
      expect(constrainGap(60, object, 150, 0)).toEqual({ gap: 41.2, contact: true });
      expect(constrainGap(20, object, 150, 0)).toEqual({ gap: 20, contact: false });
    }
  });

  it('closes to zero without an object and stays within the range', () => {
    expect(constrainGap(-5, null, 150, 0)).toEqual({ gap: 0, contact: true });
    expect(constrainGap(200, null, 150, 0)).toEqual({ gap: 150, contact: false });
  });

  it('contact assist snaps onto the surface from either side within the radius', () => {
    const object = { measurement: 'outside' as const, value: 23.4 };
    expect(constrainGap(23.6, object, 150, 0.3)).toEqual({ gap: 23.4, contact: true });
    expect(constrainGap(23.8, object, 150, 0.3)).toEqual({ gap: 23.8, contact: false });
    expect(constrainGap(0.2, null, 150, 0.3)).toEqual({ gap: 0, contact: true });
  });

  it('holds for random targets: outside never below, inside never above', () => {
    for (let i = 0; i < 1000; i++) {
      const target = Math.random() * 200 - 20;
      const value = 5 + Math.random() * 100;
      expect(
        constrainGap(target, { measurement: 'outside', value }, 150, 0.3).gap,
      ).toBeGreaterThanOrEqual(value);
      expect(
        constrainGap(target, { measurement: 'inside', value }, 150, 0.3).gap,
      ).toBeLessThanOrEqual(value);
    }
  });
});
