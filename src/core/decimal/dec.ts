/**
 * Exact decimal number: value = int × 10^exp (SPEC §7.5).
 * Values are never normalized, so the scale carries the written precision: 2.50 is {250n, -2}.
 */
export interface Dec {
  readonly int: bigint;
  readonly exp: number;
}

export type RoundingMode = 'half-even' | 'half-up' | 'floor' | 'ceil' | 'trunc';

/** Guard digits for results that cannot be exact (division, square root). */
export const PRECISE_DIGITS = 30;

const pow10 = (n: number): bigint => 10n ** BigInt(n);
const absInt = (n: bigint): bigint => (n < 0n ? -n : n);

/** Parses a canonical number: optional sign, digits, optional `.digits`, optional `e±n`. */
export function dec(text: string): Dec {
  const match = /^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(text.trim());
  const whole = match?.[2] ?? '';
  const frac = match?.[3] ?? '';
  if (!match || whole + frac === '') throw new Error(`Invalid decimal: "${text}"`);
  const int = BigInt(whole + frac);
  return { int: match[1] === '-' ? -int : int, exp: Number(match[4] ?? 0) - frac.length };
}

export const fromInt = (n: number | bigint): Dec => ({ int: BigInt(n), exp: 0 });

/** Same value expressed with a smaller (or equal) exponent. */
function intAt(a: Dec, exp: number): bigint {
  return a.int * pow10(a.exp - exp);
}

export function add(a: Dec, b: Dec): Dec {
  const exp = Math.min(a.exp, b.exp);
  return { int: intAt(a, exp) + intAt(b, exp), exp };
}

export const neg = (a: Dec): Dec => ({ int: -a.int, exp: a.exp });
export const abs = (a: Dec): Dec => ({ int: absInt(a.int), exp: a.exp });
export const sub = (a: Dec, b: Dec): Dec => add(a, neg(b));
export const mul = (a: Dec, b: Dec): Dec => ({ int: a.int * b.int, exp: a.exp + b.exp });

export function cmp(a: Dec, b: Dec): -1 | 0 | 1 {
  const exp = Math.min(a.exp, b.exp);
  const x = intAt(a, exp);
  const y = intAt(b, exp);
  return x < y ? -1 : x > y ? 1 : 0;
}

export const eq = (a: Dec, b: Dec): boolean => cmp(a, b) === 0;
export const isZero = (a: Dec): boolean => a.int === 0n;
export const sign = (a: Dec): -1 | 0 | 1 => (a.int < 0n ? -1 : a.int > 0n ? 1 : 0);

/** n / d rounded to an integer; d must be positive. Half modes round the magnitude. */
export function divRound(n: bigint, d: bigint, mode: RoundingMode): bigint {
  const q = n / d;
  const r = n % d;
  if (r === 0n) return q;
  const negative = n < 0n;
  const away = negative ? q - 1n : q + 1n;
  switch (mode) {
    case 'trunc':
      return q;
    case 'floor':
      return negative ? away : q;
    case 'ceil':
      return negative ? q : away;
    default: {
      const twice = absInt(r) * 2n;
      const tie = twice === d;
      const up = twice > d || (tie && (mode === 'half-up' || q % 2n !== 0n));
      return up ? away : q;
    }
  }
}

/** Rounds (or zero-pads) to the given exponent: exp -2 means two decimals. */
export function roundToExp(a: Dec, exp: number, mode: RoundingMode): Dec {
  if (exp <= a.exp) return { int: intAt(a, exp), exp };
  return { int: divRound(a.int, pow10(exp - a.exp), mode), exp };
}

export const toFixed = (a: Dec, decimals: number, mode: RoundingMode): Dec =>
  roundToExp(a, -decimals, mode);

/** a / b with the result at exponent `exp`. */
export function div(a: Dec, b: Dec, exp: number, mode: RoundingMode): Dec {
  if (b.int === 0n) throw new RangeError('Division by zero');
  const shift = a.exp - b.exp - exp;
  let n = shift >= 0 ? a.int * pow10(shift) : a.int;
  let d = shift >= 0 ? b.int : b.int * pow10(-shift);
  if (d < 0n) [n, d] = [-n, -d];
  return { int: divRound(n, d, mode), exp };
}

/** Number of digits in |int| (1 for zero). */
export const digitCount = (a: Dec): number => absInt(a.int).toString().length;

/** Power of ten of the leading digit: 23.45 → 1, 0.0042 → -3. Zero → 0. */
export const leadingExponent = (a: Dec): number => digitCount(a) - 1 + a.exp;

export const decimalsOf = (a: Dec): number => Math.max(0, -a.exp);

/** a / b with PRECISE_DIGITS significant digits (half-even); use for unrounded intermediates. */
export function divPrecise(a: Dec, b: Dec): Dec {
  if (isZero(a)) return { int: 0n, exp: 0 };
  return div(a, b, leadingExponent(a) - leadingExponent(b) - PRECISE_DIGITS, 'half-even');
}

/** floor(√n) by Newton's method, starting above the root so it converges downward. */
function isqrt(n: bigint): bigint {
  if (n < 2n) return n;
  let x = 1n << BigInt(Math.ceil(n.toString(2).length / 2));
  for (;;) {
    const y = (x + n / x) >> 1n;
    if (y >= x) return x;
    x = y;
  }
}

/** Square root with PRECISE_DIGITS significant digits (truncated). */
export function sqrtPrecise(a: Dec): Dec {
  if (a.int < 0n) throw new RangeError('Square root of a negative number');
  if (isZero(a)) return { int: 0n, exp: 0 };
  const exp = Math.min(Math.floor(leadingExponent(a) / 2) - PRECISE_DIGITS, Math.floor(a.exp / 2));
  return { int: isqrt(intAt(a, 2 * exp)), exp };
}

/** Plain digits with the given decimal separator; never uses thousands separators. */
export function toPlain(a: Dec, separator: '.' | ','): string {
  const negative = a.int < 0n;
  let digits = absInt(a.int).toString();
  if (a.exp >= 0) {
    digits += '0'.repeat(a.exp);
  } else {
    const fraction = -a.exp;
    digits = digits.padStart(fraction + 1, '0');
    digits = `${digits.slice(0, -fraction)}${separator}${digits.slice(-fraction)}`;
  }
  return negative ? `-${digits}` : digits;
}

/** UI format (SPEC §3.5): `id` uses a decimal comma, `en` a point. */
export const formatDec = (a: Dec, locale: 'id' | 'en' = 'id'): string =>
  toPlain(a, locale === 'id' ? ',' : '.');

/** Scientific parts keeping every digit of `int`: 350e1 → { mantissa: "3,50", exponent: 3 }. */
export function toScientific(
  a: Dec,
  locale: 'id' | 'en' = 'id',
): { mantissa: string; exponent: number } {
  const digits = absInt(a.int).toString();
  const separator = locale === 'id' ? ',' : '.';
  const mantissa = digits.length > 1 ? `${digits[0]}${separator}${digits.slice(1)}` : digits;
  return { mantissa: a.int < 0n ? `-${mantissa}` : mantissa, exponent: leadingExponent(a) };
}

/** For rendering and geometry only; never compare readings with this. */
export const toNumber = (a: Dec): number => Number(toPlain(a, '.'));
