import {
  abs,
  add,
  cmp,
  type Dec,
  dec,
  eq,
  formatDec,
  fromInt,
  isZero,
  mul,
  sign,
  sub,
} from '../../decimal/dec';
import { formatQuantity } from '../../input/units';
import type { CaliperContext } from '../../questions/jangka-sorong';
import { SHARED_RULES } from '../shared-rules';
import type { DiagnosisRule, RuleContext } from '../types';

/** Caliper diagnosis rules (SPEC §9.8), most specific first. */

const context = (ctx: RuleContext) => ctx.spec.diagnosisContext as unknown as CaliperContext;
const expectedOf = (ctx: RuleContext): Dec => {
  const expected = ctx.spec.expected;
  return Array.isArray(expected) ? (expected[0] as Dec) : expected;
};
/** Answer value in mm differs from the expected value by exactly `delta`. */
const offBy = (ctx: RuleContext, delta: Dec) =>
  ctx.value !== undefined && eq(sub(ctx.value, expectedOf(ctx)), delta);
const isReading = (ctx: RuleContext) => context(ctx).type !== 'repeated';
const mm = (value: Dec) => formatQuantity(value, 'mm');

export const CALIPER_RULES: DiagnosisRule[] = [
  {
    id: 'js-no-contact',
    severity: 'error',
    messageKey: 'js.diagnosis.noContact',
    // Read correctly, but the jaws did not touch the object (addition, docs/DECISIONS.md).
    when: (_, ctx) => {
      const c = context(ctx);
      return (
        c.type === 'measure' &&
        c.contact === false &&
        !ctx.valueCorrect &&
        c.observedReading !== undefined &&
        ctx.value !== undefined &&
        eq(ctx.value, c.observedReading)
      );
    },
  },
  {
    id: 'js-zero-not-corrected',
    severity: 'error',
    messageKey: 'js.diagnosis.zeroNotCorrected',
    lesson: 'l8',
    when: (_, ctx) => {
      const c = context(ctx);
      return (
        !isZero(c.zeroError) &&
        c.type === 'measure' &&
        ctx.value !== undefined &&
        eq(ctx.value, c.reading)
      );
    },
    params: (_, ctx) => ({ e: mm(context(ctx).zeroError) }),
  },
  {
    id: 'js-zero-wrong-sign',
    severity: 'error',
    messageKey: 'js.diagnosis.zeroWrongSign',
    lesson: 'l8',
    when: (_, ctx) => {
      const c = context(ctx);
      return (
        !isZero(c.zeroError) &&
        c.type === 'measure' &&
        ctx.value !== undefined &&
        eq(ctx.value, add(c.reading, c.zeroError))
      );
    },
    params: (_, ctx) => ({ e: mm(context(ctx).zeroError) }),
  },
  {
    id: 'js-zero-negative',
    severity: 'error',
    messageKey: 'js.diagnosis.zeroNegative',
    lesson: 'l8',
    // Negative zero error read as the vernier fraction itself, or with the sign flipped.
    when: (_, ctx) => {
      const c = context(ctx);
      if (c.type !== 'zeroError' || sign(c.zeroError) >= 0 || ctx.value === undefined) return false;
      const fraction = mul(fromInt(c.index), c.lc);
      return eq(ctx.value, fraction) || eq(ctx.value, sub(fromInt(0), c.zeroError));
    },
    params: (_, ctx) => {
      const c = context(ctx);
      return { index: String(c.index), lc: formatDec(c.lc), e: mm(c.zeroError) };
    },
  },
  {
    id: 'js-main-next-line',
    severity: 'error',
    messageKey: 'js.diagnosis.mainNextLine',
    lesson: 'l1',
    when: (_, ctx) => isReading(ctx) && offBy(ctx, context(ctx).d),
  },
  {
    id: 'js-main-prev-line',
    severity: 'error',
    messageKey: 'js.diagnosis.mainPrevLine',
    lesson: 'l1',
    when: (_, ctx) => isReading(ctx) && offBy(ctx, sub(fromInt(0), context(ctx).d)),
  },
  {
    id: 'js-vernier-not-multiplied',
    severity: 'error',
    messageKey: 'js.diagnosis.vernierNotMultiplied',
    lesson: 'l1',
    // main + i × 0,1 (or × 0,01) while the least count is something else; also after correction.
    when: (_, ctx) => {
      const c = context(ctx);
      if (!isReading(ctx) || ctx.value === undefined || ctx.valueCorrect) return false;
      const value = ctx.value;
      return ['0.1', '0.01']
        .map(dec)
        .filter((step) => !eq(step, c.lc))
        .some((step) => {
          const wrong = add(c.main, mul(fromInt(c.index), step));
          return eq(value, wrong) || (c.type === 'measure' && eq(value, sub(wrong, c.zeroError)));
        });
    },
    params: (_, ctx) => ({ lc: mm(context(ctx).lc), index: String(context(ctx).index) }),
  },
  {
    id: 'js-vernier-off-by-one',
    severity: 'error',
    messageKey: 'js.diagnosis.vernierOffByOne',
    lesson: 'l1',
    when: (_, ctx) =>
      isReading(ctx) &&
      ctx.value !== undefined &&
      eq(abs(sub(ctx.value, expectedOf(ctx))), context(ctx).lc),
    params: (_, ctx) => ({ index: String(context(ctx).index) }),
  },
  {
    id: 'js-cm-mm',
    severity: 'error',
    messageKey: 'js.diagnosis.cmMm',
    lesson: 'l1',
    when: (_, ctx) => {
      if (ctx.value === undefined || isZero(expectedOf(ctx))) return false;
      const expected = expectedOf(ctx);
      return eq(mul(ctx.value, fromInt(10)), expected) || eq(ctx.value, mul(expected, fromInt(10)));
    },
  },
  {
    id: 'js-inch-scale',
    severity: 'error',
    messageKey: 'js.diagnosis.inchScale',
    when: (answer, ctx) => {
      const inch = context(ctx).inchReading;
      if (!inch || ctx.valueCorrect) return false;
      // Typed number within half an inch-vernier step (1/256") of the inch reading.
      return cmp(abs(sub(answer.value, inch)), dec('0.0039')) <= 0;
    },
    params: (_, ctx) => ({ inch: formatDec(context(ctx).inchReading ?? fromInt(0)) }),
  },
  {
    id: 'js-sigfig-too-few',
    severity: 'error',
    messageKey: 'js.diagnosis.sigfigTooFew',
    lesson: 'l4',
    // SPEC §9.8: value equal, fewer decimals (a wrong value is reported by the value criterion).
    when: (_, ctx) => ctx.spec.requireSigFigs && ctx.precision < 0 && ctx.valueCorrect,
    params: (_, ctx) => ({ example: ctx.example, decimals: String(-expectedOf(ctx).exp) }),
  },
  {
    id: 'js-sigfig-too-many',
    severity: 'error',
    messageKey: 'js.diagnosis.sigfigTooMany',
    lesson: 'l4',
    when: (_, ctx) => ctx.spec.requireSigFigs && ctx.precision > 0,
    params: (_, ctx) => ({ lc: mm(context(ctx).lc), example: ctx.example }),
  },
  ...SHARED_RULES.filter((rule) => rule.id !== 'sigfig-too-few' && rule.id !== 'sigfig-too-many'),
];
