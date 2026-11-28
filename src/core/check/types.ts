import type { Dec } from '../decimal/dec';
import type { ParsedMeasurement } from '../input/parse';

/** Contracts from SPEC §5.1. Every `…Key` is an i18n key; core never holds UI text. */

export interface AnswerSpec {
  quantity:
    | 'length'
    | 'angle'
    | 'voltage'
    | 'current'
    | 'resistance'
    | 'pressure'
    | 'ratio'
    | 'choice'
    | 'procedure';
  /** Several values = all accepted (e.g. a flickering LCD's recent history). */
  expected: Dec | Dec[];
  /** Canonical unit symbol ('' for unitless). */
  unit: string;
  /** Equivalent units allowed; empty when the config disallows them. */
  acceptedUnits: string[];
  /** NST / least count of the reading. */
  resolution: Dec;
  requireSigFigs: boolean;
  requireUnit: boolean;
  requireUncertainty: boolean;
  tolerance: { mode: 'exact' | 'absolute' | 'relative'; value: Dec };
  diagnosisContext: Record<string, unknown>;
  /** Expected Δx when `requireUncertainty` (addition, docs/DECISIONS.md). */
  expectedUncertainty?: Dec;
  /** Expected value under the other tie-rounding convention, if it differs (docs/DECISIONS.md). */
  tieAlternative?: Dec;
}

export interface Criterion {
  passed: boolean;
  messageKey: string;
  params?: Record<string, string>;
  /** 0..100 for partially scored criteria (procedure rubrics). */
  score?: number;
}

export type Severity = 'error' | 'warning' | 'info';

export interface Diagnosis {
  id: string;
  messageKey: string;
  params: Record<string, string>;
  severity: Severity;
  /** Angka Penting lesson for "Kenapa jawaban saya salah?" (e.g. 'l4'). */
  lesson?: string;
}

export interface ExplanationStep {
  textKey: string;
  params: Record<string, string>;
  /** Highlight targets from ToolInstance.getHighlightTargets(). */
  highlight?: string[];
  loupe?: string;
}

export interface SafetyViolation {
  id: string;
  messageKey: string;
  params?: Record<string, string>;
}

export interface CheckResult {
  correct: boolean;
  criteria: {
    value: Criterion;
    sigFigs?: Criterion;
    unit?: Criterion;
    uncertainty?: Criterion;
    procedure?: Criterion;
  };
  /** Most likely first. */
  diagnoses: Diagnosis[];
  explanationSteps: ExplanationStep[];
  score: number;
  safetyViolation?: SafetyViolation;
}

/** What a diagnosis rule can see besides the parsed answer. */
export interface RuleContext {
  spec: AnswerSpec;
  /** Answer value in the spec unit; undefined when the unit is of another quantity. */
  value?: Dec;
  /** Answer Δx in the spec unit, when given and convertible. */
  uncertainty?: Dec;
  /** Answer precision minus expected precision (decimals, or sig figs for non-decimal units). */
  precision: number;
  valueCorrect: boolean;
  /** Accepted only because of the other tie-rounding convention. */
  tieMatched: boolean;
  /** The expected answer written correctly, e.g. "23,40 mm", for messages. */
  example: string;
}

/** Declarative diagnosis rule (SPEC §7.9). Each rule needs a test with a crafted wrong answer. */
export interface DiagnosisRule {
  id: string;
  severity: Severity;
  messageKey: string;
  lesson?: string;
  when(answer: ParsedMeasurement, ctx: RuleContext): boolean;
  params?(answer: ParsedMeasurement, ctx: RuleContext): Record<string, string>;
}

export interface ScoringWeights {
  value: number;
  sigFigs: number;
  unit: number;
  uncertainty: number;
}
