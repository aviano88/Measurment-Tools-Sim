import { describe, expect, it } from 'vitest';
import { dec, formatDec, toFixed } from '../decimal/dec';
import { computeWithSigFigs, type Expr, PI } from './compute';
import { countSigFigs, roundToSigFigs, significantMask } from './sigfig';

const m = (text: string, sigFigs?: number): Expr => ({
  kind: 'measured',
  value: dec(text),
  sigFigs,
});
const exact = (text: string): Expr => ({ kind: 'exact', value: dec(text) });
const en = (text: ReturnType<typeof dec>) => formatDec(text, 'en');

describe('countSigFigs', () => {
  it('follows the Indonesian textbook rules', () => {
    const count = (mantissa: string, scientific = false) =>
      countSigFigs(mantissa, scientific, 'not-significant').count;
    expect(count('14.256')).toBe(5);
    expect(count('7000.2003')).toBe(8);
    expect(count('2.50')).toBe(3);
    expect(count('0.0042')).toBe(2);
    expect(count('100.0')).toBe(4);
    expect(count('3.50', true)).toBe(3);
    expect(count('350', true)).toBe(3);
    expect(count('0.00')).toBe(2);
  });

  it('applies the configured trailing-zero rule to integers', () => {
    expect(countSigFigs('3500', false, 'not-significant')).toEqual({ count: 2, ambiguous: true });
    expect(countSigFigs('3500', false, 'ambiguous-warning')).toEqual({ count: 2, ambiguous: true });
    expect(countSigFigs('3500', false, 'significant')).toEqual({ count: 4, ambiguous: true });
    expect(countSigFigs('3501', false, 'not-significant')).toEqual({ count: 4, ambiguous: false });
  });
});

describe('roundToSigFigs', () => {
  it('rounds and handles a carry into a new digit', () => {
    expect(en(roundToSigFigs(dec('7.85'), 2, 'half-even'))).toBe('7.8');
    expect(en(roundToSigFigs(dec('7.85'), 2, 'half-up'))).toBe('7.9');
    expect(roundToSigFigs(dec('9.96'), 2, 'half-up')).toEqual({ int: 10n, exp: 0 });
    expect(roundToSigFigs(dec('3456'), 2, 'half-up')).toEqual({ int: 35n, exp: 2 });
  });
});

describe('computeWithSigFigs (SPEC §20.1)', () => {
  it('addition keeps the fewest decimals: 12,3 + 1,25 → 13,6', () => {
    const result = computeWithSigFigs(
      { kind: 'add', left: m('12.3'), right: m('1.25') },
      'half-even',
    );
    expect(en(result.unrounded)).toBe('13.55');
    expect(en(result.rounded)).toBe('13.6');
    expect(result.limit).toEqual({ type: 'decimals', decimals: 1 });
  });

  it('multiplication keeps the fewest significant figures: 2,5 × 3,14', () => {
    const expr: Expr = { kind: 'mul', left: m('2.5'), right: m('3.14') };
    expect(en(computeWithSigFigs(expr, 'half-even').rounded)).toBe('7.8');
    expect(en(computeWithSigFigs(expr, 'half-up').rounded)).toBe('7.9');
  });

  it('powers keep the base significant figures: (2,4)² → 5,8', () => {
    const result = computeWithSigFigs({ kind: 'pow', base: m('2.4'), exponent: 2 }, 'half-even');
    expect(en(result.unrounded)).toBe('5.76');
    expect(en(result.rounded)).toBe('5.8');
  });

  it('exact numbers do not limit: wire area A = π d² / 4 with d = 1,38 mm', () => {
    const expr: Expr = {
      kind: 'div',
      left: {
        kind: 'mul',
        left: { kind: 'exact', value: PI },
        right: { kind: 'pow', base: m('1.38'), exponent: 2 },
      },
      right: exact('4'),
    };
    const result = computeWithSigFigs(expr, 'half-even');
    expect(en(result.rounded)).toBe('1.50');
    expect(result.limit).toEqual({ type: 'sigfigs', sigFigs: 3 });
    expect(result.steps.map((step) => step.kind)).toEqual(['pow', 'mul', 'div']);
  });

  it('converts between rules in mixed chains and honours integer sig figs', () => {
    // (12,3 + 1,25) × 2,000 → sum limited to 1 decimal = 3 sig figs → 27,1
    const chain: Expr = {
      kind: 'mul',
      left: { kind: 'add', left: m('12.3'), right: m('1.25') },
      right: m('2.000'),
    };
    expect(en(computeWithSigFigs(chain, 'half-even').rounded)).toBe('27.1');
    // 3500 (2 sig figs) + 12,4 → limited to hundreds → 3500 written as 35e2
    const sum = computeWithSigFigs(
      { kind: 'add', left: m('3500', 2), right: m('12.4') },
      'half-even',
    );
    expect(sum.rounded).toEqual({ int: 35n, exp: 2 });
  });

  it('square roots and divisions keep enough guard digits', () => {
    const root = computeWithSigFigs({ kind: 'sqrt', base: m('2.00') }, 'half-even');
    expect(en(root.rounded)).toBe('1.41');
    const quotient = computeWithSigFigs(
      { kind: 'div', left: m('10.0'), right: m('3.00') },
      'half-even',
    );
    expect(en(toFixed(quotient.unrounded, 6, 'half-even'))).toBe('3.333333');
    expect(en(quotient.rounded)).toBe('3.33');
  });
});

describe('significantMask', () => {
  const marked = (mantissa: string, scientific = false) =>
    [...mantissa]
      .filter((_, i) => significantMask(mantissa, scientific, 'not-significant')[i])
      .join('');
  it('marks the significant digits as written', () => {
    expect(marked('0.0042')).toBe('42');
    expect(marked('2.50')).toBe('250');
    expect(marked('3500')).toBe('35');
    expect(marked('350', true)).toBe('350');
    expect(marked('7000.2003')).toBe('70002003');
    expect(marked('100.0')).toBe('1000');
  });
});
