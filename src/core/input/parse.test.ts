import { describe, expect, it } from 'vitest';
import { dec, eq, formatDec } from '../decimal/dec';
import { inUnit, type ParseOptions, parseMeasurement, type ParseResult } from './parse';
import { convert, getUnit, lookupUnit } from './units';

const base: ParseOptions = { trailingZeros: 'not-significant' };

function ok(text: string, options: Partial<ParseOptions> = {}) {
  const result: ParseResult = parseMeasurement(text, { ...base, ...options });
  if (!result.ok) throw new Error(`${text}: ${result.error}`);
  const { value, unit, uncertainty } = result.value;
  return {
    ...result.value,
    text: formatDec(value, 'en'),
    unitSymbol: unit?.symbol,
    delta: uncertainty && formatDec(uncertainty, 'en'),
  };
}

const error = (text: string, options: Partial<ParseOptions> = {}) => {
  const result = parseMeasurement(text, { ...base, ...options });
  return result.ok ? 'ok' : result.error;
};

describe('parseMeasurement (SPEC §20.1 vectors)', () => {
  it('reads decimal comma or point with a unit', () => {
    expect(ok('23,45 mm')).toMatchObject({
      text: '23.45',
      unitSymbol: 'mm',
      sigFigs: 4,
      decimals: 2,
    });
    expect(ok('23.45mm')).toMatchObject({ text: '23.45', unitSymbol: 'mm' });
    expect(ok('2,345 cm')).toMatchObject({ text: '2.345', unitSymbol: 'cm', decimals: 3 });
  });

  it('reads scientific notation in every written form', () => {
    for (const text of [
      '1,50 × 10³ Ω',
      '1,50x10^3 Ω',
      '1,50*10^3 Ω',
      '1,50e3 Ω',
      '1,50 · 10^3 Ω',
    ]) {
      expect(ok(text), text).toMatchObject({ text: '1500', sigFigs: 3, unitSymbol: 'Ω' });
    }
    expect(ok('1,50E-3')).toMatchObject({ text: '0.00150', sigFigs: 3, decimals: 5 });
    expect(ok('2,30 × 10⁻⁴')).toMatchObject({ text: '0.000230', sigFigs: 3 });
  });

  it('reads uncertainty notation', () => {
    for (const text of [
      '(23,450 ± 0,025) mm',
      '23,450 ± 0,025 mm',
      '23,450 +- 0,025 mm',
      '23,450 mm ± 0,025 mm',
    ]) {
      expect(ok(text), text).toMatchObject({ text: '23.450', delta: '0.025', unitSymbol: 'mm' });
    }
    expect(ok('23,450 +/- 0,025')).toMatchObject({ delta: '0.025', unitSymbol: undefined });
    expect(error('23,450 mm ± 0,025 cm')).toBe('unit-mismatch');
  });

  it('reads degrees and minutes as arc-minutes', () => {
    expect(ok("37°25'")).toMatchObject({ text: '2245', unitSymbol: '′' });
    expect(ok('37° 25′')).toMatchObject({ text: '2245', unitSymbol: '′' });
    expect(ok('37 25', { quantity: 'angle' })).toMatchObject({ text: '2245' });
    expect(ok('37,25°')).toMatchObject({ text: '37.25', unitSymbol: '°', decimals: 2 });
    expect(error('37°75′')).toBe('invalid-number');
    expect(error('37 25')).toBe('unknown-unit');
  });

  it('asks about a lone dot with three digits instead of guessing', () => {
    expect(error('1.500')).toBe('ambiguous-dot');
    expect(ok('1.500', { dot: 'decimal' })).toMatchObject({ text: '1.500', sigFigs: 4 });
    expect(ok('1.500', { dot: 'thousands' })).toMatchObject({
      text: '1500',
      sigFigs: 2,
      warnings: ['trailing-zeros-ambiguous'],
    });
    expect(ok('0.500')).toMatchObject({ text: '0.500' });
    expect(ok('1.50')).toMatchObject({ text: '1.50' });
  });

  it('reads Indonesian thousands separators', () => {
    expect(ok('1.234,5')).toMatchObject({ text: '1234.5' });
    expect(ok('1.234.567')).toMatchObject({ text: '1234567' });
    expect(error('1,234,5')).toBe('invalid-number');
    expect(error('12.34,5')).toBe('invalid-number');
  });

  it('reads electrical and pressure units, including bare prefixes in context', () => {
    expect(ok('5,01 V')).toMatchObject({ unitSymbol: 'V' });
    expect(ok('1,2 MΩ').unitSymbol).toBe('MΩ');
    expect(ok('1,2 Mohm').unitSymbol).toBe('MΩ');
    expect(ok('1,2 M', { quantity: 'resistance' }).unitSymbol).toBe('MΩ');
    expect(ok('450 kΩ').unitSymbol).toBe('kΩ');
    expect(ok('450 k Ω').unitSymbol).toBe('kΩ');
    expect(ok('6,2 bar').unitSymbol).toBe('bar');
    expect(ok('90 psi').unitSymbol).toBe('psi');
    expect(ok('3,5 kg/cm2').unitSymbol).toBe('kg/cm²');
    expect(ok('25 µA').unitSymbol).toBe('µA');
    expect(ok('25 μA').unitSymbol).toBe('µA');
    expect(ok('-0,15 mm')).toMatchObject({ text: '-0.15' });
    expect(ok('−0,15 mm')).toMatchObject({ text: '-0.15' });
  });

  it('reports empty, malformed and unknown input', () => {
    expect(error('')).toBe('empty');
    expect(error('abc')).toBe('invalid-number');
    expect(error('5 qq')).toBe('unknown-unit');
    expect(error('1,2 M')).toBe('unknown-unit');
    expect(error('1 ± 2 ± 3')).toBe('invalid-number');
  });
});

describe('units', () => {
  const mm = getUnit('mm')!;
  const cm = getUnit('cm')!;

  it('keeps written precision for power-of-ten conversions', () => {
    expect(formatDec(convert(dec('2.345'), cm, mm), 'en')).toBe('23.45');
    expect(formatDec(convert(dec('450'), getUnit('kΩ')!, getUnit('MΩ')!), 'en')).toBe('0.450');
  });

  it('converts angles exactly and pressure through the B.5 factors', () => {
    expect(eq(convert(dec('37'), getUnit('°')!, getUnit('′')!), dec('2220'))).toBe(true);
    const bar = convert(dec('14.5038'), getUnit('psi')!, getUnit('bar')!);
    expect(eq(bar, dec('1'))).toBe(true);
    expect(eq(convert(dec('1'), getUnit('kg/cm²')!, getUnit('bar')!), dec('0.980665'))).toBe(true);
  });

  it('converts a parsed answer into the expected unit', () => {
    const parsed = parseMeasurement('(2,3450 ± 0,0025) cm', base);
    if (!parsed.ok) throw new Error(parsed.error);
    const { value, uncertainty } = inUnit(parsed.value, mm);
    expect(formatDec(value, 'en')).toBe('23.450');
    expect(uncertainty && formatDec(uncertainty, 'en')).toBe('0.025');
    expect(lookupUnit('mv')?.symbol).toBe('mV');
  });
});
