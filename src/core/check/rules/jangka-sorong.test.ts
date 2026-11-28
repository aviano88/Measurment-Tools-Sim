import { describe, expect, it } from 'vitest';
import { type Dec, dec } from '../../decimal/dec';
import { parseMeasurement } from '../../input/parse';
import type { CaliperContext } from '../../questions/jangka-sorong';
import { checkMeasurement } from '../checker';
import type { AnswerSpec } from '../types';
import { CALIPER_RULES } from './jangka-sorong';

const BASE: CaliperContext = {
  type: 'read',
  lc: dec('0.05'),
  d: dec('1'),
  main: dec('23'),
  index: 9,
  reading: dec('23.45'),
  zeroError: dec('0'),
  zeroCheckRequired: false,
};

function spec(expected: string, context: Partial<CaliperContext> = {}): AnswerSpec {
  return {
    quantity: 'length',
    expected: dec(expected),
    unit: 'mm',
    acceptedUnits: ['cm'],
    resolution: dec('0.05'),
    requireSigFigs: true,
    requireUnit: true,
    requireUncertainty: false,
    tolerance: { mode: 'exact', value: dec('0') },
    diagnosisContext: { ...BASE, ...context },
  };
}

function ids(text: string, answerSpec: AnswerSpec): string[] {
  const parsed = parseMeasurement(text, { trailingZeros: 'not-significant' });
  if (!parsed.ok) throw new Error(`${text}: ${parsed.error}`);
  return checkMeasurement(parsed.value, answerSpec, {
    acceptBothRoundings: true,
    weights: { value: 60, sigFigs: 20, unit: 10, uncertainty: 10 },
    rules: CALIPER_RULES,
  }).diagnoses.map((d) => d.id);
}

const READ = spec('23.45');
// Measured 23,40 mm with zero error +0,05: the vernier shows 23,45 at contact.
const MEASURE = spec('23.40', { type: 'measure', zeroError: dec('0.05') });

describe('caliper diagnosis rules (SPEC §9.8)', () => {
  it('a correct answer triggers nothing', () => {
    expect(ids('23,45 mm', READ)).toEqual([]);
    expect(ids('2,345 cm', READ)).toEqual([]);
    expect(ids('23,40 mm', MEASURE)).toEqual([]);
  });

  it('js-main-next-line / js-main-prev-line', () => {
    expect(ids('24,45 mm', READ)).toEqual(['js-main-next-line']);
    expect(ids('22,45 mm', READ)).toEqual(['js-main-prev-line']);
  });

  it('js-vernier-not-multiplied (× 0,1 and × 0,01)', () => {
    expect(ids('23,90 mm', READ)).toEqual(['js-vernier-not-multiplied']);
    expect(ids('23,09 mm', READ)).toEqual(['js-vernier-not-multiplied']);
  });

  it('js-vernier-off-by-one', () => {
    expect(ids('23,40 mm', READ)).toEqual(['js-vernier-off-by-one']);
    expect(ids('23,50 mm', READ)).toEqual(['js-vernier-off-by-one']);
  });

  it('js-cm-mm', () => {
    expect(ids('2,345 mm', READ)).toContain('js-cm-mm');
    expect(ids('234,5 mm', READ)).toContain('js-cm-mm');
  });

  it('js-zero-not-corrected / js-zero-wrong-sign', () => {
    expect(ids('23,45 mm', MEASURE)[0]).toBe('js-zero-not-corrected');
    expect(ids('23,50 mm', MEASURE)).toEqual(['js-zero-wrong-sign']);
  });

  it('js-zero-negative: fraction read directly or sign flipped', () => {
    const zero = spec('-0.15', {
      type: 'zeroError',
      main: dec('-1'),
      index: 17,
      reading: dec('-0.15'),
      zeroError: dec('-0.15'),
    });
    expect(ids('-0,15 mm', zero)).toEqual([]);
    // 0,85 also reads the main scale 1 mm too high; the zero-error explanation comes first.
    expect(ids('0,85 mm', zero)).toEqual(['js-zero-negative', 'js-main-next-line']);
    expect(ids('0,15 mm', zero)).toEqual(['js-zero-negative']);
  });

  it('js-sigfig-too-few / js-sigfig-too-many replace the shared rules', () => {
    expect(ids('23,4 mm', spec('23.40'))).toEqual(['js-sigfig-too-few']);
    expect(ids('12,3 mm', spec('71.50'))).toEqual([]); // wrong value: no "value is right" message
    expect(ids('23,450 mm', READ)).toEqual(['js-sigfig-too-many']);
  });

  it('js-inch-scale', () => {
    const inch = spec('23.40', { inchReading: dec('0.921875') });
    expect(ids('0,922', inch)).toContain('js-inch-scale');
    expect(ids('23,40 mm', inch)).toEqual([]);
  });

  it('js-no-contact: read correctly, but the jaws were not touching', () => {
    const open = spec('23.40', {
      type: 'measure',
      observedReading: dec('25.00') as Dec,
      contact: false,
    });
    expect(ids('25,00 mm', open)).toEqual(['js-no-contact']);
    expect(ids('23,40 mm', open)).toEqual([]);
  });

  it('shared unit rules still apply', () => {
    expect(ids('23,45', READ)).toEqual(['unit-missing']);
    expect(ids('23,45 V', READ)).toContain('unit-wrong');
  });
});
