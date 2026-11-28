import {
  add,
  type Dec,
  dec,
  div,
  divPrecise,
  eq,
  fromInt,
  mul,
  sub,
  toNumber,
} from '../decimal/dec';
import { leastCount, reading, readingBreakdown, type VernierParams } from './vernier';

/** Micrometer screw (SPEC §7.2): standard pitch 0,5 mm, 50 thimble divisions, LC 0,01 mm. */
export interface MicrometerParams {
  pitch: Dec;
  divisions: number;
}

export const STANDARD_MICROMETER: MicrometerParams = { pitch: dec('0.5'), divisions: 50 };

/** Sleeve vernier of the 0,001 mm variant: 10 lines spanning 9 thimble divisions. */
export const SLEEVE_VERNIER: VernierParams = { d: dec('0.01'), n: 10, k: 1 };

const asVernier = (p: MicrometerParams): VernierParams => ({ d: p.pitch, n: p.divisions, k: 1 });
const HALF = dec('0.5');

export interface MicrometerReading {
  /** Sleeve value S (whole and half millimetres). */
  sleeve: Dec;
  /** The half-mm line below the datum is uncovered (S mod 1 = 0,5). */
  halfVisible: boolean;
  /** Thimble line aligned with the datum line. */
  thimble: number;
  total: Dec;
}

const isHalf = (sleeve: Dec): boolean => eq(sub(sleeve, div(sleeve, fromInt(1), 0, 'floor')), HALF);

/**
 * Reading for thimble edge position x = gap + zero error. The pitch is the "main division" of a
 * vernier-like split, so carries (thimble 50 → next half-mm) are shared with the vernier engine.
 */
export function micrometerReading(p: MicrometerParams, x: Dec): MicrometerReading {
  const { main, index, total } = readingBreakdown(asVernier(p), x);
  return { sleeve: main, halfVisible: isHalf(main), thimble: index, total };
}

/** Thimble rotation θ = (x / p) · 360°, for rendering. */
export const thimbleAngleDeg = (p: MicrometerParams, x: Dec): number =>
  toNumber(divPrecise(mul(x, fromInt(360)), p.pitch));

/**
 * Offset of thimble line m from the datum line in divisions, in [−N/2, N/2). Positive means above
 * the datum on the visible face: numbers above the datum are larger (SPEC §7.2), so a closed
 * micrometer with its zero below the datum has a positive zero error.
 */
export function thimbleLineOffset(p: MicrometerParams, x: Dec, m: number): Dec {
  const sleeve = micrometerReading(p, x).sleeve;
  const turned = divPrecise(sub(x, sleeve), leastCount(asVernier(p)));
  let offset = sub(fromInt(m), turned);
  const half = p.divisions / 2;
  while (toNumber(offset) >= half) offset = sub(offset, fromInt(p.divisions));
  while (toNumber(offset) < -half) offset = add(offset, fromInt(p.divisions));
  return offset;
}

export interface VernierMicrometerReading extends MicrometerReading {
  /** Sleeve vernier line aligned with a thimble line (third decimal). */
  vernier: number;
}

const floorTo = (value: Dec, step: Dec): Dec => mul(div(value, step, 0, 'floor'), step);

/** 0,001 mm variant: the sleeve vernier subdivides one thimble division (SPEC §7.2). */
export function vernierMicrometerReading(p: MicrometerParams, x: Dec): VernierMicrometerReading {
  const coarse = floorTo(x, p.pitch);
  const total = add(coarse, reading(SLEEVE_VERNIER, sub(x, coarse)));
  // Split the total with floors so a vernier carry propagates to thimble and sleeve.
  const sleeve = floorTo(total, p.pitch);
  const lc = leastCount(asVernier(p));
  const thimble = Number(div(sub(total, sleeve), lc, 0, 'floor').int);
  const rest = sub(sub(total, sleeve), mul(fromInt(thimble), lc));
  const vernier = Number(div(rest, leastCount(SLEEVE_VERNIER), 0, 'half-up').int);
  return { sleeve, halfVisible: isHalf(sleeve), thimble, vernier, total };
}
