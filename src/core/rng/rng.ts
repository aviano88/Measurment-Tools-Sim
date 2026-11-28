import { add, type Dec, div, fromInt, mul, sub } from '../decimal/dec';

/**
 * Seeded PRNG (mulberry32, SPEC §5.3). Question generation must use only this and integer or
 * basic float arithmetic so an exam code produces identical questions in every browser.
 */
export interface Rng {
  /** Uniform integer in [0, 2³²). */
  u32(): number;
  /** Uniform float in [0, 1), a multiple of 2⁻³². */
  next(): number;
  /** Uniform integer in [min, max], inclusive. */
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T;
  /** Uniform value on the grid min, min + step, …, ≤ max. */
  decStep(min: Dec, max: Dec, step: Dec): Dec;
  /** Approximately normal (Irwin–Hall sum of 12 uniforms; avoids Math.log/cos). */
  normal(mean: number, sd: number): number;
}

export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  const u32 = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
  const next = (): number => u32() / 2 ** 32;
  const int = (min: number, max: number): number => {
    if (!Number.isInteger(min) || !Number.isInteger(max) || max < min) {
      throw new RangeError(`Invalid range [${min}, ${max}]`);
    }
    return min + Math.floor(next() * (max - min + 1));
  };
  return {
    u32,
    next,
    int,
    pick: (items) => {
      if (items.length === 0) throw new RangeError('Cannot pick from an empty list');
      return items[int(0, items.length - 1)] as (typeof items)[number];
    },
    decStep: (min, max, step) => {
      const steps = div(sub(max, min), step, 0, 'floor').int;
      return add(min, mul(step, fromInt(int(0, Number(steps)))));
    },
    normal: (mean, sd) => {
      let sum = 0;
      for (let i = 0; i < 12; i++) sum += next();
      return mean + sd * (sum - 6);
    },
  };
}
