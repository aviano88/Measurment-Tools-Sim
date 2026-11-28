import type { ExamSession, QuestionRecord } from '../app/records';
import type { Question } from '../core/questions/types';
import { t, tk } from '../i18n/id';
import { fill, h } from '../ui/dom';
import { createAnswerInput } from './answer-input';
import { checkAnswer, expectedText, promptText } from './check';
import { examScore, formatClock, questionSeed, remainingSeconds } from './exam-logic';
import { type ModeContext, type ModeController, randomSeed } from './types';

/**
 * Ujian (SPEC §8.3): N seeded questions, optional timer, no hints and no answers until the end.
 * The session is saved after every answer, so leaving and returning resumes it; the clock keeps
 * running.
 */
export function startExam(ctx: ModeContext): ModeController {
  const { exam: settings, scoring } = ctx.app;
  const panel = h('div', { class: 'question-panel' });
  ctx.right.replaceChildren(panel);
  ctx.left.replaceChildren(h('p', { class: 'hint' }, [t('exam.leftHint')]));
  let session = ctx.progress.examSession(ctx.toolId);
  let question: Question | null = null;
  let clock = 0;

  const save = () => ctx.progress.setExamSession(ctx.toolId, session);
  const left = () =>
    session ? remainingSeconds(session.startedAt, session.timeLimitMin, Date.now()) : Infinity;

  function intro(): void {
    const start = h('button', { type: 'button', class: 'button-primary' }, [t('exam.start')]);
    start.addEventListener('click', () => {
      session = {
        toolId: ctx.toolId,
        variantId: ctx.questionContext(settings.contactAssist).variantId,
        seed: randomSeed(),
        startedAt: Date.now(),
        timeLimitMin: settings.defaultTimeLimitMin,
        questionCount: settings.defaultQuestions,
        records: [],
      };
      save();
      begin();
    });
    fill(panel, [
      h('h2', {}, [t('exam.heading')]),
      h('p', {}, [
        settings.defaultTimeLimitMin > 0
          ? t('exam.intro', {
              count: settings.defaultQuestions,
              minutes: settings.defaultTimeLimitMin,
            })
          : t('exam.introNoLimit', { count: settings.defaultQuestions }),
      ]),
      start,
    ]);
  }

  function begin(): void {
    window.clearInterval(clock);
    clock = window.setInterval(tick, 1000);
    ask();
  }

  function tick(): void {
    const remaining = left();
    const timer = panel.querySelector('.exam-timer');
    if (timer && remaining !== Infinity)
      timer.textContent = t('exam.time', { clock: formatClock(remaining) });
    if (remaining <= 0) finish(true);
  }

  function ask(): void {
    if (!session) return;
    const index = session.records.length;
    if (index >= session.questionCount || left() <= 0) {
      finish(left() <= 0);
      return;
    }
    const current: ExamSession = session;
    question = ctx.module.generateQuestion(questionSeed(current.seed, index), {
      ...ctx.questionContext(settings.contactAssist),
      variantId: current.variantId,
    });
    ctx.highlight.clear();
    ctx.setLoupe(false);
    ctx.tool.setScenario(question.scenario);
    ctx.goToPreset('front');
    const asked = question;
    const input = createAnswerInput({
      spec: asked.answerSpec,
      units: ctx.module.units,
      trailingZeros: ctx.app.trailingZerosInInteger,
      submitLabel: t('exam.save'),
      onSubmit: (answer, raw) => {
        const result = checkAnswer(ctx, asked, answer, true);
        store({
          seed: asked.seed,
          prompt: promptText(asked),
          answer: raw,
          expected: expectedText(asked),
          score: result.score,
          correct: result.correct,
          skipped: false,
          diagnoses: [
            ...result.diagnoses.map((d) => tk(d.messageKey, d.params)),
            ...(result.criteria.procedure && !result.criteria.procedure.passed
              ? [tk(result.criteria.procedure.messageKey)]
              : []),
          ],
        });
      },
    });
    const skip = h('button', { type: 'button' }, [t('exam.skip')]);
    skip.addEventListener('click', () =>
      store({
        seed: asked.seed,
        prompt: promptText(asked),
        answer: '',
        expected: expectedText(asked),
        score: 0,
        correct: false,
        skipped: true,
        diagnoses: [],
      }),
    );
    const remaining = left();
    fill(panel, [
      h('h2', {}, [t('exam.progress', { n: index + 1, count: current.questionCount })]),
      remaining === Infinity
        ? null
        : h('p', { class: 'exam-timer', role: 'timer' }, [
            t('exam.time', { clock: formatClock(remaining) }),
          ]),
      h('p', { class: 'prompt' }, [promptText(asked)]),
      input.element,
      h('div', { class: 'hint-buttons' }, [skip]),
    ]);
    input.focus();
  }

  function store(record: QuestionRecord): void {
    if (!session) return;
    session = { ...session, records: [...session.records, record] };
    save();
    ask();
  }

  function finish(timeUp: boolean): void {
    window.clearInterval(clock);
    if (!session) return;
    const done = session;
    session = null;
    save();
    const score = examScore(done.records, done.questionCount);
    const passed = score >= scoring.passingScore;
    const duration = Math.min(
      Math.round((Date.now() - done.startedAt) / 1000),
      done.timeLimitMin > 0 ? done.timeLimitMin * 60 : Infinity,
    );
    ctx.progress.addHistory({
      id: `${done.toolId}-ujian-${done.startedAt}`,
      toolId: done.toolId,
      mode: 'ujian',
      variantId: done.variantId,
      startedAt: done.startedAt,
      durationSec: duration,
      answered: done.records.filter((r) => !r.skipped).length,
      correct: done.records.filter((r) => r.correct).length,
      score,
      passed,
      safetyViolations: 0,
      questions: done.records,
    });
    const progress = ctx.progress.progress(ctx.toolId);
    ctx.progress.updateProgress(ctx.toolId, {
      examsTaken: progress.examsTaken + 1,
      examsPassed: progress.examsPassed + (passed ? 1 : 0),
      bestExamScore: Math.max(progress.bestExamScore, score),
    });
    results(done, score, passed, duration, timeUp);
  }

  function results(
    done: ExamSession,
    score: number,
    passed: boolean,
    duration: number,
    timeUp: boolean,
  ): void {
    ctx.highlight.clear();
    const again = h('button', { type: 'button', class: 'button-primary' }, [t('exam.again')]);
    again.addEventListener('click', intro);
    const rows = Array.from({ length: done.questionCount }, (_, i) => {
      const record = done.records[i];
      return h('li', { class: record?.correct ? 'ok' : 'bad' }, [
        h('p', {}, [`${record?.correct ? '✓' : '✗'} ${record?.prompt ?? t('exam.notReached')}`]),
        record &&
          h('p', { class: 'hint' }, [
            `${t('exam.yourAnswer')}: ${record.skipped || !record.answer ? t('exam.skipped') : record.answer} · ${t('exam.correctAnswer')}: ${record.expected} · ${t('exam.points', { score: record.score })}`,
          ]),
        record?.diagnoses.length
          ? h(
              'ul',
              { class: 'diagnoses' },
              record.diagnoses.map((d) => h('li', {}, [d])),
            )
          : null,
      ]);
    });
    fill(panel, [
      h('h2', {}, [t('exam.resultHeading')]),
      timeUp && h('p', { class: 'banner banner-warning' }, [t('exam.timeUp')]),
      h('p', { class: `exam-score ${passed ? 'ok' : 'bad'}` }, [
        `${t('exam.score', { score })} — ${t(passed ? 'exam.passed' : 'exam.failed', { passing: scoring.passingScore })}`,
      ]),
      h('p', {}, [t('exam.duration', { clock: formatClock(duration) })]),
      h('h3', {}, [t('exam.review')]),
      h('ol', { class: 'exam-review' }, rows),
      again,
    ]);
  }

  if (session) {
    ctx.left.replaceChildren(h('p', { class: 'banner banner-info' }, [t('exam.resumed')]));
    begin();
  } else {
    intro();
  }
  return {
    dispose(): void {
      window.clearInterval(clock);
      ctx.highlight.clear();
    },
  };
}
