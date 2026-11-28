import { describe, expect, it } from 'vitest';
import { type Dec, dec, eq, formatDec, fromInt, mul, sub, toNumber } from '../decimal/dec';
import { createRng } from '../rng/rng';
import { BEVEL_VERNIER, bevelDialAngle } from './bevel';
import {
  micrometerReading,
  STANDARD_MICROMETER as MK,
  thimbleAngleDeg,
  thimbleLineOffset,
  vernierMicrometerReading,
} from './micrometer';
import {
  alignedIndex,
  leastCount,
  mainScaleLines,
  readingBreakdown,
  vernierLines,
  type VernierParams,
} from './vernier';

const en = (a: Dec) => formatDec(a, 'en');
const JS_010: VernierParams = { d: dec('1'), n: 10, k: 1 };
const JS_005: VernierParams = { d: dec('1'), n: 20, k: 2 };
const JS_002: VernierParams = { d: dec('1'), n: 50, k: 1 };

describe('vernier engine (SPEC §7.1, §20.1)', () => {
  it('derives least count and vernier span per variant', () => {
    expect(en(leastCount(JS_010))).toBe('0.1');
    expect(en(leastCount(JS_005))).toBe('0.05');
    expect(en(leastCount(JS_002))).toBe('0.02');
    expect(en(leastCount(BEVEL_VERNIER))).toBe('5');
    const span = (p: VernierParams) =>
      vernierLines(p, dec('0'), { midEvery: 0, longEvery: 0 }).at(-1)?.position;
    expect(en(span(JS_010)!)).toBe('9.0');
    expect(en(span(JS_005)!)).toBe('39.00');
    expect(en(span(JS_002)!)).toBe('49.00');
    expect(() => leastCount({ d: dec('1'), n: 3, k: 1 })).toThrow(RangeError);
  });

  it('reads the caliper vectors', () => {
    const read = (p: VernierParams, x: string) => {
      const b = readingBreakdown(p, dec(x));
      return [b.mainIndex, b.index, en(b.total)];
    };
    expect(read(JS_005, '23.45')).toEqual([23, 9, '23.45']);
    expect(read(JS_005, '0.95')).toEqual([0, 19, '0.95']);
    expect(read(JS_002, '41.38')).toEqual([41, 19, '41.38']);
    expect(read(JS_010, '12.7')).toEqual([12, 7, '12.7']);
  });

  it('handles a negative zero error: x = −0,15 → main −1, i = 17', () => {
    const b = readingBreakdown(JS_005, dec('-0.15'));
    expect([b.mainIndex, b.index]).toEqual([-1, 17]);
    expect(eq(b.total, dec('-0.15'))).toBe(true);
    // Teaching formula e = −(n − i) × LC
    expect(eq(mul(fromInt(-(JS_005.n - b.index)), leastCount(JS_005)), b.total)).toBe(true);
  });

  it('carries when the last vernier line aligns', () => {
    const b = readingBreakdown(JS_005, dec('23.999'));
    expect([b.mainIndex, b.index, en(b.total)]).toEqual([24, 0, '24.00']);
  });

  it('aligned line i coincides with main line M/d + i·k', () => {
    for (const p of [JS_010, JS_005, JS_002]) {
      const x = dec('23.40');
      const b = readingBreakdown(p, x);
      const line = vernierLines(p, x, { midEvery: 0, longEvery: 0 })[b.index];
      expect(eq(line!.position, mul(fromInt(b.mainIndex + b.index * p.k), p.d))).toBe(true);
    }
  });

  it('for 1000 random positions, the visually closest line equals alignedIndex (SPEC §9.9)', () => {
    const rng = createRng(9);
    for (const p of [JS_010, JS_005, JS_002]) {
      const main = mainScaleLines(p, { from: -5, to: 250, midEvery: 5, longEvery: 10 });
      const mainPositions = main.map((line) => toNumber(line.position));
      for (let trial = 0; trial < 1000; trial++) {
        const x = rng.decStep(dec('-0.5'), dec('150'), leastCount(p));
        const lines = vernierLines(p, x, { midEvery: 0, longEvery: 0 });
        let best = -1;
        let bestGap = Infinity;
        for (const line of lines) {
          const position = toNumber(line.position);
          const gap = Math.min(...mainPositions.map((m) => Math.abs(m - position)));
          if (gap < bestGap - 1e-9) [best, bestGap] = [line.index, gap];
        }
        expect(best % p.n, en(x)).toBe(alignedIndex(p, x));
      }
    }
  });

  it('lays out the caliper main scale with centimetre labels', () => {
    const lines = mainScaleLines(JS_005, {
      from: 0,
      to: 150,
      midEvery: 5,
      longEvery: 10,
      label: (i) => (i % 10 === 0 ? String(i / 10) : undefined),
    });
    expect(lines).toHaveLength(151);
    expect(lines[10]).toMatchObject({ length: 'long', label: '1' });
    expect(lines[15]).toMatchObject({ length: 'mid', label: undefined });
    expect(lines[7]).toMatchObject({ length: 'short' });
  });
});

describe('micrometer engine (SPEC §7.2, §10.8, §20.1)', () => {
  const read = (x: string) => {
    const r = micrometerReading(MK, dec(x));
    return [en(r.sleeve), r.halfVisible, r.thimble, en(r.total)];
  };

  it('reads the vectors', () => {
    expect(read('5.78')).toEqual(['5.5', true, 28, '5.78']);
    expect(read('7.38')).toEqual(['7.0', false, 38, '7.38']);
    expect(read('12.50')).toEqual(['12.5', true, 0, '12.50']);
  });

  it('shows the half-mm line exactly at the boundary', () => {
    expect(read('5.49')).toEqual(['5.0', false, 49, '5.49']);
    expect(read('5.50')).toEqual(['5.5', true, 0, '5.50']);
    expect(read('5.51')).toEqual(['5.5', true, 1, '5.51']);
  });

  it('numbers above the datum are larger (7,38: 40 above, 35 below)', () => {
    expect(toNumber(thimbleLineOffset(MK, dec('7.38'), 40))).toBe(2);
    expect(toNumber(thimbleLineOffset(MK, dec('7.38'), 35))).toBe(-3);
    // Increasing x by 0,01 moves the next line onto the datum.
    expect(toNumber(thimbleLineOffset(MK, dec('7.39'), 39))).toBe(0);
  });

  it('zero error: closed with line 47 aligned → e = −0,03; line 3 → e = +0,03', () => {
    const negative = micrometerReading(MK, dec('-0.03'));
    expect(negative.thimble).toBe(47);
    expect(toNumber(thimbleLineOffset(MK, dec('-0.03'), 0))).toBe(3); // zero above the datum
    const positive = micrometerReading(MK, dec('0.03'));
    expect(positive.thimble).toBe(3);
    expect(toNumber(thimbleLineOffset(MK, dec('0.03'), 0))).toBe(-3); // zero below the datum
    // Observed 5,75 with e = −0,03 → corrected 5,78
    expect(en(sub(dec('5.75'), negative.total))).toBe('5.78');
  });

  it('thimble rotation and spindle travel stay consistent for 1000 random positions', () => {
    const rng = createRng(17);
    for (let trial = 0; trial < 1000; trial++) {
      const x = rng.decStep(dec('-0.05'), dec('25'), dec('0.01'));
      const r = micrometerReading(MK, x);
      expect(eq(r.total, x)).toBe(true);
      expect(toNumber(thimbleLineOffset(MK, x, r.thimble))).toBe(0);
      const turns = thimbleAngleDeg(MK, x) / 360;
      expect(turns * 0.5).toBeCloseTo(toNumber(x), 9);
    }
  });

  it('vernier variant reads the third decimal with carries', () => {
    const read3 = (x: string) => {
      const r = vernierMicrometerReading(MK, dec(x));
      return [en(r.sleeve), r.thimble, r.vernier, en(r.total)];
    };
    expect(read3('5.786')).toEqual(['5.5', 28, 6, '5.786']);
    expect(read3('5.4996')).toEqual(['5.5', 0, 0, '5.500']);
    expect(read3('7.3804')).toEqual(['7.0', 38, 0, '7.380']);
  });
});

describe('bevel protractor (SPEC §11.3, §20.1)', () => {
  it('α = 37°25′ → main 37°, i = 5', () => {
    const b = readingBreakdown(BEVEL_VERNIER, dec('2245'));
    expect([b.mainIndex, b.index]).toEqual([37, 5]);
  });

  it('α = 127°15′ → dial shows 52°45′; expected answer stays 127°15′', () => {
    expect(en(bevelDialAngle(dec('7635')))).toBe('3165');
    expect(en(bevelDialAngle(dec('2245')))).toBe('2245');
  });
});
