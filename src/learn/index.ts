import type { AppConfig } from '../app/config';
import { registerStrings, t, tk } from '../i18n/id';
import { angkaPenting as strings } from '../i18n/id/angka-penting';
import { type ProgressApi, randomSeed } from '../modes/types';
import { fill, h } from '../ui/dom';
import { finalQuiz, lessonQuiz } from './generators';
import { runQuiz } from './quiz';
import { LESSON_IDS, type LessonId, type QuizContext } from './types';
import {
  calculatorWidget,
  errorTypesWidget,
  instrumentWidget,
  questionWidget,
  sigFigTapWidget,
  type WidgetContext,
} from './widgets';
import { nstWidget, repeatedWidget, targetWidget } from './widgets-visual';

registerStrings('ap', strings);

export const FINAL_QUIZ_ID = 'kuis-akhir';
const PROGRESS_ID = 'angka-penting';

const WIDGETS: Record<LessonId, (ctx: WidgetContext) => Node> = {
  l1: nstWidget,
  l2: questionWidget('l2', 'ap.widget.l2.intro'),
  l3: repeatedWidget,
  l4: sigFigTapWidget,
  l5: questionWidget('l5', 'ap.widget.l5.intro'),
  l6: calculatorWidget,
  l7: targetWidget,
  l8: errorTypesWidget,
  l9: instrumentWidget,
};

export interface AngkaPentingProps {
  lessonId?: string;
  app: AppConfig;
  progress: ProgressApi;
}

const quizContext = (app: AppConfig): QuizContext => ({
  roundingMode: app.roundingMode,
  acceptBothRoundings: app.acceptBothRoundings,
  trailingZeros: app.trailingZerosInInteger,
  analogRule: app.uncertainty.analogRule,
  deltaSigFigs: app.uncertainty.deltaSigFigs,
});

const isLesson = (id: string | undefined): id is LessonId =>
  (LESSON_IDS as readonly string[]).includes(id ?? '');
const lessonTitle = (id: LessonId) => `${id.toUpperCase()} — ${tk(`ap.lessons.${id}.title`)}`;

/** Angka Penting & Ketelitian module (SPEC §16): index, lessons, final quiz. */
export function renderAngkaPenting(props: AngkaPentingProps): Node {
  const { lessonId } = props;
  if (lessonId === FINAL_QUIZ_ID) return renderFinal(props);
  if (isLesson(lessonId)) return renderLesson(lessonId, props);
  if (lessonId) {
    return h('section', { class: 'page' }, [
      h('h1', { tabindex: '-1' }, [t('notFound.heading')]),
      h('p', {}, [h('a', { href: '#/angka-penting' }, [tk('ap.backToIndex')])]),
    ]);
  }
  return renderIndex(props);
}

function renderIndex({ progress }: AngkaPentingProps): Node {
  const final = progress.progress(PROGRESS_ID);
  return h('section', { class: 'page' }, [
    h('h1', { tabindex: '-1' }, [t('angkaPenting.title')]),
    h('p', {}, [tk('ap.intro')]),
    h(
      'ol',
      { class: 'card-grid lesson-list' },
      LESSON_IDS.map((id) => {
        const score = progress.lessonScore(id);
        return h('li', {}, [
          h('a', { class: 'card', href: `#/angka-penting/${id}` }, [
            h('h3', {}, [lessonTitle(id)]),
            h('p', { class: 'card-status' }, [
              score === null ? t('home.notStarted') : tk('ap.quizBest', { score }),
            ]),
          ]),
        ]);
      }),
    ),
    h('a', { class: 'card final-card', href: `#/angka-penting/${FINAL_QUIZ_ID}` }, [
      h('h3', {}, [tk('ap.final.title')]),
      h('p', {}, [tk('ap.final.summary')]),
      h('p', { class: 'card-status' }, [
        final.examsTaken > 0
          ? tk('ap.quizBest', { score: final.bestExamScore })
          : t('home.notStarted'),
      ]),
    ]),
  ]);
}

function renderLesson(id: LessonId, props: AngkaPentingProps): Node {
  const lesson = strings.lessons[id];
  const ctx: WidgetContext = { app: props.app, quiz: quizContext(props.app) };
  const index = LESSON_IDS.indexOf(id);
  const prev = LESSON_IDS[index - 1];
  const next = LESSON_IDS[index + 1];

  const quizArea = h('div', { class: 'quiz-area' });
  const start = () => {
    runQuiz(quizArea, {
      questions: lessonQuiz(id, randomSeed(), ctx.quiz),
      app: props.app,
      feedback: 'each',
      onFinish: ({ score }) => {
        props.progress.setLessonScore(id, score);
        const again = h('button', { type: 'button' }, [tk('ap.quizAgain')]);
        again.addEventListener('click', start);
        quizArea.append(again);
      },
    });
  };
  const startButton = h('button', { type: 'button', class: 'button-primary' }, [
    tk('ap.quizStart'),
  ]);
  startButton.addEventListener('click', start);
  quizArea.append(startButton);

  const rounding =
    id === 'l5'
      ? h('p', { class: 'banner banner-info' }, [
          tk(props.app.roundingMode === 'half-even' ? 'ap.rounding.even' : 'ap.rounding.up'),
          props.app.acceptBothRoundings ? ` ${tk('ap.rounding.both')}` : '',
        ])
      : null;
  const table =
    'table' in lesson
      ? h('table', { class: 'data-table' }, [
          h(
            'tbody',
            {},
            lesson.table.map(([tool, nst]) =>
              h('tr', {}, [h('th', {}, [tool]), h('td', {}, [nst])]),
            ),
          ),
        ])
      : null;

  return h('section', { class: 'page lesson' }, [
    h('p', {}, [h('a', { href: '#/angka-penting' }, [tk('ap.backToIndex')])]),
    h('h1', { tabindex: '-1' }, [lessonTitle(id)]),
    ...lesson.paragraphs.map((text) => h('p', {}, [text])),
    lesson.examples.length > 0 &&
      h(
        'ul',
        { class: 'examples' },
        lesson.examples.map((text) => h('li', {}, [text])),
      ),
    rounding,
    table,
    h('h2', {}, [tk('ap.tryIt')]),
    WIDGETS[id](ctx),
    h('h2', {}, [tk('ap.quizHeading')]),
    quizArea,
    h('nav', { class: 'lesson-nav' }, [
      prev && h('a', { href: `#/angka-penting/${prev}` }, [`← ${lessonTitle(prev)}`]),
      next
        ? h('a', { href: `#/angka-penting/${next}` }, [`${lessonTitle(next)} →`])
        : h('a', { href: `#/angka-penting/${FINAL_QUIZ_ID}` }, [`${tk('ap.final.title')} →`]),
    ]),
  ]);
}

function renderFinal({ app, progress }: AngkaPentingProps): Node {
  const area = h('div', { class: 'quiz-area' });
  const begin = () => {
    const startedAt = Date.now();
    runQuiz(area, {
      questions: finalQuiz(randomSeed(), quizContext(app)),
      app,
      feedback: 'end',
      onFinish: ({ score, records }) => {
        const passed = score >= app.scoring.passingScore;
        progress.addHistory({
          id: `${PROGRESS_ID}-ujian-${startedAt}`,
          toolId: PROGRESS_ID,
          mode: 'ujian',
          variantId: '',
          startedAt,
          durationSec: Math.round((Date.now() - startedAt) / 1000),
          answered: records.length,
          correct: records.filter((r) => r.correct).length,
          score,
          passed,
          safetyViolations: 0,
          questions: records,
        });
        const before = progress.progress(PROGRESS_ID);
        progress.updateProgress(PROGRESS_ID, {
          examsTaken: before.examsTaken + 1,
          examsPassed: before.examsPassed + (passed ? 1 : 0),
          bestExamScore: Math.max(before.bestExamScore, score),
        });
        const again = h('button', { type: 'button' }, [tk('ap.quizAgain')]);
        again.addEventListener('click', begin);
        area.prepend(
          h('p', { class: `exam-score ${passed ? 'ok' : 'bad'}` }, [
            t(passed ? 'exam.passed' : 'exam.failed', { passing: app.scoring.passingScore }),
          ]),
        );
        area.append(again);
      },
    });
  };
  const start = h('button', { type: 'button', class: 'button-primary' }, [tk('ap.quizStart')]);
  start.addEventListener('click', begin);
  fill(area, [start]);
  return h('section', { class: 'page lesson' }, [
    h('p', {}, [h('a', { href: '#/angka-penting' }, [tk('ap.backToIndex')])]),
    h('h1', { tabindex: '-1' }, [tk('ap.final.title')]),
    h('p', {}, [tk('ap.final.intro', { count: 20 })]),
    area,
  ]);
}
