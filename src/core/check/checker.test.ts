import { describe, expect, it } from 'vitest';
import { dec } from '../decimal/dec';
import { type ParseOptions, parseMeasurement } from '../input/parse';
import { checkMeasurement, type CheckOptions } from './checker';
import { scoreCriteria } from './scoring';
import { SHARED_RULES } from './shared-rules';
import type { AnswerSpec } from './types';

const PARSE: ParseOptions = { trailingZeros: 'not-significant' };
const OPTIONS: CheckOptions = {
  acceptBothRoundings: true,
  weights: { value: 60, sigFigs: 20, unit: 10, uncertainty: 10 },
};

// Caliper js-005 reading 23,40 mm
const SPEC: AnswerSpec = {
  quantity: 'length',
  expected: dec('23.40'),
  unit: 'mm',
  acceptedUnits: ['cm'],
  resolution: dec('0.05'),
  requireSigFigs: true,
  requireUnit: true,
  requireUncertainty: false,
  tolerance: { mode: 'exact', value: dec('0') },
  diagnosisContext: {},
};

function check(text: string, spec: Partial<AnswerSpec> = {}, options: Partial<CheckOptions> = {}) {
  const parsed = parseMeasurement(text, {
    ...PARSE,
    quantity: spec.quantity === 'angle' ? 'angle' : undefined,
  });
  if (!parsed.ok) throw new Error(`${text}: ${parsed.error}`);
  const result = checkMeasurement(parsed.value, { ...SPEC, ...spec }, { ...OPTIONS, ...options });
  return { ...result, ids: result.diagnoses.map((d) => d.id) };
}

describe('checkMeasurement', () => {
  it('accepts a correct answer, also in an accepted equivalent unit', () => {
    expect(check('23,40 mm')).toMatchObject({ correct: true, score: 100, ids: [] });
    expect(check('2,340 cm')).toMatchObject({ correct: true, score: 100, ids: [] });
  });

  it('sigfig-too-few: right value, too few decimals', () => {
    const result = check('23,4 mm');
    expect(result.criteria.value.passed).toBe(true);
    expect(result.criteria.sigFigs?.passed).toBe(false);
    expect(result.ids).toEqual(['sigfig-too-few']);
    expect(result.diagnoses[0]?.params).toEqual({ example: '23,40 mm' });
    expect(result.score).toBe(78); // (60 + 10) / 90
  });

  it('sigfig-too-many: more decimals than the least count allows', () => {
    expect(check('23,400 mm').ids).toEqual(['sigfig-too-many']);
  });

  it('unit-missing: value is read in the expected unit', () => {
    const result = check('23,40');
    expect(result.criteria.value.passed).toBe(true);
    expect(result.ids).toEqual(['unit-missing']);
  });

  it('unit-wrong: another quantity fails the value too', () => {
    const result = check('23,40 V');
    expect(result.criteria.value.passed).toBe(false);
    expect(result.ids).toEqual(['unit-wrong']);
  });

  it('unit-wrong: equivalent unit not allowed by config', () => {
    const result = check('2,340 cm', { acceptedUnits: [] });
    expect(result.criteria.value.passed).toBe(true);
    expect(result.ids).toEqual(['unit-wrong']);
  });

  it('a wrong value with the right precision raises no precision diagnosis', () => {
    expect(check('24,40 mm')).toMatchObject({ correct: false, ids: [] });
  });

  it('supports absolute and relative tolerance and several accepted values', () => {
    const absolute = { tolerance: { mode: 'absolute' as const, value: dec('0.05') } };
    expect(check('23,45 mm', absolute).criteria.value.passed).toBe(true);
    expect(check('23,50 mm', absolute).criteria.value.passed).toBe(false);
    const relative = { tolerance: { mode: 'relative' as const, value: dec('0.01') } };
    expect(check('23,63 mm', relative).criteria.value.passed).toBe(true);
    expect(check('23,70 mm', relative).criteria.value.passed).toBe(false);
    const flicker: Partial<AnswerSpec> = {
      quantity: 'voltage',
      expected: [dec('5.012'), dec('5.013')],
      unit: 'V',
      acceptedUnits: [],
      resolution: dec('0.001'),
    };
    expect(check('5,013 V', flicker).correct).toBe(true);
    expect(check('5,014 V', flicker).correct).toBe(false);
  });

  it('rounding-convention: the other tie rule is accepted with a note when configured', () => {
    const spec: Partial<AnswerSpec> = {
      expected: dec('7.8'),
      tieAlternative: dec('7.9'),
      requireUnit: false,
    };
    const accepted = check('7,9', spec);
    expect(accepted).toMatchObject({ correct: true, ids: ['rounding-convention'] });
    expect(accepted.diagnoses[0]?.severity).toBe('info');
    expect(check('7,9', spec, { acceptBothRoundings: false }).correct).toBe(false);
    expect(check('7,8', spec).ids).toEqual([]);
  });

  describe('uncertainty', () => {
    const spec: Partial<AnswerSpec> = {
      requireUncertainty: true,
      expectedUncertainty: dec('0.05'),
    };

    it('accepts (x₀ ± Δx) written correctly', () => {
      expect(check('(23,40 ± 0,05) mm', spec)).toMatchObject({ correct: true, score: 100 });
      expect(check('(2,340 ± 0,005) cm', spec).correct).toBe(true);
    });

    it('uncertainty-missing', () => {
      expect(check('23,40 mm', spec).ids).toEqual(['uncertainty-missing']);
    });

    it('uncertainty-wrong and uncertainty-decimals', () => {
      expect(check('(23,40 ± 0,10) mm', spec).ids).toEqual(['uncertainty-wrong']);
      expect(check('(23,40 ± 0,1) mm', spec).ids).toEqual([
        'uncertainty-wrong',
        'uncertainty-decimals',
      ]);
      expect(check('(23,4 ± 0,05) mm', spec).ids).toEqual([
        'sigfig-too-few',
        'uncertainty-decimals',
      ]);
    });
  });

  it('reads angles in degrees and minutes', () => {
    const angle: Partial<AnswerSpec> = {
      quantity: 'angle',
      expected: dec('2245'),
      unit: '′',
      acceptedUnits: [],
      resolution: dec('5'),
    };
    expect(check("37°25'", angle).correct).toBe(true);
    expect(check('37 25', angle).correct).toBe(true);
    const decimalDegrees = check('37,25°', angle);
    expect(decimalDegrees.criteria.value.passed).toBe(false);
    expect(check('37°20′', angle).diagnoses).toEqual([]);
    expect(check('37,25 mm', angle).ids).toContain('unit-wrong');
  });

  it('honours the integer trailing-zero convention', () => {
    const integer: Partial<AnswerSpec> = { expected: { int: 35n, exp: 2 }, requireUnit: false };
    expect(check('3500', integer).ids).toEqual([]);
    expect(check('3,50e3', integer).ids).toEqual(['sigfig-too-many']);
  });

  it('a safety violation scores 0 and is never correct', () => {
    const violation = { id: 'dm-ohm-live', messageKey: 'x' };
    expect(check('23,40 mm', {}, { safetyViolation: violation })).toMatchObject({
      correct: false,
      score: 0,
      safetyViolation: violation,
    });
  });

  it('a failed procedure criterion makes the answer incorrect without changing the score', () => {
    const procedure = { passed: false, messageKey: 'x' };
    expect(check('23,40 mm', {}, { procedure })).toMatchObject({ correct: false, score: 100 });
  });

  it('lists errors before info and keeps rule order within a severity', () => {
    const rules = [SHARED_RULES.find((r) => r.id === 'rounding-convention')!, ...SHARED_RULES];
    const result = check('7,9', { expected: dec('7.8'), tieAlternative: dec('7.9') }, { rules });
    expect(result.ids).toEqual(['unit-missing', 'rounding-convention', 'rounding-convention']);
  });
});

describe('scoreCriteria', () => {
  const pass = { passed: true, messageKey: '' };
  const fail = { passed: false, messageKey: '' };
  const weights = OPTIONS.weights;

  it('redistributes the weight of criteria that are not required', () => {
    expect(scoreCriteria({ value: pass, unit: fail }, weights)).toBe(86); // 60 / 70
    expect(
      scoreCriteria({ value: fail, unit: pass, sigFigs: pass, uncertainty: pass }, weights),
    ).toBe(40);
    expect(scoreCriteria({ value: pass }, weights)).toBe(100);
  });
});
