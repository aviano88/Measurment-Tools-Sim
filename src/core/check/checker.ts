import { abs, cmp, type Dec, eq, leadingExponent, mul, sub } from '../decimal/dec';
import { inUnit, type ParsedMeasurement } from '../input/parse';
import { decimalShift, formatQuantity, getUnit } from '../input/units';
import { sigFigsOf } from '../sigfig/sigfig';
import { scoreCriteria } from './scoring';
import { SHARED_RULES, unitAccepted } from './shared-rules';
import type {
  AnswerSpec,
  CheckResult,
  Criterion,
  DiagnosisRule,
  ExplanationStep,
  RuleContext,
  SafetyViolation,
  ScoringWeights,
  Severity,
} from './types';

export interface CheckOptions {
  acceptBothRoundings: boolean;
  weights: ScoringWeights;
  /** Tool rules followed by the shared ones; defaults to SHARED_RULES. */
  rules?: DiagnosisRule[];
  explanationSteps?: ExplanationStep[];
  /** Procedure criterion computed by the tool from its procedure log. */
  procedure?: Criterion;
  safetyViolation?: SafetyViolation;
}

const SEVERITY_RANK: Record<Severity, number> = { error: 0, warning: 1, info: 2 };

export function withinTolerance(value: Dec, expected: Dec, tolerance: AnswerSpec['tolerance']) {
  const diff = abs(sub(value, expected));
  switch (tolerance.mode) {
    case 'exact':
      return eq(value, expected);
    case 'absolute':
      return cmp(diff, tolerance.value) <= 0;
    case 'relative':
      return cmp(diff, mul(tolerance.value, abs(expected))) <= 0;
  }
}

const criterion = (passed: boolean, name: string, params?: Record<string, string>): Criterion => ({
  passed,
  messageKey: `check.${name}.${passed ? 'pass' : 'fail'}`,
  params,
});

/** Power of ten of the last significant digit as written ("3500" with 2 AP → 2). */
function lastDigitPlace(answer: ParsedMeasurement): number {
  const { value, sigFigs } = answer;
  return value.int === 0n ? value.exp : leadingExponent(value) - sigFigs + 1;
}

/**
 * Checks a measurement answer (SPEC §7.9). Precision is compared by the place of the last
 * written digit in the expected unit, so it follows the instrument resolution; the expected
 * value's own scale (23,40 → hundredths) defines the target.
 */
export function checkMeasurement(
  answer: ParsedMeasurement,
  spec: AnswerSpec,
  options: CheckOptions,
): CheckResult {
  const expected = Array.isArray(spec.expected) ? spec.expected : [spec.expected];
  const first = expected[0];
  if (!first) throw new Error('AnswerSpec.expected is empty');
  const target = getUnit(spec.unit);
  // A missing unit is read as the expected unit; the unit criterion reports it separately.
  const convertible = !answer.unit || answer.unit.quantity === target?.quantity;
  const inSpec = !convertible ? undefined : target ? inUnit(answer, target) : answer;
  const value = inSpec?.value;

  const matches = (candidates: Dec[]) =>
    value !== undefined && candidates.some((e) => withinTolerance(value, e, spec.tolerance));
  const direct = matches(expected);
  const tieMatched =
    !direct &&
    options.acceptBothRoundings &&
    !!spec.tieAlternative &&
    matches([spec.tieAlternative]);
  const valueCorrect = direct || tieMatched;

  const shift = answer.unit && target && convertible ? decimalShift(answer.unit, target) : 0;
  const precision =
    shift === null
      ? answer.sigFigs - sigFigsOf(first)
      : first.exp - (lastDigitPlace(answer) + shift);
  const example = formatQuantity(first, spec.unit);

  const criteria: CheckResult['criteria'] = { value: criterion(valueCorrect, 'value') };
  if (spec.requireSigFigs) criteria.sigFigs = criterion(precision === 0, 'sigFigs', { example });
  if (spec.requireUnit) {
    criteria.unit = criterion(unitAccepted(answer.unit?.symbol, spec), 'unit', { unit: spec.unit });
  }
  const uncertainty = inSpec?.uncertainty;
  if (spec.requireUncertainty) {
    if (!spec.expectedUncertainty) throw new Error('requireUncertainty needs expectedUncertainty');
    const passed =
      uncertainty !== undefined &&
      eq(uncertainty, spec.expectedUncertainty) &&
      answer.value.exp === answer.uncertainty?.exp;
    criteria.uncertainty = criterion(passed, 'uncertainty');
  }
  if (options.procedure) criteria.procedure = options.procedure;

  const ctx: RuleContext = {
    spec,
    value,
    uncertainty,
    precision,
    valueCorrect,
    tieMatched,
    example,
  };
  const diagnoses = (options.rules ?? SHARED_RULES)
    .filter((rule) => rule.when(answer, ctx))
    .map((rule) => ({
      id: rule.id,
      messageKey: rule.messageKey,
      params: rule.params?.(answer, ctx) ?? {},
      severity: rule.severity,
      lesson: rule.lesson,
    }))
    .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);

  const { safetyViolation } = options;
  return {
    // The procedure criterion counts toward `correct` but not the score (docs/DECISIONS.md).
    correct: !safetyViolation && Object.values(criteria).every((c) => c.passed),
    criteria,
    diagnoses,
    explanationSteps: options.explanationSteps ?? [],
    score: safetyViolation ? 0 : scoreCriteria(criteria, options.weights),
    safetyViolation,
  };
}
