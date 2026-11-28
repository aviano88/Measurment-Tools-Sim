import type { AnswerSpec, ExplanationStep } from '../check/types';
import type { ToolId } from '../tool-ids';

/** What is being measured: the object, circuit or setup. Each tool defines its own shape. */
export interface Scenario {
  kind: string;
  [key: string]: unknown;
}

/** SPEC §5.1. Generators per tool are added in the tool phases. */
export interface Question {
  id: string;
  toolId: ToolId;
  variantId: string;
  scenario: Scenario;
  promptKey: string;
  promptParams: Record<string, string>;
  answerSpec: AnswerSpec;
  seed: number;
  /** Progressive hints for practice (addition, docs/DECISIONS.md). */
  hints?: { key: string; params: Record<string, string> }[];
  /** Breakdown of the correct answer, shown after submitting (addition). */
  explanation?: ExplanationStep[];
}
