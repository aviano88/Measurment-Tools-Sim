import type { AppConfig } from '../app/config';
import type { ToolProgress } from '../app/records';
import type { Trainee } from '../app/storage';
import { TOOL_IDS } from '../core/tool-ids';
import { t } from '../i18n/id';
import { h } from './dom';

/** Per-card progress line (SPEC §2): what has been done for this tool so far. */
function progressText(progress: ToolProgress | undefined): string {
  if (!progress) return t('home.notStarted');
  const parts: string[] = [];
  if (progress.learnDone) parts.push(t('home.learnDone'));
  if (progress.practiceAnswered > 0) {
    const percent = Math.round((progress.practiceCorrect / progress.practiceAnswered) * 100);
    parts.push(t('home.practice', { answered: progress.practiceAnswered, percent }));
  }
  if (progress.examsTaken > 0) {
    parts.push(
      t('home.exam', {
        passed: progress.examsPassed,
        taken: progress.examsTaken,
        best: progress.bestExamScore,
      }),
    );
  }
  return parts.length ? parts.join(' · ') : t('home.notStarted');
}

function card(href: string, title: string, summary: string, status: string): Node {
  return h('li', {}, [
    h('a', { class: 'card', href }, [
      h('h3', {}, [title]),
      h('p', {}, [summary]),
      h('p', { class: 'card-status' }, [status]),
    ]),
  ]);
}

const LESSON_COUNT = 9;

/** Angka Penting card: lessons with a quiz taken, plus the final quiz. */
function lessonsText(lessons: Record<string, number>, final: ToolProgress | undefined): string {
  const done = Object.keys(lessons).length;
  const parts = done ? [t('home.lessons', { done, total: LESSON_COUNT })] : [];
  if (final?.examsTaken) parts.push(t('home.finalQuiz', { best: final.bestExamScore }));
  return parts.join(' · ') || t('home.notStarted');
}

export function renderHome(
  app: AppConfig,
  trainee: Trainee,
  progress: Record<string, ToolProgress>,
  lessons: Record<string, number>,
): Node {
  const cards = [
    ...TOOL_IDS.map((toolId) =>
      card(
        `#/alat/${toolId}`,
        t(`tools.${toolId}.title`),
        t(`tools.${toolId}.summary`),
        progressText(progress[toolId]),
      ),
    ),
    card(
      '#/angka-penting',
      t('angkaPenting.title'),
      t('angkaPenting.summary'),
      lessonsText(lessons, progress['angka-penting']),
    ),
  ];
  return h('section', { class: 'page' }, [
    h('h1', { tabindex: '-1' }, [app.appTitle]),
    app.institutionName && h('p', { class: 'institution' }, [app.institutionName]),
    h('p', { class: 'trainee' }, [
      t('home.trainee', { name: trainee.name }),
      trainee.participantNo && ` · ${t('home.participantNo', { value: trainee.participantNo })}`,
      trainee.group && ` · ${t('home.group', { value: trainee.group })}`,
    ]),
    h('h2', {}, [t('home.toolsHeading')]),
    h('ul', { class: 'card-grid' }, cards),
  ]);
}
