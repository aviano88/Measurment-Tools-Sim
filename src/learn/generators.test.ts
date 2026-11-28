import { describe, expect, it } from 'vitest';
import { checkMeasurement } from '../core/check/checker';
import { SHARED_RULES } from '../core/check/shared-rules';
import { dec, formatDec } from '../core/decimal/dec';
import { parseMeasurement } from '../core/input/parse';
import { createRng } from '../core/rng/rng';
import { countSigFigs } from '../core/sigfig/sigfig';
import {
  finalQuiz,
  generateLessonQuestion,
  lessonQuiz,
  randomWrittenNumber,
  roundingRule,
} from './generators';
import { LESSON_IDS, type QuizContext, type ValueQuestion } from './types';

const CTX: QuizContext = {
  roundingMode: 'half-even',
  acceptBothRoundings: true,
  trailingZeros: 'not-significant',
  analogRule: 'half-lc',
  deltaSigFigs: 1,
};

/** Writes the expected answer as a trainee would and checks it. */
function answersItself(q: ValueQuestion): boolean {
  const { expected, expectedUncertainty, unit } = q.spec;
  const x = formatDec(Array.isArray(expected) ? expected[0]! : expected);
  const written = q.explanation.find((step) => step.textKey === 'ap.explain.write')?.params.answer;
  const text =
    written ??
    (expectedUncertainty ? `(${x} ± ${formatDec(expectedUncertainty)}) ${unit}` : `${x} ${unit}`);
  const parsed = parseMeasurement(text.trim(), { trailingZeros: CTX.trailingZeros });
  if (!parsed.ok) throw new Error(`${text}: ${parsed.error}`);
  return checkMeasurement(parsed.value, q.spec, {
    acceptBothRoundings: true,
    weights: { value: 60, sigFigs: 20, unit: 10, uncertainty: 10 },
    rules: SHARED_RULES,
  }).correct;
}

describe('Angka Penting quiz generators', () => {
  it('are deterministic per seed for every lesson', () => {
    for (const lesson of LESSON_IDS) {
      expect(generateLessonQuestion(lesson, 77, CTX)).toEqual(
        generateLessonQuestion(lesson, 77, CTX),
      );
    }
  });

  it('every value question accepts its own expected answer (200 seeds per lesson)', () => {
    for (const lesson of LESSON_IDS) {
      for (let seed = 1; seed <= 200; seed++) {
        const q = generateLessonQuestion(lesson, seed, CTX);
        if (q.kind === 'value') expect(answersItself(q), `${lesson} seed ${seed}`).toBe(true);
        else expect(q.correct).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('choice questions have distinct options with the right one present', () => {
    for (const lesson of ['l7', 'l8', 'l9'] as const) {
      for (let seed = 1; seed <= 50; seed++) {
        const q = generateLessonQuestion(lesson, seed, CTX);
        if (q.kind !== 'choice') throw new Error('expected a choice question');
        expect(new Set(q.options).size).toBe(q.options.length);
        expect(q.options[q.correct]).toBeDefined();
      }
    }
  });

  it('L4 counts follow the configured trailing-zero rule', () => {
    const rng = createRng(5);
    for (let i = 0; i < 300; i++) {
      const n = randomWrittenNumber(rng);
      expect(n.text).toMatch(/^[\d,]+( × 10[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)?$/);
      expect(countSigFigs(n.mantissa, n.scientific, 'not-significant').count).toBeGreaterThan(0);
    }
  });

  it('L5 produces ties with the other convention as alternative', () => {
    const ties = Array.from({ length: 300 }, (_, i) =>
      generateLessonQuestion('l5', i + 1, CTX),
    ).filter((q) => q.kind === 'value' && q.spec.tieAlternative);
    expect(ties.length).toBeGreaterThan(10);
  });

  it('roundingRule explains down, up and both tie conventions', () => {
    expect(roundingRule(dec('7.84'), -1, 'half-even')).toBe('ap.rule.down');
    expect(roundingRule(dec('7.86'), -1, 'half-even')).toBe('ap.rule.up');
    expect(roundingRule(dec('7.85'), -1, 'half-even')).toBe('ap.rule.tieEven');
    expect(roundingRule(dec('7.85'), -1, 'half-up')).toBe('ap.rule.tieUp');
    expect(roundingRule(dec('2.451'), -1, 'half-even')).toBe('ap.rule.up');
  });

  it('mini quiz has 5 questions; the final quiz 20 covering every lesson at least twice', () => {
    expect(lessonQuiz('l3', 9, CTX)).toHaveLength(5);
    for (let seed = 1; seed <= 50; seed++) {
      const prompts = lessonQuiz('l1', seed, CTX).map(
        (q) => q.promptKey + JSON.stringify(q.promptParams),
      );
      expect(new Set(prompts).size, `seed ${seed}`).toBe(5);
    }
    const final = finalQuiz(9, CTX);
    expect(final).toHaveLength(20);
    for (const lesson of LESSON_IDS) {
      expect(final.filter((q) => q.lesson === lesson).length).toBeGreaterThanOrEqual(2);
    }
    expect(finalQuiz(9, CTX)).toEqual(final);
  });
});
