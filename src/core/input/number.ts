import { type Dec, dec } from '../decimal/dec';

export interface ParsedNumber {
  value: Dec;
  /** Digits as written, normalized: no sign, '.' as decimal mark, no thousands separators. */
  mantissa: string;
  /** Power of ten written by the user (0 without scientific notation). */
  exponent: number;
  scientific: boolean;
}

/** How to read a lone dot followed by three digits ("1.500"), once the user has chosen. */
export type DotMeaning = 'decimal' | 'thousands';

export type NumberResult =
  | { ok: true; number: ParsedNumber; length: number }
  | { ok: false; error: 'invalid-number' | 'ambiguous-dot' };

const SUPERSCRIPTS = '⁰¹²³⁴⁵⁶⁷⁸⁹';

// sign, digits/separators, then e3 | × 10^3 | × 10³ (x, ×, * or · as the times sign)
const NUMBER_RE =
  /^([+-]?)([\d.,]+)(?:\s*(?:[eE]([+-]?\d+)|[x×*·]\s*10\s*(?:\^\s*([+-]?\d+)|([⁺⁻]?[⁰¹²³⁴⁵⁶⁷⁸⁹]+))))?/u;

const GROUPED = /^[1-9]\d{0,2}(\.\d{3})+$/;

function superscriptToInt(text: string): number {
  const negative = text.startsWith('⁻');
  const digits = [...text.replace(/^[⁺⁻]/, '')].map((c) => SUPERSCRIPTS.indexOf(c)).join('');
  return negative ? -Number(digits) : Number(digits);
}

/** Applies the separator rules of SPEC §7.6; returns the normalized mantissa or a problem. */
function normalizeMantissa(
  body: string,
  scientific: boolean,
  dot: DotMeaning | undefined,
): string | 'invalid' | 'ambiguous' {
  const commas = body.split(',').length - 1;
  const dots = body.split('.').length - 1;
  if (commas > 1) return 'invalid';
  if (commas === 1) {
    const [whole = '', fraction = ''] = body.split(',');
    if (dots === 0) return `${whole}.${fraction}`;
    // Both marks: '.' groups thousands, ',' is the decimal mark (1.234,5).
    return GROUPED.test(whole) ? `${whole.replaceAll('.', '')}.${fraction}` : 'invalid';
  }
  if (dots === 0) return body;
  if (dots > 1) return GROUPED.test(body) ? body.replaceAll('.', '') : 'invalid';
  const [whole = '', fraction = ''] = body.split('.');
  const looksGrouped = !scientific && fraction.length === 3 && /^[1-9]\d{0,2}$/.test(whole);
  if (!looksGrouped) return body;
  if (dot === undefined) return 'ambiguous';
  return dot === 'thousands' ? whole + fraction : body;
}

/** Parses the number at the start of `text`; `length` is how many characters it used. */
export function parseNumberPrefix(text: string, dot?: DotMeaning): NumberResult {
  const match = NUMBER_RE.exec(text);
  if (!match || !/\d/.test(match[2] ?? '')) return { ok: false, error: 'invalid-number' };
  const [all, sign = '', body = '', eExp, caretExp, superExp] = match;
  const scientific = eExp !== undefined || caretExp !== undefined || superExp !== undefined;
  const exponent =
    superExp !== undefined ? superscriptToInt(superExp) : Number(eExp ?? caretExp ?? 0);
  const mantissa = normalizeMantissa(body, scientific, dot);
  if (mantissa === 'invalid') return { ok: false, error: 'invalid-number' };
  if (mantissa === 'ambiguous') return { ok: false, error: 'ambiguous-dot' };
  return {
    ok: true,
    number: { value: dec(`${sign}${mantissa}e${exponent}`), mantissa, exponent, scientific },
    length: all.length,
  };
}
