import type { AnswerSpec, ExplanationStep } from '../core/check/types';
import type { RoundingMode } from '../core/decimal/dec';
import type { TrailingZerosRule } from '../core/sigfig/sigfig';
import type { AnalogRule } from '../core/uncertainty/uncertainty';

export const LESSON_IDS = ['l1', 'l2', 'l3', 'l4', 'l5', 'l6', 'l7', 'l8', 'l9'] as const;
export type LessonId = (typeof LESSON_IDS)[number];

/** Settings from app.json that the lessons follow (SPEC §7.7, §7.8). */
export interface QuizContext {
  roundingMode: RoundingMode;
  acceptBothRoundings: boolean;
  trailingZeros: TrailingZerosRule;
  analogRule: AnalogRule;
  deltaSigFigs: 1 | 2;
}

interface Base {
  lesson: LessonId;
  seed: number;
  promptKey: string;
  promptParams: Record<string, string>;
}

/** A typed answer, checked with core/check. */
export interface ValueQuestion extends Base {
  kind: 'value';
  spec: AnswerSpec;
  units: string[];
  explanation: ExplanationStep[];
}

/** Pick one option (classification, instrument choice). */
export interface ChoiceQuestion extends Base {
  kind: 'choice';
  /** i18n keys of the options. */
  options: string[];
  correct: number;
  explanationKey: string;
}

export type QuizQuestion = ValueQuestion | ChoiceQuestion;
