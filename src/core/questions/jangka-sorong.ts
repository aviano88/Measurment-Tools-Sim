import type { AnswerSpec, ExplanationStep } from '../check/types';
import {
  abs,
  add,
  type Dec,
  dec,
  div,
  divPrecise,
  eq,
  formatDec,
  fromInt,
  isZero,
  mul,
  type RoundingMode,
  roundToExp,
  sign,
  sub,
} from '../decimal/dec';
import { formatQuantity } from '../input/units';
import { createRng, type Rng } from '../rng/rng';
import { readingBreakdown, leastCount, type VernierParams } from '../scales/vernier';
import {
  analogUncertainty,
  type AnalogRule,
  mean,
  repeatedUncertainty,
  reportValue,
} from '../uncertainty/uncertainty';
import type { Question, Scenario } from './types';

/** Caliper questions (SPEC §9.5, §9.7). Pure: the same seed gives the same question everywhere. */

export type CaliperQuestionType = 'read' | 'measure' | 'zeroError' | 'uncertainty' | 'repeated';
export type CaliperObjectId = 'blok' | 'poros' | 'pipa' | 'cincin' | 'blok-lubang' | 'baut';
export type Measurement = 'outside' | 'inside' | 'depth' | 'flats' | 'thread';

export interface CaliperObject {
  id: CaliperObjectId;
  measurement: Measurement;
  /** True dimension being measured (mm). */
  value: Dec;
  /** Every dimension the 3D model needs (e.g. pipe od and id). */
  dims: Record<string, Dec>;
  /** Display name such as 1" or M12. */
  label?: string;
}

export interface CaliperScenario extends Scenario {
  kind: 'caliper';
  object: CaliperObject | null;
  /** Object starts on the bench; the trainee places it (lets the zero be checked first). */
  objectPlaced: boolean;
  zeroError: Dec;
  /** Initial jaw opening (mm). */
  gap: Dec;
  locked: boolean;
  contactAssist: boolean;
  /** Show the solution: jaws at contact (used by explanations). */
  solved?: boolean;
}

export interface CaliperVariant extends VernierParams {
  id: string;
}

/** Inch scale on the upper beam edge: 1/16" divisions, 8-line vernier → 1/128". */
export const INCH_VERNIER: VernierParams = { d: dec('1.5875'), n: 8, k: 1 };
const MM_PER_INCH = dec('25.4');

export interface CaliperOptions {
  variant: CaliperVariant;
  rangeMm: Dec;
  zeroError: { enabled: boolean; max: Dec };
  continuousValues: boolean;
  inchScale: boolean;
  ranges: Record<'blok' | 'poros' | 'cincin' | 'blokLubang', { min: Dec; max: Dec }>;
  pipes: { nps: string; od: Dec; wall: Dec }[];
  pipeDeviation: Dec;
  bolts: { size: string; flats: Dec; thread: Dec }[];
  boltDeviation: Dec;
  weights: Record<CaliperQuestionType, number>;
  analogRule: AnalogRule;
  deltaSigFigs: 1 | 2;
  roundingMode: RoundingMode;
  allowEquivalentUnits: boolean;
  contactAssist: boolean;
  /** Force a question type (learn mode, tests). */
  type?: CaliperQuestionType;
  /** Force the object and measurement (free exploration). */
  combo?: [CaliperObjectId, Measurement];
}

/** Data the caliper diagnosis rules need (AnswerSpec.diagnosisContext). */
export interface CaliperContext {
  type: CaliperQuestionType;
  lc: Dec;
  d: Dec;
  /** Breakdown of the uncorrected reading at contact. */
  main: Dec;
  index: number;
  reading: Dec;
  zeroError: Dec;
  /** What the inch scale shows at the same position (inches), if fitted. */
  inchReading?: Dec;
  /** Exams with zero error enabled grade whether the zero was checked (SPEC §9.4). */
  zeroCheckRequired: boolean;
  /** Merged in at submit time by the mode controller. */
  observedReading?: Dec;
  contact?: boolean;
}

const COMBOS: [CaliperObjectId, Measurement][] = [
  ['blok', 'outside'],
  ['poros', 'outside'],
  ['pipa', 'outside'],
  ['pipa', 'inside'],
  ['cincin', 'inside'],
  ['blok-lubang', 'depth'],
  ['baut', 'flats'],
  ['baut', 'thread'],
];

const ceilTo = (value: Dec, step: Dec) => mul(div(value, step, 0, 'ceil'), step);
const floorTo = (value: Dec, step: Dec) => mul(div(value, step, 0, 'floor'), step);

/** Uniform value on the step grid within [min, max]. */
const gridValue = (rng: Rng, min: Dec, max: Dec, step: Dec) =>
  rng.decStep(ceilTo(min, step), floorTo(max, step), step);

function weightedType(rng: Rng, weights: Record<CaliperQuestionType, number>): CaliperQuestionType {
  const entries = Object.entries(weights) as [CaliperQuestionType, number][];
  let pick = rng.int(
    1,
    entries.reduce((sum, [, w]) => sum + Math.max(0, w), 0),
  );
  for (const [type, weight] of entries) {
    pick -= Math.max(0, weight);
    if (pick <= 0) return type;
  }
  return 'measure';
}

function makeObject(rng: Rng, options: CaliperOptions, step: Dec): CaliperObject {
  const [id, measurement] = options.combo ?? rng.pick(COMBOS);
  const range = (key: keyof CaliperOptions['ranges']) =>
    gridValue(rng, options.ranges[key].min, options.ranges[key].max, step);
  switch (id) {
    case 'blok':
    case 'poros': {
      const value = range(id);
      return { id, measurement, value, dims: { size: value } };
    }
    case 'cincin': {
      const inner = range('cincin');
      return { id, measurement, value: inner, dims: { id: inner, od: add(inner, fromInt(16)) } };
    }
    case 'blok-lubang': {
      const depth = range('blokLubang');
      return { id, measurement, value: depth, dims: { depth } };
    }
    case 'pipa': {
      const pipe = rng.pick(options.pipes);
      const dev = options.pipeDeviation;
      const od = gridValue(rng, sub(pipe.od, dev), add(pipe.od, dev), step);
      const nominalId = sub(pipe.od, mul(fromInt(2), pipe.wall));
      const inner = gridValue(rng, sub(nominalId, dec('0.2')), add(nominalId, dec('0.2')), step);
      const value = measurement === 'outside' ? od : inner;
      return { id, measurement, value, dims: { od, id: inner }, label: pipe.nps };
    }
    case 'baut': {
      const bolt = rng.pick(options.bolts);
      const dev = options.boltDeviation;
      const flats = gridValue(rng, sub(bolt.flats, dev), bolt.flats, step);
      const thread = gridValue(rng, sub(bolt.thread, dev), bolt.thread, step);
      const value = measurement === 'flats' ? flats : thread;
      return { id, measurement, value, dims: { flats, thread }, label: bolt.size };
    }
  }
}

const mmText = (value: Dec) => formatQuantity(value, 'mm');

function readingSteps(ctx: CaliperContext): ExplanationStep[] {
  const fraction = mul(fromInt(ctx.index), ctx.lc);
  const loupe = 'vernier';
  return [
    {
      textKey: 'js.explain.main',
      params: { main: formatDec(ctx.main) },
      highlight: ['mainLineMarker'],
      loupe,
    },
    {
      textKey: 'js.explain.vernier',
      params: { index: String(ctx.index) },
      highlight: ['vernierLineMarker'],
      loupe,
    },
    {
      textKey: 'js.explain.fraction',
      params: { index: String(ctx.index), lc: formatDec(ctx.lc), fraction: formatDec(fraction) },
    },
    {
      textKey: 'js.explain.reading',
      params: {
        main: formatDec(ctx.main),
        fraction: formatDec(fraction),
        reading: formatDec(ctx.reading),
      },
    },
  ];
}

/** Generates one caliper question from its seed. */
export function generateCaliperQuestion(seed: number, options: CaliperOptions): Question {
  const rng = createRng(seed);
  const params = options.variant;
  const lc = leastCount(params);
  const step = options.continuousValues ? dec('0.01') : lc;
  const type = options.type ?? weightedType(rng, options.weights);

  const randomZero = (force: boolean): Dec => {
    if (!force && !options.zeroError.enabled) return fromInt(0);
    const max = options.zeroError.max;
    for (let tries = 0; tries < 20; tries++) {
      const e = gridValue(rng, sub(fromInt(0), max), max, lc);
      if (!force || !isZero(e)) return e;
    }
    return lc;
  };

  let object: CaliperObject | null = null;
  let zeroError = fromInt(0);
  let position: Dec; // true distance the vernier zero is from the main zero, minus the zero error
  let gap = fromInt(0);
  let locked = false;
  if (type === 'measure') {
    object = makeObject(rng, options, step);
    zeroError = randomZero(false);
    position = object.value;
    gap =
      object.measurement === 'inside' || object.measurement === 'depth'
        ? fromInt(0)
        : add(object.value, fromInt(10));
  } else if (type === 'zeroError') {
    zeroError = randomZero(true);
    position = fromInt(0);
  } else if (type === 'repeated') {
    // Five readings of one shaft (SPEC §9.7); a computation question, so the jaws stay free.
    position = gridValue(rng, options.ranges.poros.min, options.ranges.poros.max, step);
  } else {
    position = gridValue(rng, fromInt(0), sub(options.rangeMm, fromInt(10)), step);
    gap = position;
    locked = true; // "read the reading at a set position"
  }

  const raw = add(position, zeroError);
  const breakdown = readingBreakdown(params, raw);
  const context: CaliperContext = {
    type,
    lc,
    d: params.d,
    main: breakdown.main,
    index: breakdown.index,
    reading: breakdown.total,
    zeroError,
    zeroCheckRequired: type === 'measure' && options.zeroError.enabled,
    inchReading: options.inchScale
      ? roundToExp(
          divPrecise(readingBreakdown(INCH_VERNIER, raw).total, MM_PER_INCH),
          -7,
          'half-even',
        )
      : undefined,
  };

  const acceptedUnits = options.allowEquivalentUnits ? ['cm', 'm'] : [];
  const spec = (expected: Dec, extra: Partial<AnswerSpec> = {}): AnswerSpec => ({
    quantity: 'length',
    expected,
    unit: 'mm',
    acceptedUnits,
    resolution: lc,
    requireSigFigs: true,
    requireUnit: true,
    requireUncertainty: false,
    tolerance: options.continuousValues
      ? { mode: 'absolute', value: lc }
      : { mode: 'exact', value: fromInt(0) },
    diagnosisContext: { ...context },
    ...extra,
  });

  let answerSpec: AnswerSpec;
  let promptKey = `js.q.${type}`;
  const promptParams: Record<string, string> = {};
  let explanation = readingSteps(context);
  let hints: { key: string; params: Record<string, string> }[] = [
    { key: 'js.hint.look', params: {} },
    { key: 'js.hint.main', params: { main: formatDec(context.main) } },
  ];

  switch (type) {
    case 'read':
      answerSpec = spec(context.reading);
      break;
    case 'measure': {
      const corrected = sub(context.reading, zeroError);
      answerSpec = spec(corrected);
      promptKey = `js.q.measure.${object?.id}.${object?.measurement}`;
      promptParams.label = object?.label ?? '';
      if (!isZero(zeroError)) {
        explanation.push({
          textKey: 'js.explain.zero',
          params: {
            reading: formatDec(context.reading),
            e: formatDec(zeroError),
            result: formatDec(corrected),
          },
        });
      }
      hints = [{ key: 'js.hint.contact', params: {} }, hints[1]!];
      break;
    }
    case 'zeroError': {
      answerSpec = spec(zeroError);
      if (sign(zeroError) < 0) {
        explanation.push({
          textKey: 'js.explain.zeroNegative',
          params: {
            n: String(params.n),
            index: String(context.index),
            lc: formatDec(lc),
            e: formatDec(zeroError),
          },
        });
      }
      hints = [
        { key: 'js.hint.zero', params: {} },
        { key: 'js.hint.zeroIndex', params: { index: String(context.index) } },
      ];
      break;
    }
    case 'uncertainty': {
      const delta = analogUncertainty(lc, options.analogRule);
      // ½ NST is exact by definition, so Δx is not rounded; x₀ takes its decimal place.
      const x0 = roundToExp(context.reading, delta.exp, options.roundingMode);
      answerSpec = spec(x0, { requireUncertainty: true, expectedUncertainty: delta });
      explanation.push({
        textKey: 'js.explain.uncertainty',
        params: { lc: formatDec(lc), delta: formatDec(delta) },
      });
      break;
    }
    case 'repeated': {
      const values = Array.from({ length: 5 }, () =>
        add(position, mul(fromInt(rng.int(-1, 1)), lc)),
      );
      const average = mean(values);
      const delta = repeatedUncertainty(values);
      const report = (mode: RoundingMode) =>
        reportValue(average, isZero(delta) ? analogUncertainty(lc, options.analogRule) : delta, {
          mode,
          deltaSigFigs: options.deltaSigFigs,
        });
      const result = report(options.roundingMode);
      const other = report(options.roundingMode === 'half-even' ? 'half-up' : 'half-even');
      answerSpec = spec(result.x, {
        requireUncertainty: true,
        expectedUncertainty: result.delta,
        tieAlternative: eq(other.x, result.x) ? undefined : other.x,
      });
      promptParams.values = values.map((v) => formatDec(v)).join('; ');
      explanation = [
        {
          textKey: 'js.explain.mean',
          params: {
            sum: formatDec(values.reduce(add, fromInt(0))),
            mean: formatDec(roundToExp(average, -4, 'half-even')),
          },
        },
        {
          textKey: 'js.explain.repeatedDelta',
          params: { delta: formatDec(roundToExp(abs(delta), -4, 'half-even')) },
        },
      ];
      hints = [
        { key: 'js.hint.mean', params: {} },
        { key: 'js.hint.repeatedFormula', params: {} },
      ];
      break;
    }
  }

  const expected = Array.isArray(answerSpec.expected)
    ? answerSpec.expected[0]
    : answerSpec.expected;
  const written = answerSpec.expectedUncertainty
    ? `(${formatDec(expected!)} ± ${formatDec(answerSpec.expectedUncertainty)}) mm`
    : mmText(expected!);
  explanation.push({ textKey: 'js.explain.write', params: { answer: written } });

  const scenario: CaliperScenario = {
    kind: 'caliper',
    object,
    objectPlaced: false,
    zeroError,
    gap,
    locked,
    contactAssist: options.contactAssist,
  };
  return {
    id: `jangka-sorong-${type}-${seed}`,
    toolId: 'jangka-sorong',
    variantId: params.id,
    scenario,
    promptKey,
    promptParams,
    answerSpec,
    seed,
    hints,
    explanation,
  };
}
