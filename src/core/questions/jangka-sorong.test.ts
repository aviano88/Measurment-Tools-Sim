import { describe, expect, it } from 'vitest';
import { cmp, type Dec, dec, div, eq, fromInt, isZero, mul, sub } from '../decimal/dec';
import { leastCount } from '../scales/vernier';
import {
  type CaliperContext,
  type CaliperOptions,
  type CaliperQuestionType,
  type CaliperScenario,
  generateCaliperQuestion,
} from './jangka-sorong';

export const CALIPER_OPTIONS: CaliperOptions = {
  variant: { id: 'js-005', d: dec('1'), n: 20, k: 2 },
  rangeMm: dec('150'),
  zeroError: { enabled: true, max: dec('0.1') },
  continuousValues: false,
  inchScale: false,
  ranges: {
    blok: { min: dec('5'), max: dec('140') },
    poros: { min: dec('5'), max: dec('60') },
    cincin: { min: dec('10'), max: dec('80') },
    blokLubang: { min: dec('2'), max: dec('100') },
  },
  pipes: [{ nps: '1"', od: dec('33.4'), wall: dec('3.38') }],
  pipeDeviation: dec('0.3'),
  bolts: [{ size: 'M12', flats: dec('18'), thread: dec('12') }],
  boltDeviation: dec('0.3'),
  weights: { read: 1, measure: 1, zeroError: 1, uncertainty: 1, repeated: 1 },
  analogRule: 'half-lc',
  deltaSigFigs: 1,
  roundingMode: 'half-even',
  allowEquivalentUnits: true,
  contactAssist: true,
};

const expectedOf = (q: ReturnType<typeof generateCaliperQuestion>): Dec =>
  q.answerSpec.expected as Dec;
const onGrid = (value: Dec, step: Dec) => eq(mul(div(value, step, 0, 'trunc'), step), value);
const of = (type: CaliperQuestionType, seed: number, extra: Partial<CaliperOptions> = {}) =>
  generateCaliperQuestion(seed, { ...CALIPER_OPTIONS, ...extra, type });

describe('generateCaliperQuestion', () => {
  it('is deterministic per seed', () => {
    expect(generateCaliperQuestion(42, CALIPER_OPTIONS)).toEqual(
      generateCaliperQuestion(42, CALIPER_OPTIONS),
    );
    expect(generateCaliperQuestion(42, CALIPER_OPTIONS).id).not.toBe(
      generateCaliperQuestion(43, CALIPER_OPTIONS).id,
    );
  });

  it('measure: true values on the LC grid, zero error within ±max, expected = true value', () => {
    const lc = dec('0.05');
    for (let seed = 1; seed <= 300; seed++) {
      const q = of('measure', seed);
      const scenario = q.scenario as CaliperScenario;
      const ctx = q.answerSpec.diagnosisContext as unknown as CaliperContext;
      expect(scenario.object).not.toBeNull();
      expect(eq(expectedOf(q), scenario.object!.value)).toBe(true);
      expect(onGrid(expectedOf(q), lc)).toBe(true);
      expect(cmp(scenario.zeroError, dec('0.1'))).toBeLessThanOrEqual(0);
      expect(cmp(scenario.zeroError, dec('-0.1'))).toBeGreaterThanOrEqual(0);
      expect(eq(ctx.reading, sub(expectedOf(q), sub(fromInt(0), scenario.zeroError)))).toBe(true);
      expect(scenario.objectPlaced).toBe(false);
    }
  });

  it('covers every object and measurement combination', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 300; seed++) {
      const object = (of('measure', seed).scenario as CaliperScenario).object!;
      seen.add(`${object.id}.${object.measurement}`);
    }
    expect(seen.size).toBe(8);
  });

  it('read: locked at the position, no zero error', () => {
    const q = of('read', 7);
    const scenario = q.scenario as CaliperScenario;
    expect(scenario.locked).toBe(true);
    expect(isZero(scenario.zeroError)).toBe(true);
    expect(eq(scenario.gap, expectedOf(q))).toBe(true);
    expect(q.answerSpec).toMatchObject({ requireSigFigs: true, requireUnit: true, unit: 'mm' });
  });

  it('zeroError: always non-zero, expected = e', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const q = of('zeroError', seed);
      const scenario = q.scenario as CaliperScenario;
      expect(isZero(scenario.zeroError)).toBe(false);
      expect(eq(expectedOf(q), scenario.zeroError)).toBe(true);
    }
  });

  it('uncertainty: Δx = ½ NST exactly, x₀ to the same decimal place', () => {
    const q = of('uncertainty', 3);
    expect(q.answerSpec.requireUncertainty).toBe(true);
    expect(q.answerSpec.expectedUncertainty).toEqual(dec('0.025'));
    expect(expectedOf(q).exp).toBe(-3);
  });

  it('repeated: five values, mean and Δx reported consistently', () => {
    const q = of('repeated', 11);
    expect(q.promptParams.values?.split('; ')).toHaveLength(5);
    const delta = q.answerSpec.expectedUncertainty!;
    expect(expectedOf(q).exp).toBe(delta.exp);
    if (q.answerSpec.tieAlternative) {
      expect(eq(q.answerSpec.tieAlternative, expectedOf(q))).toBe(false);
    }
  });

  it('every variant keeps values on its own least count', () => {
    for (const variant of [
      { id: 'js-010', d: dec('1'), n: 10, k: 1 },
      { id: 'js-002', d: dec('1'), n: 50, k: 1 },
    ]) {
      for (let seed = 1; seed <= 50; seed++) {
        const q = of('read', seed, { variant });
        expect(onGrid(expectedOf(q), leastCount(variant))).toBe(true);
        expect(q.variantId).toBe(variant.id);
      }
    }
  });

  it('continuous values: any 0,01 mm true value, expected nearest line, tolerance ±1 LC', () => {
    const q = of('measure', 5, {
      continuousValues: true,
      zeroError: { enabled: false, max: dec('0') },
    });
    expect(q.answerSpec.tolerance).toEqual({ mode: 'absolute', value: dec('0.05') });
    expect(onGrid(expectedOf(q), dec('0.05'))).toBe(true);
  });

  it('inch scale: context holds the inch reading on the 1/128" grid', () => {
    const q = of('read', 9, { inchScale: true });
    const ctx = q.answerSpec.diagnosisContext as unknown as CaliperContext;
    expect(ctx.inchReading).toBeDefined();
    expect(onGrid(ctx.inchReading!, dec('0.0078125'))).toBe(true);
  });

  it('builds hints and an explanation ending with the written answer', () => {
    const q = of('measure', 21);
    expect(q.hints).toHaveLength(2);
    expect(q.explanation?.at(-1)?.textKey).toBe('js.explain.write');
    expect(q.explanation?.[0]?.highlight).toEqual(['mainLineMarker']);
  });
});
