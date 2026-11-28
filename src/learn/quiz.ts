import type { AppConfig } from '../app/config';
import type { QuestionRecord } from '../app/records';
import { checkMeasurement } from '../core/check/checker';
import { SHARED_RULES } from '../core/check/shared-rules';
import { formatDec } from '../core/decimal/dec';
import { t, tk } from '../i18n/id';
import { createAnswerInput } from '../modes/answer-input';
import { renderFeedback } from '../modes/feedback';
import { fill, h } from '../ui/dom';
import type { ChoiceQuestion, QuizQuestion, ValueQuestion } from './types';

export interface QuizResult {
  score: number;
  records: QuestionRecord[];
}

export interface QuizOptions {
  questions: QuizQuestion[];
  app: AppConfig;
  /** Mini quizzes show feedback after each question; the final quiz only at the end. */
  feedback: 'each' | 'end';
  onFinish(result: QuizResult): void;
}

const prompt = (q: QuizQuestion) => tk(q.promptKey, q.promptParams);

export function expectedAnswer(q: QuizQuestion): string {
  if (q.kind === 'choice') return tk(q.options[q.correct] ?? '');
  const written = q.explanation.find((step) => step.textKey === 'ap.explain.write')?.params.answer;
  const expected = Array.isArray(q.spec.expected) ? q.spec.expected[0]! : q.spec.expected;
  return written ?? `${formatDec(expected)} ${q.spec.unit}`.trim();
}

/** Radio options for a choice question; calls back with the chosen index. */
export function renderChoice(
  q: ChoiceQuestion,
  onAnswer: (index: number) => void,
  label: string,
): HTMLElement {
  const name = `choice-${q.seed}`;
  const form = h('form', { class: 'choice-form' }, [
    h('fieldset', {}, [
      h('legend', { class: 'visually-hidden' }, [prompt(q)]),
      ...q.options.map((key, i) =>
        h('label', { class: 'choice' }, [
          h('input', { type: 'radio', name, value: String(i) }),
          tk(key),
        ]),
      ),
    ]),
    h('button', { type: 'submit', class: 'button-primary' }, [label]),
  ]);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const picked = form.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`);
    if (picked) onAnswer(Number(picked.value));
  });
  return form;
}

/** Feedback for a choice question: verdict and why. */
export function choiceFeedback(q: ChoiceQuestion, index: number): HTMLElement {
  const correct = index === q.correct;
  return h('div', { class: 'feedback', role: 'status' }, [
    h('p', { class: `feedback-verdict ${correct ? 'ok' : 'bad'}` }, [
      t(correct ? 'feedback.correct' : 'feedback.incorrect'),
    ]),
    !correct && h('p', {}, [tk('ap.correctAnswer', { answer: expectedAnswer(q) })]),
    h('p', {}, [tk(q.explanationKey)]),
  ]);
}

/** Checks a value answer with the shared rules and the app's scoring settings. */
export function checkValue(
  q: ValueQuestion,
  app: AppConfig,
  answer: Parameters<typeof checkMeasurement>[0],
) {
  return checkMeasurement(answer, q.spec, {
    acceptBothRoundings: app.acceptBothRoundings,
    weights: app.scoring.weights,
    rules: SHARED_RULES,
    explanationSteps: q.explanation,
  });
}

/** Runs a sequence of questions and reports the mean score (SPEC §16 mini and final quizzes). */
export function runQuiz(container: HTMLElement, options: QuizOptions): void {
  const records: QuestionRecord[] = [];
  const { questions, app } = options;
  const each = options.feedback === 'each';

  function ask(index: number): void {
    const q = questions[index];
    if (!q) return finish();
    const slot = h('div', { class: 'feedback-slot' });
    const next = h('button', { type: 'button', class: 'button-primary' }, [
      index + 1 < questions.length ? t('practice.next') : tk('ap.finishQuiz'),
    ]);
    next.addEventListener('click', () => ask(index + 1));
    const store = (record: QuestionRecord, feedback: Node) => {
      records.push(record);
      if (!each) return ask(index + 1);
      fill(slot, [feedback, next]);
      next.focus();
    };
    const base = { seed: q.seed, prompt: prompt(q), expected: expectedAnswer(q), skipped: false };
    const body =
      q.kind === 'value'
        ? createAnswerInput({
            spec: q.spec,
            units: q.units,
            trailingZeros: app.trailingZerosInInteger,
            submitLabel: each ? t('practice.check') : t('exam.save'),
            onSubmit: (answer, raw) => {
              const result = checkValue(q, app, answer);
              store(
                {
                  ...base,
                  answer: raw,
                  score: result.score,
                  correct: result.correct,
                  diagnoses: result.diagnoses.map((d) => tk(d.messageKey, d.params)),
                },
                renderFeedback(result, q.explanation, () => {}),
              );
            },
          }).element
        : renderChoice(
            q,
            (i) =>
              store(
                {
                  ...base,
                  answer: tk(q.options[i] ?? ''),
                  score: i === q.correct ? 100 : 0,
                  correct: i === q.correct,
                  diagnoses: [],
                },
                choiceFeedback(q, i),
              ),
            each ? t('practice.check') : t('exam.save'),
          );
    fill(container, [
      h('h3', {}, [t('exam.progress', { n: index + 1, count: questions.length })]),
      h('p', { class: 'prompt' }, [prompt(q)]),
      body,
      slot,
    ]);
    container.querySelector<HTMLElement>('input')?.focus();
  }

  function finish(): void {
    const score = Math.round(
      records.reduce((sum, r) => sum + r.score, 0) / Math.max(1, questions.length),
    );
    fill(container, [
      h('p', { class: 'exam-score' }, [t('exam.score', { score })]),
      !each &&
        h(
          'ol',
          { class: 'exam-review' },
          records.map((r) =>
            h('li', { class: r.correct ? 'ok' : 'bad' }, [
              h('p', {}, [`${r.correct ? '✓' : '✗'} ${r.prompt}`]),
              h('p', { class: 'hint' }, [
                `${t('exam.yourAnswer')}: ${r.answer} · ${t('exam.correctAnswer')}: ${r.expected}`,
              ]),
            ]),
          ),
        ),
    ]);
    options.onFinish({ score, records });
  }

  ask(0);
}
