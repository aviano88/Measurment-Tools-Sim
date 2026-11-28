import {
  abs,
  add,
  type Dec,
  dec,
  divPrecise,
  fromInt,
  isZero,
  mul,
  type RoundingMode,
  roundToExp,
  sqrtPrecise,
  sub,
  toNumber,
} from '../decimal/dec';
import { roundToSigFigs } from '../sigfig/sigfig';

export type AnalogRule = 'half-lc' | 'one-lc';

const HALF = dec('0.5');
const HUNDRED = fromInt(100);
const PERCENT = dec('0.01');

/** Single analog reading: Δx = ½ × NST (default) or 1 × NST (SPEC §7.8). */
export const analogUncertainty = (leastCount: Dec, rule: AnalogRule): Dec =>
  rule === 'half-lc' ? mul(leastCount, HALF) : leastCount;

export interface AccuracySpec {
  percentOfReading: Dec;
  digits: number;
}

/** Instrument specification: U = a% × |reading| + b × resolution (SPEC §7.4, §7.8). */
export const specUncertainty = (reading: Dec, spec: AccuracySpec, resolution: Dec): Dec =>
  add(
    mul(mul(spec.percentOfReading, abs(reading)), PERCENT),
    mul(fromInt(spec.digits), resolution),
  );

export interface ReportOptions {
  mode: RoundingMode;
  /** 1, or 2 when the leading digit of Δx is 1 (config `uncertainty.deltaSigFigs`). */
  deltaSigFigs: 1 | 2;
}

/**
 * x = (x₀ ± Δx): Δx rounded to its significant figures, x₀ rounded (or zero-padded) to the same
 * decimal place (SPEC §7.8).
 */
export function reportValue(x: Dec, delta: Dec, options: ReportOptions): { x: Dec; delta: Dec } {
  const firstDigit = abs(delta).int.toString()[0];
  const sigFigs = options.deltaSigFigs === 2 && firstDigit === '1' ? 2 : 1;
  // roundToSigFigs keeps exactly `sigFigs` digits, so its exponent is the last kept decimal place.
  const roundedDelta = roundToSigFigs(abs(delta), sigFigs, options.mode);
  return { x: roundToExp(x, roundedDelta.exp, options.mode), delta: roundedDelta };
}

/** Relative uncertainty in percent, unrounded. */
export const relativePercent = (delta: Dec, x: Dec): Dec =>
  divPrecise(mul(abs(delta), HUNDRED), abs(x));

/**
 * Textbook link between relative uncertainty and significant figures: ≈10 % → 2, ≈1 % → 3,
 * ≈0,1 % → 4. Uses the nearest power of ten on a log scale.
 */
export function sigFigsFromRelative(percent: Dec): number {
  // ponytail: Math.log10 on a float; fine for explanations, keep it out of question generation.
  return 3 - Math.round(Math.log10(toNumber(percent)));
}

export const mean = (values: Dec[]): Dec =>
  divPrecise(values.reduce(add, fromInt(0)), fromInt(values.length));

/**
 * Repeated measurements: Δx = (1/n)·√[(nΣx² − (Σx)²)/(n − 1)], equivalent to s/√n (SPEC §7.8).
 */
export function repeatedUncertainty(values: Dec[]): Dec {
  const n = fromInt(values.length);
  if (values.length < 2) throw new RangeError('Need at least two measurements');
  const sum = values.reduce(add, fromInt(0));
  const sumSquares = values.reduce((total, x) => add(total, mul(x, x)), fromInt(0));
  const spread = sub(mul(n, sumSquares), mul(sum, sum));
  if (isZero(spread)) return fromInt(0);
  return divPrecise(sqrtPrecise(divPrecise(spread, fromInt(values.length - 1))), n);
}
