import {
  add,
  cmp,
  type Dec,
  dec,
  decimalsOf,
  digitCount,
  fromInt,
  mul,
  sign,
} from '../decimal/dec';
import { countSigFigs, type TrailingZerosRule } from '../sigfig/sigfig';
import { type DotMeaning, type ParsedNumber, parseNumberPrefix } from './number';
import { convert, getUnit, lookupUnit, type Quantity, type Unit } from './units';

export interface ParsedMeasurement {
  /** In `unit` when given; angles typed as degrees + minutes are converted to arc-minutes. */
  value: Dec;
  /** The numeric part as typed. */
  digits: string;
  sigFigs: number;
  decimals: number;
  unit?: Unit;
  /** In the same unit as `value`. */
  uncertainty?: Dec;
  warnings: ParseWarning[];
}

export type ParseWarning = 'trailing-zeros-ambiguous';
export type ParseError =
  | 'empty'
  | 'invalid-number'
  | 'unknown-unit'
  | 'unit-mismatch'
  /** "1.500": ask "Maksud Anda 1,500 atau 1500?" and parse again with `dot` set. */
  | 'ambiguous-dot';

export type ParseResult =
  { ok: true; value: ParsedMeasurement } | { ok: false; error: ParseError; unitText?: string };

export interface ParseOptions {
  trailingZeros: TrailingZerosRule;
  /** Expected quantity: resolves bare prefixes ("1,2 M") and "37 25" in angle fields. */
  quantity?: Quantity;
  dot?: DotMeaning;
}

const fail = (error: ParseError, unitText?: string): ParseResult => ({
  ok: false,
  error,
  unitText,
});

const normalize = (text: string): string => text.replace(/[−–]/g, '-').replace(/\s+/g, ' ').trim();

/** Parses a measurement answer as typed by a trainee (SPEC §7.6). */
export function parseMeasurement(input: string, options: ParseOptions): ParseResult {
  const text = normalize(input);
  if (!text) return fail('empty');
  const angle = parseDegreesMinutes(text, options.quantity);
  if (angle) return angle;

  const grouped = /^\((.*)\)\s*(.*)$/.exec(text);
  const body = grouped?.[1] ?? text;
  const parts = body.split(/\s*(?:±|\+\/-|\+-)\s*/);
  if (parts.length > 2) return fail('invalid-number');

  const main = numberAndUnit(parts[0] ?? '', options);
  if ('error' in main) return main;
  const delta = parts[1] === undefined ? undefined : numberAndUnit(parts[1], options);
  if (delta && 'error' in delta) return delta;

  const unitTexts = [main.unitText, delta?.unitText ?? '', grouped?.[2] ?? ''].filter(Boolean);
  const units: Unit[] = [];
  for (const unitText of unitTexts) {
    const found = lookupUnit(unitText, options.quantity);
    if (!found) return fail('unknown-unit', unitText);
    units.push(found);
  }
  const unit = units[0];
  if (units.some((u) => u.symbol !== unit?.symbol)) return fail('unit-mismatch');

  const { number } = main;
  const count = countSigFigs(number.mantissa, number.scientific, options.trailingZeros);
  if (delta && sign(delta.number.value) < 0) return fail('invalid-number');
  return {
    ok: true,
    value: {
      value: number.value,
      digits: main.digits,
      sigFigs: count.count,
      decimals: decimalsOf(number.value),
      unit,
      uncertainty: delta?.number.value,
      warnings: count.ambiguous ? ['trailing-zeros-ambiguous'] : [],
    },
  };
}

interface Piece {
  number: ParsedNumber;
  digits: string;
  unitText: string;
}

function numberAndUnit(
  part: string,
  options: ParseOptions,
): Piece | { ok: false; error: ParseError } {
  const parsed = parseNumberPrefix(part, options.dot);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  return {
    number: parsed.number,
    digits: part.slice(0, parsed.length).trim(),
    unitText: part.slice(parsed.length).trim(),
  };
}

const DMS = /^(\d+)\s*°\s*(\d+(?:[.,]\d+)?)\s*['′’]?$/;
const PAIR = /^(\d+) (\d+(?:[.,]\d+)?)$/;

/** "37°25'", "37° 25′", or "37 25" in an angle field → arc-minutes. */
function parseDegreesMinutes(text: string, quantity?: Quantity): ParseResult | null {
  const match = DMS.exec(text) ?? (quantity === 'angle' ? PAIR.exec(text) : null);
  if (!match) return null;
  const degrees = dec(match[1] ?? '');
  const minutes = dec((match[2] ?? '').replace(',', '.'));
  if (cmp(minutes, fromInt(60)) >= 0) return fail('invalid-number');
  const total = add(mul(degrees, fromInt(60)), minutes);
  const arcMinute = getUnit('′') as Unit;
  return {
    ok: true,
    value: {
      value: total,
      digits: text,
      sigFigs: digitCount(total),
      decimals: decimalsOf(minutes),
      unit: arcMinute,
      warnings: [],
    },
  };
}

/** Value and uncertainty of a parsed answer in another unit of the same quantity. */
export function inUnit(answer: ParsedMeasurement, target: Unit): { value: Dec; uncertainty?: Dec } {
  if (!answer.unit || answer.unit.symbol === target.symbol) return answer;
  return {
    value: convert(answer.value, answer.unit, target),
    uncertainty: answer.uncertainty && convert(answer.uncertainty, answer.unit, target),
  };
}
