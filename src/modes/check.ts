import { checkMeasurement } from '../core/check/checker';
import type { CheckResult, ExplanationStep } from '../core/check/types';
import { formatQuantity } from '../core/input/units';
import type { ParsedMeasurement } from '../core/input/parse';
import type { Question } from '../core/questions/types';
import { tk } from '../i18n/id';
import type { ModeContext } from './types';

/** Checks an answer against the question, with live tool data merged into the context. */
export function checkAnswer(
  ctx: ModeContext,
  question: Question,
  answer: ParsedMeasurement,
  exam: boolean,
): CheckResult {
  const observation = ctx.tool.getObservation();
  const spec = {
    ...question.answerSpec,
    diagnosisContext: {
      ...question.answerSpec.diagnosisContext,
      ...ctx.module.observe?.(question, observation),
    },
  };
  return checkMeasurement(answer, spec, {
    acceptBothRoundings: ctx.app.acceptBothRoundings,
    weights: ctx.app.scoring.weights,
    rules: ctx.module.rules,
    explanationSteps: question.explanation,
    procedure: ctx.module.procedure?.(question, observation, exam),
  });
}

/** The correct answer as written in the explanation, e.g. "23,40 mm". */
export function expectedText(question: Question): string {
  const write = question.explanation?.find((step) => step.textKey.endsWith('.write'));
  if (write?.params.answer) return write.params.answer;
  const { expected, unit } = question.answerSpec;
  return formatQuantity(Array.isArray(expected) ? expected[0]! : expected, unit);
}

export const promptText = (question: Question) => tk(question.promptKey, question.promptParams);

/** Shows an explanation step in 3D: the solved state, its highlights, and the loupe. */
export function showStep(ctx: ModeContext, question: Question, step: ExplanationStep): void {
  ctx.tool.setScenario({ ...question.scenario, solved: true });
  ctx.highlight.show(step.highlight ?? [], false);
  if (step.loupe) {
    ctx.goToPreset('scale');
    ctx.setLoupe(true);
  }
}
