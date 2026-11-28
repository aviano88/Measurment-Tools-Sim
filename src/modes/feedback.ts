import type { CheckResult, Criterion, ExplanationStep } from '../core/check/types';
import { t, tk } from '../i18n/id';
import { h } from '../ui/dom';

const CRITERIA = ['value', 'sigFigs', 'unit', 'uncertainty', 'procedure'] as const;
const SEVERITY_MARK = { error: '✗', warning: '⚠', info: 'ℹ' } as const;

const criterionItem = (criterion: Criterion) =>
  h('li', { class: criterion.passed ? 'ok' : 'bad' }, [
    `${criterion.passed ? '✓' : '✗'} ${tk(criterion.messageKey, criterion.params)}`,
  ]);

/** Step-by-step breakdown; steps with 3D targets get a button that shows them. */
export function renderExplanation(
  steps: ExplanationStep[],
  onStep: (step: ExplanationStep) => void,
): Node {
  return h('div', { class: 'feedback-section' }, [
    h('h3', {}, [t('feedback.explanation')]),
    h(
      'ol',
      { class: 'explanation' },
      steps.map((step) => {
        const item = h('li', {}, [tk(step.textKey, step.params)]);
        if (step.highlight?.length || step.loupe) {
          const button = h('button', { type: 'button', class: 'link-button' }, [
            t('feedback.showIn3d'),
          ]);
          button.addEventListener('click', () => onStep(step));
          item.append(' ', button);
        }
        return item;
      }),
    ),
  ]);
}

/**
 * Feedback panel (SPEC §8.2): criteria with ✓/✗ text (never colour alone), diagnoses, a link to
 * the relevant Angka Penting lesson, and the explanation.
 */
export function renderFeedback(
  result: CheckResult,
  explanation: ExplanationStep[],
  onStep: (step: ExplanationStep) => void,
): HTMLElement {
  const criteria = CRITERIA.flatMap((key) => {
    const criterion = result.criteria[key];
    return criterion ? [criterionItem(criterion)] : [];
  });
  const lesson = result.diagnoses.find((d) => d.lesson)?.lesson;
  return h('div', { class: 'feedback', role: 'status', 'aria-live': 'polite' }, [
    h('p', { class: `feedback-verdict ${result.correct ? 'ok' : 'bad'}` }, [
      t(result.correct ? 'feedback.correct' : 'feedback.incorrect'),
    ]),
    result.safetyViolation &&
      h('p', { class: 'banner banner-warning' }, [
        t('feedback.safety', {
          message: tk(result.safetyViolation.messageKey, result.safetyViolation.params),
        }),
      ]),
    h('ul', { class: 'criteria' }, criteria),
    result.diagnoses.length > 0 &&
      h('div', { class: 'feedback-section' }, [
        h('h3', {}, [t('feedback.diagnoses')]),
        h(
          'ul',
          { class: 'diagnoses' },
          result.diagnoses.map((d) =>
            h('li', {}, [`${SEVERITY_MARK[d.severity]} ${tk(d.messageKey, d.params)}`]),
          ),
        ),
      ]),
    !result.correct &&
      h('p', {}, [h('a', { href: `#/angka-penting/${lesson ?? 'l1'}` }, [t('feedback.why')])]),
    renderExplanation(explanation, onStep),
  ]);
}
