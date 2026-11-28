import { describe, expect, it } from 'vitest';
import { type Dec, dec, eq, formatDec, toFixed } from '../decimal/dec';
import {
  analogUncertainty,
  mean,
  relativePercent,
  repeatedUncertainty,
  reportValue,
  sigFigsFromRelative,
  specUncertainty,
} from './uncertainty';

const en = (a: Dec) => formatDec(a, 'en');
const report = (x: string, delta: Dec, deltaSigFigs: 1 | 2 = 1) => {
  const result = reportValue(dec(x), delta, { mode: 'half-even', deltaSigFigs });
  return `(${en(result.x)} ± ${en(result.delta)})`;
};

describe('uncertainty (SPEC §7.8, §16 L2, §20.1)', () => {
  it('DMM 5,012 V on the 6 V range, ±(0,5% + 2) → (5,01 ± 0,03) V', () => {
    const u = specUncertainty(
      dec('5.012'),
      { percentOfReading: dec('0.5'), digits: 2 },
      dec('0.001'),
    );
    expect(eq(u, dec('0.02706'))).toBe(true);
    expect(report('5.012', u)).toBe('(5.01 ± 0.03)');
  });

  it('single analog readings use ½ NST and pad x₀', () => {
    expect(report('12.5', analogUncertainty(dec('0.1'), 'half-lc'))).toBe('(12.50 ± 0.05)');
    expect(report('23.4', analogUncertainty(dec('0.1'), 'half-lc'))).toBe('(23.40 ± 0.05)');
    expect(report('5.73', analogUncertainty(dec('0.01'), 'half-lc'))).toBe('(5.730 ± 0.005)');
    expect(en(analogUncertainty(dec('0.05'), 'one-lc'))).toBe('0.05');
  });

  it('single digital readings use one digit of the last place', () => {
    expect(report('5.012', dec('0.001'))).toBe('(5.012 ± 0.001)');
  });

  it('allows two significant figures when the leading digit is 1', () => {
    expect(report('12.394', dec('0.0187'), 2)).toBe('(12.394 ± 0.019)');
    expect(report('12.394', dec('0.0287'), 2)).toBe('(12.39 ± 0.03)');
  });

  it('repeated measurements: mean and Δx = s/√n', () => {
    const values = ['12.35', '12.40', '12.35', '12.45', '12.40'].map(dec);
    expect(en(toFixed(mean(values), 2, 'half-even'))).toBe('12.39');
    const delta = repeatedUncertainty(values);
    // √(0,035 / 4) / 5 = 0,018708…
    expect(en(toFixed(delta, 6, 'half-even'))).toBe('0.018708');
    expect(report('12.39', delta)).toBe('(12.39 ± 0.02)');
    expect(en(repeatedUncertainty(['1.0', '1.0'].map(dec)))).toBe('0');
  });

  it('relative uncertainty and its link to significant figures', () => {
    expect(en(toFixed(relativePercent(dec('0.05'), dec('23.40')), 2, 'half-even'))).toBe('0.21');
    expect(sigFigsFromRelative(dec('10'))).toBe(2);
    expect(sigFigsFromRelative(dec('1'))).toBe(3);
    expect(sigFigsFromRelative(dec('0.1'))).toBe(4);
    expect(sigFigsFromRelative(dec('0.21'))).toBe(4);
  });
});
