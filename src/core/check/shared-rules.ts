import { eq, formatDec } from '../decimal/dec';
import type { AnswerSpec, DiagnosisRule } from './types';

export const unitAccepted = (symbol: string | undefined, spec: AnswerSpec): boolean =>
  symbol !== undefined && (symbol === spec.unit || spec.acceptedUnits.includes(symbol));

const withUnit = (text: string, unit: string) => `${text} ${unit}`.trim();

/**
 * Rules shared by all tools. A tool passes `[...ownRules, ...SHARED_RULES]` and may leave out a
 * shared rule it replaces with a more specific one (e.g. js-sigfig-too-few).
 */
export const SHARED_RULES: DiagnosisRule[] = [
  {
    id: 'unit-missing',
    severity: 'error',
    messageKey: 'diagnosis.unitMissing',
    when: (answer, { spec }) => spec.requireUnit && !answer.unit,
    params: (_, { spec }) => ({ unit: spec.unit }),
  },
  {
    id: 'unit-wrong',
    severity: 'error',
    messageKey: 'diagnosis.unitWrong',
    when: (answer, { spec }) =>
      answer.unit !== undefined && !unitAccepted(answer.unit.symbol, spec),
    params: (answer, { spec }) => ({ unit: spec.unit, given: answer.unit?.symbol ?? '' }),
  },
  {
    id: 'sigfig-too-few',
    severity: 'error',
    lesson: 'l4',
    messageKey: 'diagnosis.sigfigTooFew',
    when: (_, { spec, precision }) => spec.requireSigFigs && precision < 0,
    params: (_, { example }) => ({ example }),
  },
  {
    id: 'sigfig-too-many',
    severity: 'error',
    lesson: 'l4',
    messageKey: 'diagnosis.sigfigTooMany',
    when: (_, { spec, precision }) => spec.requireSigFigs && precision > 0,
    params: (_, { spec, example }) => ({
      resolution: withUnit(formatDec(spec.resolution), spec.unit),
      example,
    }),
  },
  {
    id: 'uncertainty-missing',
    severity: 'error',
    lesson: 'l2',
    messageKey: 'diagnosis.uncertaintyMissing',
    when: (answer, { spec }) => spec.requireUncertainty && answer.uncertainty === undefined,
  },
  {
    id: 'uncertainty-wrong',
    severity: 'error',
    lesson: 'l2',
    messageKey: 'diagnosis.uncertaintyWrong',
    when: (answer, { spec, uncertainty }) =>
      spec.requireUncertainty &&
      answer.uncertainty !== undefined &&
      !(uncertainty && spec.expectedUncertainty && eq(uncertainty, spec.expectedUncertainty)),
    params: (_, { spec }) => ({
      expected: spec.expectedUncertainty
        ? withUnit(formatDec(spec.expectedUncertainty), spec.unit)
        : '',
    }),
  },
  {
    id: 'uncertainty-decimals',
    severity: 'error',
    lesson: 'l2',
    messageKey: 'diagnosis.uncertaintyDecimals',
    when: (answer, { spec }) =>
      spec.requireUncertainty &&
      answer.uncertainty !== undefined &&
      answer.value.exp !== answer.uncertainty.exp,
  },
  {
    id: 'rounding-convention',
    severity: 'info',
    lesson: 'l5',
    messageKey: 'diagnosis.roundingConvention',
    when: (_, { tieMatched }) => tieMatched,
  },
];
