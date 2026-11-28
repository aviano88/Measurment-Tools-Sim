import { describe, expect, it } from 'vitest';
import {
  abs,
  add,
  cmp,
  dec,
  decimalsOf,
  div,
  divPrecise,
  eq,
  formatDec,
  leadingExponent,
  mul,
  roundToExp,
  sqrtPrecise,
  sub,
  toFixed,
  toScientific,
} from './dec';

describe('dec', () => {
  it('parses and keeps the written scale', () => {
    expect(dec('2.50')).toEqual({ int: 250n, exp: -2 });
    expect(dec('-0.15')).toEqual({ int: -15n, exp: -2 });
    expect(dec('1.5e3')).toEqual({ int: 15n, exp: 2 });
    expect(dec('.5')).toEqual({ int: 5n, exp: -1 });
    expect(() => dec('1,5')).toThrow();
    expect(() => dec('')).toThrow();
  });

  it('formats with a decimal comma or point and no thousands separator', () => {
    expect(formatDec(dec('23.45'))).toBe('23,45');
    expect(formatDec(dec('-0.05'))).toBe('-0,05');
    expect(formatDec(dec('1234.5'), 'en')).toBe('1234.5');
    expect(formatDec(dec('3.5e3'))).toBe('3500');
  });

  it('adds, subtracts and multiplies exactly', () => {
    expect(eq(add(dec('0.1'), dec('0.2')), dec('0.3'))).toBe(true);
    expect(formatDec(sub(dec('23.45'), dec('-0.05')), 'en')).toBe('23.50');
    expect(formatDec(mul(dec('2.5'), dec('3.14')), 'en')).toBe('7.850');
    expect(formatDec(abs(dec('-1.20')), 'en')).toBe('1.20');
  });

  it('compares across scales', () => {
    expect(cmp(dec('2.5'), dec('2.50'))).toBe(0);
    expect(cmp(dec('-1'), dec('0.001'))).toBe(-1);
    expect(cmp(dec('1e3'), dec('999.9'))).toBe(1);
  });

  it('rounds half-even and half-up on the magnitude', () => {
    const r = (text: string, decimals: number, mode: 'half-even' | 'half-up') =>
      formatDec(toFixed(dec(text), decimals, mode), 'en');
    expect(r('7.85', 1, 'half-even')).toBe('7.8');
    expect(r('7.75', 1, 'half-even')).toBe('7.8');
    expect(r('2.45', 1, 'half-even')).toBe('2.4');
    expect(r('2.451', 1, 'half-even')).toBe('2.5');
    expect(r('7.85', 1, 'half-up')).toBe('7.9');
    expect(r('2.45', 1, 'half-up')).toBe('2.5');
    expect(r('-2.45', 1, 'half-up')).toBe('-2.5');
    expect(r('-2.45', 1, 'half-even')).toBe('-2.4');
    expect(r('23.4', 2, 'half-even')).toBe('23.40');
  });

  it('supports floor, ceil and trunc', () => {
    expect(roundToExp(dec('-0.15'), 0, 'floor')).toEqual({ int: -1n, exp: 0 });
    expect(roundToExp(dec('-0.15'), 0, 'ceil')).toEqual({ int: 0n, exp: 0 });
    expect(roundToExp(dec('0.95'), 0, 'trunc')).toEqual({ int: 0n, exp: 0 });
  });

  it('divides at a chosen exponent and precisely', () => {
    expect(formatDec(div(dec('10'), dec('3'), -3, 'half-even'), 'en')).toBe('3.333');
    expect(formatDec(div(dec('1'), dec('-8'), -3, 'half-even'), 'en')).toBe('-0.125');
    const third = divPrecise(dec('1'), dec('3'));
    expect(formatDec(third, 'en')).toBe(`0.${'3'.repeat(30)}`);
    expect(() => div(dec('1'), dec('0'), 0, 'trunc')).toThrow(RangeError);
  });

  it('takes precise square roots', () => {
    expect(formatDec(toFixed(sqrtPrecise(dec('2')), 10, 'half-even'), 'en')).toBe('1.4142135624');
    expect(eq(sqrtPrecise(dec('0.0016')), dec('0.04'))).toBe(true);
    expect(eq(sqrtPrecise(dec('1e20')), dec('1e10'))).toBe(true);
  });

  it('reports leading exponent, decimals and scientific parts', () => {
    expect(leadingExponent(dec('23.45'))).toBe(1);
    expect(leadingExponent(dec('0.0042'))).toBe(-3);
    expect(decimalsOf(dec('23.40'))).toBe(2);
    expect(toScientific(dec('3.50e3'))).toEqual({ mantissa: '3,50', exponent: 3 });
  });
});
