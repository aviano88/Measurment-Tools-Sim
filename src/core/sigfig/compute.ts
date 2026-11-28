import {
  add,
  type Dec,
  divPrecise,
  mul,
  type RoundingMode,
  roundToExp,
  sqrtPrecise,
  sub,
} from '../decimal/dec';
import { decimalsForSigFigs, roundToSigFigs, sigFigsForDecimals, sigFigsOf } from './sigfig';

/** Expression tree for significant-figure arithmetic (SPEC §7.7 operations). */
export type Expr =
  /** A measured value; `sigFigs` defaults to every digit of `value` (pass it for "3500" → 2). */
  | { kind: 'measured'; value: Dec; sigFigs?: number }
  /** Counted quantities and defined constants (2, ½, π): never limit the result. */
  | { kind: 'exact'; value: Dec }
  | { kind: 'add' | 'sub' | 'mul' | 'div'; left: Expr; right: Expr }
  | { kind: 'pow'; base: Expr; exponent: number }
  | { kind: 'sqrt'; base: Expr };

/** The precision rule that limits a value. */
export type Limit =
  { type: 'exact' } | { type: 'decimals'; decimals: number } | { type: 'sigfigs'; sigFigs: number };

export interface ComputeStep {
  kind: 'add' | 'sub' | 'mul' | 'div' | 'pow' | 'sqrt';
  /** Unrounded result of this step. */
  value: Dec;
  limit: Limit;
}

export interface ComputeResult {
  unrounded: Dec;
  rounded: Dec;
  limit: Limit;
  /** Operations in evaluation order, for step-by-step explanations. */
  steps: ComputeStep[];
}

/** π to 40 digits; use as `{ kind: 'exact', value: PI }`. */
export const PI: Dec = { int: 31415926535897932384626433832795028841971n, exp: -40 };

interface Evaluated {
  value: Dec;
  limit: Limit;
}

function asDecimals({ value, limit }: Evaluated): number {
  if (limit.type === 'exact') return Infinity;
  return limit.type === 'decimals' ? limit.decimals : decimalsForSigFigs(value, limit.sigFigs);
}

function asSigFigs({ value, limit }: Evaluated): number {
  if (limit.type === 'exact') return Infinity;
  return limit.type === 'sigfigs' ? limit.sigFigs : sigFigsForDecimals(value, limit.decimals);
}

function evaluate(expr: Expr, steps: ComputeStep[]): Evaluated {
  switch (expr.kind) {
    case 'measured':
      return {
        value: expr.value,
        limit: { type: 'sigfigs', sigFigs: expr.sigFigs ?? sigFigsOf(expr.value) },
      };
    case 'exact':
      return { value: expr.value, limit: { type: 'exact' } };
    case 'add':
    case 'sub': {
      const left = evaluate(expr.left, steps);
      const right = evaluate(expr.right, steps);
      const decimals = Math.min(asDecimals(left), asDecimals(right));
      const value =
        expr.kind === 'add' ? add(left.value, right.value) : sub(left.value, right.value);
      return record(
        steps,
        expr.kind,
        value,
        decimals === Infinity ? null : { type: 'decimals', decimals },
      );
    }
    case 'mul':
    case 'div': {
      const left = evaluate(expr.left, steps);
      const right = evaluate(expr.right, steps);
      const sigFigs = Math.min(asSigFigs(left), asSigFigs(right));
      const value =
        expr.kind === 'mul' ? mul(left.value, right.value) : divPrecise(left.value, right.value);
      return record(
        steps,
        expr.kind,
        value,
        sigFigs === Infinity ? null : { type: 'sigfigs', sigFigs },
      );
    }
    case 'pow': {
      const base = evaluate(expr.base, steps);
      let value = base.value;
      for (let i = 1; i < expr.exponent; i++) value = mul(value, base.value);
      return record(steps, 'pow', value, sigFigsLimit(base));
    }
    case 'sqrt': {
      const base = evaluate(expr.base, steps);
      return record(steps, 'sqrt', sqrtPrecise(base.value), sigFigsLimit(base));
    }
  }
}

function sigFigsLimit(base: Evaluated): Limit | null {
  const sigFigs = asSigFigs(base);
  return sigFigs === Infinity ? null : { type: 'sigfigs', sigFigs };
}

function record(steps: ComputeStep[], kind: ComputeStep['kind'], value: Dec, limit: Limit | null) {
  const evaluated: Evaluated = { value, limit: limit ?? { type: 'exact' } };
  steps.push({ kind, ...evaluated });
  return evaluated;
}

export function applyLimit(value: Dec, limit: Limit, mode: RoundingMode): Dec {
  if (limit.type === 'exact') return value;
  return limit.type === 'decimals'
    ? roundToExp(value, -limit.decimals, mode)
    : roundToSigFigs(value, limit.sigFigs, mode);
}

/**
 * Evaluates with unrounded intermediates and rounds only the final result (SPEC §7.7).
 * Addition/subtraction keep the fewest decimals, multiplication/division/powers/roots the fewest
 * significant figures; exact operands never limit the result.
 */
export function computeWithSigFigs(expr: Expr, mode: RoundingMode): ComputeResult {
  const steps: ComputeStep[] = [];
  const { value, limit } = evaluate(expr, steps);
  return { unrounded: value, rounded: applyLimit(value, limit, mode), limit, steps };
}
