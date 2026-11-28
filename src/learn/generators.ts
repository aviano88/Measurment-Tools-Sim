import type { AnswerSpec, ExplanationStep } from '../core/check/types';
import {
  abs,
  add,
  cmp,
  type Dec,
  dec,
  digitCount,
  div,
  eq,
  formatDec,
  fromInt,
  leadingExponent,
  mul,
  type RoundingMode,
  roundToExp,
  sub,
  toScientific,
} from '../core/decimal/dec';
import { formatQuantity, getUnit } from '../core/input/units';
import { createRng, type Rng } from '../core/rng/rng';
import { leastCount } from '../core/scales/vernier';
import { computeWithSigFigs, type Expr } from '../core/sigfig/compute';
import { countSigFigs, roundToSigFigs, significantMask } from '../core/sigfig/sigfig';
import {
  analogUncertainty,
  mean,
  repeatedUncertainty,
  reportValue,
} from '../core/uncertainty/uncertainty';
import {
  type ChoiceQuestion,
  LESSON_IDS,
  type LessonId,
  type QuizContext,
  type QuizQuestion,
  type ValueQuestion,
} from './types';

/** Seeded mini-quiz and final-quiz questions for the Angka Penting lessons (SPEC §16). */

const other = (mode: RoundingMode): RoundingMode =>
  mode === 'half-even' ? 'half-up' : 'half-even';
const grid = (rng: Rng, min: string, max: string, step: Dec) =>
  rng.decStep(
    mul(div(dec(min), step, 0, 'ceil'), step),
    mul(div(dec(max), step, 0, 'floor'), step),
    step,
  );
const SUPER = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const superscript = (n: number) =>
  `${n < 0 ? '⁻' : ''}${[...String(Math.abs(n))].map((d) => SUPER[Number(d)]).join('')}`;
const write = (answer: string): ExplanationStep => ({
  textKey: 'ap.explain.write',
  params: { answer },
});

/**
 * How a result must be written: scientific notation when a significant zero would otherwise
 * trail an integer (5,40 × 10³, 5,0 × 10¹), because "5400" or "50" would lose those zeros.
 */
export function writtenValue(value: Dec): string {
  const trailingZero = value.exp >= 0 && value.int !== 0n && value.int % 10n === 0n;
  if (value.exp <= 0 && !trailingZero) return formatDec(value);
  const { mantissa, exponent } = toScientific(value);
  return `${mantissa} × 10${superscript(exponent)}`;
}

export function spec(expected: Dec, unit: string, extra: Partial<AnswerSpec> = {}): AnswerSpec {
  const quantity = (getUnit(unit)?.quantity ?? 'ratio') as AnswerSpec['quantity'];
  return {
    quantity,
    expected,
    unit,
    acceptedUnits: unit === 'mm' ? ['cm'] : [],
    resolution: fromInt(0),
    requireSigFigs: false,
    requireUnit: unit !== '',
    requireUncertainty: false,
    tolerance: { mode: 'exact', value: fromInt(0) },
    diagnosisContext: {},
    ...extra,
  };
}

const value = (
  lesson: LessonId,
  seed: number,
  promptKey: string,
  promptParams: Record<string, string>,
  answerSpec: AnswerSpec,
  explanation: ExplanationStep[],
): ValueQuestion => ({
  kind: 'value',
  lesson,
  seed,
  promptKey,
  promptParams,
  spec: answerSpec,
  units: answerSpec.unit ? [answerSpec.unit, ...answerSpec.acceptedUnits] : [],
  explanation,
});

function choice(
  rng: Rng,
  lesson: LessonId,
  seed: number,
  promptKey: string,
  promptParams: Record<string, string>,
  correctKey: string,
  wrongKeys: string[],
  explanationKey: string,
): ChoiceQuestion {
  const options = [correctKey, ...wrongKeys];
  for (let i = options.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [options[i], options[j]] = [options[j]!, options[i]!];
  }
  return {
    kind: 'choice',
    lesson,
    seed,
    promptKey,
    promptParams,
    options,
    correct: options.indexOf(correctKey),
    explanationKey,
  };
}

/** L1: least count of a described instrument. */
function l1(rng: Rng, seed: number): QuizQuestion {
  const cases: (() => QuizQuestion)[] = [
    () => {
      const [n, k] = rng.pick([
        [10, 1],
        [20, 2],
        [50, 1],
        [20, 1],
      ] as const);
      const lc = leastCount({ d: dec('1'), n, k });
      const params = { n: String(n), span: String(n * k - 1), lc: formatDec(lc) };
      return value('l1', seed, 'ap.q.l1.vernier', params, spec(lc, 'mm'), [
        { textKey: 'ap.explain.l1.vernier', params },
      ]);
    },
    () => {
      const [pitch, n] = rng.pick([
        ['0.5', 50],
        ['1', 100],
      ] as const);
      const lc = leastCount({ d: dec(pitch), n, k: 1 });
      const params = { pitch: formatDec(dec(pitch)), n: String(n), lc: formatDec(lc) };
      return value('l1', seed, 'ap.q.l1.micrometer', params, spec(lc, 'mm'), [
        { textKey: 'ap.explain.l1.micrometer', params },
      ]);
    },
    () => {
      const n = rng.pick([10, 20] as const);
      const lc = leastCount({ d: dec('10'), n, k: 1 });
      const params = { n: String(n), lc: formatDec(lc) };
      return value('l1', seed, 'ap.q.l1.ruler', params, spec(lc, 'mm'), [
        { textKey: 'ap.explain.l1.ruler', params },
      ]);
    },
    () => {
      const n = rng.pick([2, 5, 10] as const);
      const lc = leastCount({ d: dec('1'), n, k: 1 });
      const params = { n: String(n), lc: formatDec(lc) };
      return value('l1', seed, 'ap.q.l1.dial', params, spec(lc, 'bar'), [
        { textKey: 'ap.explain.l1.dial', params },
      ]);
    },
    () => {
      const range = rng.pick(['6', '60', '600'] as const);
      const lc = leastCount({ d: dec(range), n: 6000, k: 1 });
      const params = { range, lc: formatDec(lc) };
      return value('l1', seed, 'ap.q.l1.digital', params, spec(lc, 'V'), [
        { textKey: 'ap.explain.l1.digital', params },
      ]);
    },
  ];
  return rng.pick(cases)();
}

const INSTRUMENTS = [
  { id: 'mistar', lc: '0.1', unit: 'cm', analog: true, min: '5', max: '30' },
  { id: 'jangka010', lc: '0.1', unit: 'mm', analog: true, min: '10', max: '140' },
  { id: 'jangka005', lc: '0.05', unit: 'mm', analog: true, min: '10', max: '140' },
  { id: 'mikrometer', lc: '0.01', unit: 'mm', analog: true, min: '1', max: '24' },
  { id: 'multimeter', lc: '0.001', unit: 'V', analog: false, min: '1', max: '5.9' },
] as const;

/** L2: write a single reading as (x₀ ± Δx). */
function l2(rng: Rng, seed: number, ctx: QuizContext): QuizQuestion {
  const instrument = rng.pick(INSTRUMENTS);
  const lc = dec(instrument.lc);
  const reading = grid(rng, instrument.min, instrument.max, lc);
  // Analog: ½ NST as is (docs/DECISIONS.md); digital: one digit of the last place.
  const delta = instrument.analog ? analogUncertainty(lc, ctx.analogRule) : lc;
  const x0 = roundToExp(reading, delta.exp, ctx.roundingMode);
  const answer = `(${formatDec(x0)} ± ${formatDec(delta)}) ${instrument.unit}`;
  return value(
    'l2',
    seed,
    `ap.q.l2.${instrument.id}`,
    { reading: formatQuantity(reading, instrument.unit) },
    spec(x0, instrument.unit, {
      requireSigFigs: true,
      requireUncertainty: true,
      expectedUncertainty: delta,
      resolution: lc,
    }),
    [
      {
        textKey: instrument.analog ? 'ap.explain.l2.analog' : 'ap.explain.l2.digital',
        params: { lc: formatDec(lc), delta: formatDec(delta) },
      },
      write(answer),
    ],
  );
}

/** (x̄ ± Δx) question for given repeated readings; also used by the L3 widget. */
export function repeatedQuestion(
  values: Dec[],
  step: Dec,
  seed: number,
  ctx: QuizContext,
): ValueQuestion {
  const average = mean(values);
  const raw = repeatedUncertainty(values);
  const delta = cmp(raw, fromInt(0)) === 0 ? mul(step, dec('0.5')) : raw;
  const report = (mode: RoundingMode) =>
    reportValue(average, delta, { mode, deltaSigFigs: ctx.deltaSigFigs });
  const result = report(ctx.roundingMode);
  const alt = report(other(ctx.roundingMode));
  const sumSquares = values.reduce((total, x) => add(total, mul(x, x)), fromInt(0));
  return value(
    'l3',
    seed,
    'ap.q.l3',
    { values: values.map((v) => formatDec(v)).join('; ') },
    spec(result.x, 'mm', {
      requireSigFigs: true,
      requireUncertainty: true,
      expectedUncertainty: result.delta,
      tieAlternative: eq(alt.x, result.x) ? undefined : alt.x,
    }),
    [
      {
        textKey: 'ap.explain.l3.mean',
        params: {
          sum: formatDec(values.reduce(add, fromInt(0))),
          n: String(values.length),
          mean: formatDec(roundToSigFigs(average, 6, 'half-even')),
        },
      },
      { textKey: 'ap.explain.l3.squares', params: { squares: formatDec(sumSquares) } },
      {
        textKey: 'ap.explain.l3.delta',
        params: { delta: formatDec(roundToSigFigs(abs(delta), 3, 'half-even')) },
      },
      write(`(${formatDec(result.x)} ± ${formatDec(result.delta)}) mm`),
    ],
  );
}

/** L3: five repeated readings → (x̄ ± Δx). */
function l3(rng: Rng, seed: number, ctx: QuizContext): QuizQuestion {
  const step = dec(rng.pick(['0.05', '0.01'] as const));
  const center = grid(rng, '10', '30', step);
  const values = Array.from({ length: 5 }, () => add(center, mul(fromInt(rng.int(-2, 2)), step)));
  return repeatedQuestion(values, step, seed, ctx);
}

export interface WrittenNumber {
  /** Digits with '.' as decimal mark, no sign or exponent. */
  mantissa: string;
  scientific: boolean;
  exponent: number;
  /** As shown to the trainee: "0,0042", "2,30 × 10⁻⁴". */
  text: string;
}

const digits = (rng: Rng, n: number, nonZeroFirst = true) =>
  Array.from({ length: n }, (_, i) => String(rng.int(i === 0 && nonZeroFirst ? 1 : 0, 9))).join('');

/** Numbers that exercise every rule of SPEC §7.7 (leading, captive and trailing zeros, scientific). */
export function randomWrittenNumber(rng: Rng): WrittenNumber {
  const pattern = rng.int(0, 5);
  let mantissa: string;
  let scientific = false;
  let exponent = 0;
  switch (pattern) {
    case 0:
      mantissa = `0.${'0'.repeat(rng.int(1, 3))}${digits(rng, rng.int(1, 3))}`;
      break;
    case 1:
      mantissa = `${digits(rng, rng.int(1, 2))}.${digits(rng, rng.int(0, 2), false)}0`;
      break;
    case 2:
      mantissa =
        `${rng.int(1, 9)}${'0'.repeat(rng.int(1, 3))}${rng.int(1, 9)}.${digits(rng, rng.int(0, 2), false)}`.replace(
          /\.$/,
          '',
        );
      break;
    case 3:
      mantissa = `${digits(rng, rng.int(1, 2))}${'0'.repeat(rng.int(1, 3))}`;
      break;
    case 4:
      mantissa = `${rng.int(1, 9)}.${digits(rng, rng.int(1, 2), false)}${rng.int(0, 1) ? '0' : ''}`;
      scientific = true;
      exponent = rng.pick([-5, -4, -3, -2, 2, 3, 4, 5, 6]);
      break;
    default:
      mantissa = `${digits(rng, rng.int(1, 3))}.${digits(rng, rng.int(1, 4), false)}`;
  }
  const text = `${mantissa.replace('.', ',')}${scientific ? ` × 10${superscript(exponent)}` : ''}`;
  return { mantissa, scientific, exponent, text };
}

/** L4: how many significant figures. */
function l4(rng: Rng, seed: number, ctx: QuizContext): QuizQuestion {
  const number = randomWrittenNumber(rng);
  const { count } = countSigFigs(number.mantissa, number.scientific, ctx.trailingZeros);
  const mask = significantMask(number.mantissa, number.scientific, ctx.trailingZeros);
  const marked = [...number.mantissa].filter((_, i) => mask[i]).join('');
  return value('l4', seed, 'ap.q.l4', { number: number.text }, spec(fromInt(count), ''), [
    {
      textKey: 'ap.explain.l4',
      params: { number: number.text, digits: marked, count: String(count) },
    },
  ]);
}

/** Why a value rounds the way it does, for the explanation. */
export function roundingRule(value: Dec, exp: number, mode: RoundingMode): string {
  const kept = roundToExp(value, exp, 'trunc');
  const dropped = abs(sub(value, kept));
  const half = mul(dec('5'), { int: 1n, exp: exp - 1 });
  const order = cmp(dropped, half);
  if (order < 0) return 'ap.rule.down';
  if (order > 0) return 'ap.rule.up';
  return mode === 'half-even' ? 'ap.rule.tieEven' : 'ap.rule.tieUp';
}

/** L5: round to n significant figures or n decimals; a third of the questions are ties. */
function l5(rng: Rng, seed: number, ctx: QuizContext): QuizQuestion {
  const bySigFigs = rng.int(0, 1) === 1;
  const n = bySigFigs ? rng.int(2, 3) : rng.int(1, 2);
  const keep = bySigFigs ? n : n + 1;
  const tail = rng.int(0, 2) === 0 ? '5' : digits(rng, rng.int(1, 2), false);
  const whole = bySigFigs
    ? digits(rng, keep) + tail
    : `${rng.int(1, 9)}.${digits(rng, n, false)}${tail}`;
  const number = bySigFigs ? dec(`${whole.slice(0, 1)}.${whole.slice(1)}`) : dec(whole);
  const exp = bySigFigs ? leadingExponent(number) - n + 1 : -n;
  const round = (mode: RoundingMode) =>
    bySigFigs ? roundToSigFigs(number, n, mode) : roundToExp(number, exp, mode);
  const result = round(ctx.roundingMode);
  const alt = round(other(ctx.roundingMode));
  return value(
    'l5',
    seed,
    bySigFigs ? 'ap.q.l5.sigfigs' : 'ap.q.l5.decimals',
    { value: formatDec(number), n: String(n) },
    spec(result, '', { requireSigFigs: true, tieAlternative: eq(alt, result) ? undefined : alt }),
    [
      {
        textKey: roundingRule(number, exp, ctx.roundingMode),
        params: { value: formatDec(number), result: writtenValue(result) },
      },
      write(writtenValue(result)),
    ],
  );
}

/** A measured operand with 2–4 significant figures. */
function operand(rng: Rng, minExp: number, maxExp: number): Dec {
  const n = rng.int(2, 4);
  return { int: BigInt(digits(rng, n)), exp: rng.int(minExp, maxExp) };
}

/** L6: arithmetic with significant figures. */
function l6(rng: Rng, seed: number, ctx: QuizContext): QuizQuestion {
  const kind = rng.pick(['add', 'sub', 'mul', 'div', 'pow'] as const);
  let a = operand(rng, -2, 0);
  let b = operand(rng, -3, -1);
  if (kind === 'sub' && cmp(a, b) < 0) [a, b] = [b, a];
  const measured = (v: Dec): Expr => ({ kind: 'measured', value: v });
  const expr: Expr =
    kind === 'pow'
      ? { kind: 'pow', base: measured(a), exponent: 2 }
      : { kind, left: measured(a), right: measured(b) };
  const result = computeWithSigFigs(expr, ctx.roundingMode);
  const alt = computeWithSigFigs(expr, other(ctx.roundingMode));
  const ruleKey =
    result.limit.type === 'decimals' ? 'ap.explain.l6.decimals' : 'ap.explain.l6.sigfigs';
  const n =
    result.limit.type === 'decimals'
      ? result.limit.decimals
      : result.limit.type === 'sigfigs'
        ? result.limit.sigFigs
        : 0;
  const shown =
    digitCount(result.unrounded) > 8
      ? roundToSigFigs(result.unrounded, 8, 'half-even')
      : result.unrounded;
  return value(
    'l6',
    seed,
    `ap.q.l6.${kind}`,
    { a: formatDec(a), b: formatDec(b) },
    spec(result.rounded, '', {
      requireSigFigs: true,
      tieAlternative: eq(alt.rounded, result.rounded) ? undefined : alt.rounded,
    }),
    [
      { textKey: 'ap.explain.l6.unrounded', params: { value: formatDec(shown) } },
      { textKey: ruleKey, params: { n: String(n) } },
      write(writtenValue(result.rounded)),
    ],
  );
}

/** L7: accuracy vs precision of a data set. */
function l7(rng: Rng, seed: number): QuizQuestion {
  const biased = rng.int(0, 1) === 1;
  const spread = rng.int(0, 1) === 1;
  const category = (biased ? 2 : 0) + (spread ? 1 : 0); // 0 both, 1 accurate only, 2 precise only, 3 neither
  const truth = dec('50.00');
  const offset = biased ? dec(rng.pick(['1.20', '-1.20', '0.90'] as const)) : fromInt(0);
  const step = spread ? dec('0.30') : dec('0.01');
  // Symmetric spread (−2…+2 steps, shuffled) keeps the mean exactly at truth + offset.
  const steps = [-2, -1, 0, 1, 2];
  for (let i = steps.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [steps[i], steps[j]] = [steps[j]!, steps[i]!];
  }
  const values = steps.map((k) => add(add(truth, offset), mul(fromInt(k), step)));
  const keys = [
    'ap.option.l7.both',
    'ap.option.l7.accurate',
    'ap.option.l7.precise',
    'ap.option.l7.neither',
  ];
  const correct = keys[category]!;
  return choice(
    rng,
    'l7',
    seed,
    'ap.q.l7',
    { truth: formatDec(truth), values: values.map((v) => formatDec(v)).join('; ') },
    correct,
    keys.filter((k) => k !== correct),
    `ap.explain.l7.${category}`,
  );
}

/** SPEC §16 L8: scenarios and their error type. */
export const ERROR_SCENARIOS = [
  ['zero', 'sistematis'],
  ['parallax', 'sistematis'],
  ['calibration', 'sistematis'],
  ['overtight', 'sistematis'],
  ['friction', 'sistematis'],
  ['misread', 'umum'],
  ['miswrite', 'umum'],
  ['wrongTool', 'umum'],
  ['fluctuation', 'acak'],
  ['vibration', 'acak'],
  ['pulsation', 'acak'],
  ['noise', 'acak'],
] as const;
const ERROR_TYPES = ['umum', 'sistematis', 'acak'] as const;

function l8(rng: Rng, seed: number): QuizQuestion {
  const [id, type] = rng.pick(ERROR_SCENARIOS);
  const key = (t: string) => `ap.option.l8.${t}`;
  return choice(
    rng,
    'l8',
    seed,
    `ap.scenario.${id}`,
    {},
    key(type),
    ERROR_TYPES.filter((t) => t !== type).map(key),
    `ap.explain.l8.${type}`,
  );
}

/** SPEC §16 L9: a measuring need and the right instrument. */
export const NEEDS = [
  ['wire', 'mikrometer'],
  ['pipeLength', 'meteran'],
  ['pulsating', 'gaugeSnubber'],
  ['bore', 'jangkaSorong'],
  ['motorCurrent', 'tangAmpere'],
  ['insulation', 'megger'],
  ['battery', 'multimeter'],
  ['bevelAngle', 'bevel'],
] as const;
export const INSTRUMENT_KEYS = [...new Set(NEEDS.map(([, instrument]) => instrument))];

function l9(rng: Rng, seed: number): QuizQuestion {
  const [need, instrument] = rng.pick(NEEDS);
  const wrong = INSTRUMENT_KEYS.filter((i) => i !== instrument);
  const distractors: string[] = [];
  while (distractors.length < 3) {
    const pick = rng.pick(wrong);
    if (!distractors.includes(pick)) distractors.push(pick);
  }
  const key = (i: string) => `ap.instrument.${i}`;
  return choice(
    rng,
    'l9',
    seed,
    `ap.need.${need}`,
    {},
    key(instrument),
    distractors.map(key),
    `ap.explain.l9.${need}`,
  );
}

const GENERATORS: Record<LessonId, (rng: Rng, seed: number, ctx: QuizContext) => QuizQuestion> = {
  l1,
  l2,
  l3,
  l4,
  l5,
  l6,
  l7,
  l8,
  l9,
};

export const generateLessonQuestion = (
  lesson: LessonId,
  seed: number,
  ctx: QuizContext,
): QuizQuestion => GENERATORS[lesson](createRng(seed), seed, ctx);

/** Seeds of one quiz, derived from a quiz seed. */
const childSeed = (seed: number, i: number) => (seed + Math.imul(i + 1, 0x9e3779b9)) >>> 0;

const identity = (q: QuizQuestion) => `${q.promptKey}|${JSON.stringify(q.promptParams)}`;

/** Five questions of one lesson, skipping exact repeats (up to 10 draws per question). */
export function lessonQuiz(
  lesson: LessonId,
  seed: number,
  ctx: QuizContext,
  count = 5,
): QuizQuestion[] {
  const questions: QuizQuestion[] = [];
  const seen = new Set<string>();
  for (let i = 0; questions.length < count; i++) {
    const q = generateLessonQuestion(lesson, childSeed(seed, i), ctx);
    if (seen.has(identity(q)) && i < count * 10) continue;
    seen.add(identity(q));
    questions.push(q);
  }
  return questions;
}

/** Final quiz: 20 questions, every lesson at least twice, in shuffled order (SPEC §16). */
export function finalQuiz(seed: number, ctx: QuizContext, count = 20): QuizQuestion[] {
  const rng = createRng(seed);
  const lessons: LessonId[] = Array.from(
    { length: count },
    (_, i) => LESSON_IDS[i % LESSON_IDS.length]!,
  );
  for (let i = lessons.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [lessons[i], lessons[j]] = [lessons[j]!, lessons[i]!];
  }
  return lessons.map((lesson, i) => generateLessonQuestion(lesson, childSeed(seed, i), ctx));
}
