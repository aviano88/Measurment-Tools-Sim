import {
  type Dec,
  digitCount,
  leadingExponent,
  type RoundingMode,
  roundToExp,
} from '../decimal/dec';

/** SPEC §7.7 rule 5: trailing zeros of an integer written without a decimal point. */
export type TrailingZerosRule = 'not-significant' | 'ambiguous-warning' | 'significant';

export interface SigFigCount {
  count: number;
  /** Integer with trailing zeros and no decimal point (e.g. 3500): suggest scientific notation. */
  ambiguous: boolean;
}

/**
 * Counts significant figures of a number as written (SPEC §7.7).
 * `mantissa` uses '.' as decimal point and has no sign, separators or exponent.
 * `ambiguous-warning` counts like `not-significant`; the caller shows the warning.
 * A zero value counts its decimal places (minimum 1): 0,00 → 2.
 */
export function countSigFigs(
  mantissa: string,
  scientific: boolean,
  rule: TrailingZerosRule,
): SigFigCount {
  const hasPoint = mantissa.includes('.');
  const digits = mantissa.replace('.', '');
  const significant = digits.replace(/^0+/, '');
  if (significant === '') {
    const decimals = hasPoint ? mantissa.length - mantissa.indexOf('.') - 1 : 0;
    return { count: Math.max(1, decimals), ambiguous: false };
  }
  if (hasPoint || scientific) return { count: significant.length, ambiguous: false };
  const withoutTrailing = significant.replace(/0+$/, '');
  if (withoutTrailing.length === significant.length) {
    return { count: significant.length, ambiguous: false };
  }
  return {
    count: rule === 'significant' ? significant.length : withoutTrailing.length,
    ambiguous: true,
  };
}

/** Significant figures of a computed value: every digit of its integer part (zero → 1). */
export const sigFigsOf = (a: Dec): number => digitCount(a);

/** Rounds to n significant figures; a carry (9,96 → 10,0) keeps exactly n digits. */
export function roundToSigFigs(a: Dec, n: number, mode: RoundingMode): Dec {
  if (a.int === 0n) return a;
  const rounded = roundToExp(a, leadingExponent(a) - n + 1, mode);
  return digitCount(rounded) > n ? { int: rounded.int / 10n, exp: rounded.exp + 1 } : rounded;
}

/** Decimal places kept by n significant figures of `a` (may be negative: tens, hundreds). */
export const decimalsForSigFigs = (a: Dec, n: number): number => n - 1 - leadingExponent(a);

/** Significant figures left when `a` is kept to `decimals` places (at least 1). */
export const sigFigsForDecimals = (a: Dec, decimals: number): number =>
  a.int === 0n ? 1 : Math.max(1, decimals + 1 + leadingExponent(a));

/**
 * Which characters of `mantissa` are significant digits, for highlighting (L4 widget).
 * Significant digits are contiguous from the first non-zero digit; `count` follows the rules.
 */
export function significantMask(
  mantissa: string,
  scientific: boolean,
  rule: TrailingZerosRule,
): boolean[] {
  const { count } = countSigFigs(mantissa, scientific, rule);
  const mask = [...mantissa].map(() => false);
  const first = [...mantissa].findIndex((ch) => ch >= '1' && ch <= '9');
  if (first < 0) return mask;
  let left = count;
  for (let i = first; i < mantissa.length && left > 0; i++) {
    if (mantissa[i] === '.') continue;
    mask[i] = true;
    left--;
  }
  return mask;
}
