import type { Question } from '../core/questions/types';
import { t, tk } from '../i18n/id';
import { fill, h } from '../ui/dom';
import { createAnswerInput } from './answer-input';
import { checkAnswer, promptText, showStep } from './check';
import { renderExplanation, renderFeedback } from './feedback';
import { type ModeContext, type ModeController, randomSeed } from './types';

export interface GuidedOptions {
  count: number;
  onDone(): void;
}

/**
 * Latihan (SPEC §8.2): random seeded questions, progressive hints, feedback with diagnoses and a
 * 3D-linked explanation, session stats. With `guided`, runs the Learn mode's closing questions.
 */
export function startPractice(ctx: ModeContext, guided?: GuidedOptions): ModeController {
  const startedAt = Date.now();
  const stats = { answered: 0, correct: 0, streak: 0 };
  const panel = h('div', { class: 'question-panel' });
  ctx.right.replaceChildren(panel);
  let question: Question;
  let counted = false;
  let done = 0;

  const statsLine = () =>
    t('practice.stats', {
      answered: stats.answered,
      percent: stats.answered ? Math.round((stats.correct / stats.answered) * 100) : 0,
      streak: stats.streak,
    });

  function record(correct: boolean): void {
    stats.answered++;
    stats.correct += correct ? 1 : 0;
    stats.streak = correct ? stats.streak + 1 : 0;
    if (guided) return;
    const progress = ctx.progress.progress(ctx.toolId);
    ctx.progress.updateProgress(ctx.toolId, {
      practiceAnswered: progress.practiceAnswered + 1,
      practiceCorrect: progress.practiceCorrect + (correct ? 1 : 0),
      bestStreak: Math.max(progress.bestStreak, stats.streak),
    });
  }

  function next(): void {
    question = ctx.module.generateQuestion(
      randomSeed(),
      ctx.questionContext(ctx.app.practice.contactAssist),
    );
    counted = false;
    ctx.highlight.clear();
    ctx.setLoupe(false);
    ctx.tool.setScenario(question.scenario);
    ctx.goToPreset('front');
    render();
  }

  function render(): void {
    const feedback = h('div', { class: 'feedback-slot' });
    const hintOut = h('div', { class: 'hint-out', 'aria-live': 'polite' });
    const step = (s: Parameters<typeof showStep>[2]) => showStep(ctx, question, s);
    const input = createAnswerInput({
      spec: question.answerSpec,
      units: ctx.module.units,
      trailingZeros: ctx.app.trailingZerosInInteger,
      submitLabel: t('practice.check'),
      onSubmit: (answer) => {
        const result = checkAnswer(ctx, question, answer, false);
        if (!counted) record(result.correct); // only the first attempt counts
        counted = true;
        feedback.replaceChildren(renderFeedback(result, question.explanation ?? [], step));
        footer.textContent = statsLine();
        if (guided) feedback.append(nextButton());
      },
    });

    const hintButtons = (question.hints ?? []).map((hint, i) => {
      const button = h('button', { type: 'button' }, [tk(`practice.hint${i + 1}`)]);
      button.addEventListener('click', () =>
        hintOut.append(h('p', { class: 'hint' }, [tk(hint.key, hint.params)])),
      );
      return button;
    });
    const reveal = h('button', { type: 'button' }, [t('practice.reveal')]);
    reveal.addEventListener('click', () => {
      counted = true; // revealed: not counted as the trainee's answer
      hintOut.replaceChildren(
        h('p', { class: 'hint' }, [t('practice.revealed')]),
        renderExplanation(question.explanation ?? [], step),
      );
      ctx.tool.setScenario({ ...question.scenario, solved: true });
    });
    const footer = h('p', { class: 'hint' }, [statsLine()]);

    let newButton: HTMLElement | null = null;
    if (!guided) {
      newButton = h('button', { type: 'button' }, [t('practice.newQuestion')]);
      newButton.addEventListener('click', next);
    }
    fill(panel, [
      h('h2', {}, [
        guided
          ? t('learn.guidedProgress', { n: done + 1, count: guided.count })
          : t('practice.heading'),
      ]),
      h('p', { class: 'prompt' }, [promptText(question)]),
      input.element,
      h('div', { class: 'hint-buttons' }, [...hintButtons, reveal, newButton]),
      hintOut,
      feedback,
      guided ? null : footer,
    ]);
  }

  function nextButton(): HTMLElement {
    const button = h('button', { type: 'button', class: 'button-primary' }, [t('practice.next')]);
    button.addEventListener('click', () => {
      done++;
      if (guided && done >= guided.count) guided.onDone();
      else next();
    });
    return button;
  }

  next();
  return {
    dispose(): void {
      ctx.highlight.clear();
      if (guided || stats.answered === 0) return;
      ctx.progress.addHistory({
        id: `${ctx.toolId}-latihan-${startedAt}`,
        toolId: ctx.toolId,
        mode: 'latihan',
        variantId: question.variantId,
        startedAt,
        durationSec: Math.round((Date.now() - startedAt) / 1000),
        answered: stats.answered,
        correct: stats.correct,
        score: -1,
        passed: false,
        safetyViolations: 0,
        questions: [],
      });
    },
  };
}
