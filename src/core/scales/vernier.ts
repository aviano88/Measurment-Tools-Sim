import { add, type Dec, div, eq, fromInt, mul, sub } from '../decimal/dec';

/** Generic linear or angular vernier (SPEC §7.1). Angles use arc-minutes (d = 60′ for 1°). */
export interface VernierParams {
  /** Main scale division. */
  d: Dec;
  /** Number of vernier divisions. */
  n: number;
  /** Modulus (1 or 2). */
  k: number;
}

export interface ScaleLine {
  /** Index on its scale: main line i sits at i·d; vernier line j at x + j·v. */
  index: number;
  position: Dec;
  length: 'short' | 'mid' | 'long';
  label?: string;
}

export interface MainScaleLayout {
  /** First and last main line index. */
  from: number;
  to: number;
  /** Every n-th line is mid / long (0 = never). */
  midEvery: number;
  longEvery: number;
  label?: (index: number) => string | undefined;
}

/** LC = d / n, exact. Throws when it is not a terminating decimal. */
export function leastCount({ d, n }: VernierParams): Dec {
  const divisor = fromInt(n);
  for (let exp = d.exp; exp >= d.exp - 12; exp--) {
    const lc = div(d, divisor, exp, 'trunc');
    if (eq(mul(lc, divisor), d)) return lc;
  }
  throw new RangeError('Least count is not a terminating decimal');
}

/** Vernier division spacing v = k·d − LC, so the vernier spans (n·k − 1)·d. */
export const vernierSpacing = (p: VernierParams): Dec => sub(mul(fromInt(p.k), p.d), leastCount(p));

export interface ReadingBreakdown {
  /** Main scale value M = floor(x / d)·d, after a carry. */
  main: Dec;
  /** Main line index M / d. */
  mainIndex: number;
  /** Aligned vernier line i. */
  index: number;
  /** i × LC. */
  fraction: Dec;
  /** R = M + i·LC. */
  total: Dec;
}

/**
 * Reading for vernier zero at position x relative to the main zero. Line i of the vernier then
 * coincides with main line mainIndex + i·k. Works for negative x (negative zero error).
 */
export function readingBreakdown(p: VernierParams, x: Dec): ReadingBreakdown {
  const lc = leastCount(p);
  let mainIndex = Number(div(x, p.d, 0, 'floor').int);
  const fractionOfMain = sub(x, mul(fromInt(mainIndex), p.d));
  let index = Number(div(fractionOfMain, lc, 0, 'half-up').int);
  if (index === p.n) {
    mainIndex += 1;
    index = 0;
  }
  const main = mul(fromInt(mainIndex), p.d);
  const fraction = mul(fromInt(index), lc);
  return { main, mainIndex, index, fraction, total: add(main, fraction) };
}

export const alignedIndex = (p: VernierParams, x: Dec): number => readingBreakdown(p, x).index;
export const reading = (p: VernierParams, x: Dec): Dec => readingBreakdown(p, x).total;

function lineLength(index: number, layout: MainScaleLayout): ScaleLine['length'] {
  if (layout.longEvery && index % layout.longEvery === 0) return 'long';
  if (layout.midEvery && index % layout.midEvery === 0) return 'mid';
  return 'short';
}

export function mainScaleLines(p: VernierParams, layout: MainScaleLayout): ScaleLine[] {
  const lines: ScaleLine[] = [];
  for (let index = layout.from; index <= layout.to; index++) {
    lines.push({
      index,
      position: mul(fromInt(index), p.d),
      length: lineLength(index, layout),
      label: layout.label?.(index),
    });
  }
  return lines;
}

/** Vernier lines 0…n for vernier zero at x. */
export function vernierLines(
  p: VernierParams,
  x: Dec,
  layout: Pick<MainScaleLayout, 'midEvery' | 'longEvery' | 'label'>,
): ScaleLine[] {
  const v = vernierSpacing(p);
  return Array.from({ length: p.n + 1 }, (_, index) => ({
    index,
    position: add(x, mul(fromInt(index), v)),
    length: lineLength(index, { ...layout, from: 0, to: p.n }),
    label: layout.label?.(index),
  }));
}
