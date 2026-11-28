import { type Dec, dec, divPrecise, formatDec, mul } from '../decimal/dec';

export type Quantity = 'length' | 'angle' | 'voltage' | 'current' | 'resistance' | 'pressure';

/** value in the canonical unit of its quantity = value × num / den. */
export interface Unit {
  symbol: string;
  quantity: Quantity;
  num: Dec;
  den: Dec;
}

const unit = (symbol: string, quantity: Quantity, num = '1', den = '1'): Unit => ({
  symbol,
  quantity,
  num: dec(num),
  den: dec(den),
});

// Canonical units: mm, ′ (arc-minute), V, A, Ω, bar. psi and kg/cm² factors: SPEC Appendix B.5.
export const UNITS: readonly Unit[] = [
  unit('mm', 'length'),
  unit('cm', 'length', '10'),
  unit('m', 'length', '1000'),
  unit('µm', 'length', '0.001'),
  unit('°', 'angle', '60'),
  unit('′', 'angle'),
  unit('V', 'voltage'),
  unit('mV', 'voltage', '0.001'),
  unit('kV', 'voltage', '1000'),
  unit('A', 'current'),
  unit('mA', 'current', '0.001'),
  unit('µA', 'current', '0.000001'),
  unit('Ω', 'resistance'),
  unit('kΩ', 'resistance', '1e3'),
  unit('MΩ', 'resistance', '1e6'),
  unit('GΩ', 'resistance', '1e9'),
  unit('TΩ', 'resistance', '1e12'),
  unit('bar', 'pressure'),
  unit('mbar', 'pressure', '0.001'),
  unit('psi', 'pressure', '1', '14.5038'),
  unit('kPa', 'pressure', '0.01'),
  unit('MPa', 'pressure', '10'),
  unit('kg/cm²', 'pressure', '0.980665'),
];

const ALIASES: Record<string, string> = {
  um: 'µm',
  "'": '′',
  '’': '′',
  deg: '°',
  º: '°',
  v: 'V',
  mv: 'mV',
  kv: 'kV',
  ma: 'mA',
  uA: 'µA',
  ohm: 'Ω',
  ohms: 'Ω',
  Ohm: 'Ω',
  kohm: 'kΩ',
  kOhm: 'kΩ',
  Mohm: 'MΩ',
  MOhm: 'MΩ',
  Gohm: 'GΩ',
  GOhm: 'GΩ',
  Tohm: 'TΩ',
  TOhm: 'TΩ',
  Bar: 'bar',
  BAR: 'bar',
  PSI: 'psi',
  Psi: 'psi',
  kpa: 'kPa',
  'kg/cm2': 'kg/cm²',
};

const BASE_SYMBOL: Partial<Record<Quantity, string>> = {
  voltage: 'V',
  current: 'A',
  resistance: 'Ω',
};

const bySymbol = new Map(UNITS.map((u) => [u.symbol, u]));

/** Folds look-alike characters (Ω sign, Greek mu) and drops spaces: "k Ω" → "kΩ". */
export const normalizeUnitText = (text: string): string =>
  text.replace(/\s+/g, '').replace(/Ω/g, 'Ω').replace(/μ/g, 'µ');

/**
 * Finds a unit by symbol or alias. A bare prefix ("1,2 M") resolves against the expected
 * quantity's base unit (SPEC §7.6), but only when the text is not a unit by itself.
 */
export function lookupUnit(text: string, quantity?: Quantity): Unit | undefined {
  const key = normalizeUnitText(text);
  const found = bySymbol.get(key) ?? bySymbol.get(ALIASES[key] ?? '');
  if (found) return found;
  const base = quantity && BASE_SYMBOL[quantity];
  if (base && /^[kMGTmµu]$/.test(key)) return bySymbol.get(`${key.replace('u', 'µ')}${base}`);
  return undefined;
}

export const getUnit = (symbol: string): Unit | undefined => bySymbol.get(symbol);

function stripZeros(a: Dec): Dec {
  let { int, exp } = a;
  while (int !== 0n && int % 10n === 0n) {
    int /= 10n;
    exp++;
  }
  return { int, exp };
}

/** Power of ten k with from = 10^k × to, or null (e.g. psi → bar, ° → ′). */
export function decimalShift(from: Unit, to: Unit): number | null {
  const n = stripZeros(mul(from.num, to.den));
  const d = stripZeros(mul(from.den, to.num));
  return n.int === d.int ? n.exp - d.exp : null;
}

/**
 * Converts between units of the same quantity. Power-of-ten conversions only move the decimal
 * point, so the written precision survives (2,345 cm → 23,45 mm).
 */
export function convert(value: Dec, from: Unit, to: Unit): Dec {
  if (from.quantity !== to.quantity)
    throw new Error(`Cannot convert ${from.symbol} to ${to.symbol}`);
  const shift = decimalShift(from, to);
  if (shift !== null) return { int: value.int, exp: value.exp + shift };
  const n = mul(value, mul(from.num, to.den));
  const d = stripZeros(mul(from.den, to.num));
  return d.int === 1n ? { int: n.int, exp: n.exp - d.exp } : divPrecise(n, d);
}

/** "23,40 mm"; arc-minutes as degrees and minutes ("37°25′"). Indonesian decimal comma. */
export function formatQuantity(value: Dec, symbol: string): string {
  if (symbol === '′' && value.exp >= 0 && value.int >= 0n) {
    const minutes = value.int * 10n ** BigInt(value.exp);
    return `${minutes / 60n}°${minutes % 60n}′`;
  }
  return `${formatDec(value)} ${symbol}`.trim();
}
