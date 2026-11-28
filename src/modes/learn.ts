import { t, tk } from '../i18n/id';
import type { LearnStep } from '../tools/types';
import { h } from '../ui/dom';
import { startPractice } from './practice';
import { type ModeContext, type ModeController, randomSeed } from './types';

const GUIDED_QUESTIONS = 3;
const AUTO_ADVANCE_MS = 900;

/**
 * Belajar (SPEC §8.1): a tutorial engine running the tool's script. Steps set the scene, camera,
 * highlights and loupe; steps with `waitFor` advance when the trainee does the action. Three
 * guided questions with hints close the lesson.
 */
export function startLearn(ctx: ModeContext): ModeController {
  const script = ctx.module.learnScript;
  let index = 0;
  let completed = false;
  let timer = 0;
  let offEvents: (() => void)[] = [];
  let guided: ModeController | null = null;

  const text = h('p', { class: 'learn-text', 'aria-live': 'polite' });
  const status = h('p', { class: 'hint' });
  const dots = h('ol', { class: 'progress-dots', 'aria-hidden': 'true' });
  const back = h('button', { type: 'button' }, [t('learn.back')]);
  const repeat = h('button', { type: 'button' }, [t('learn.repeat')]);
  const forward = h('button', { type: 'button', class: 'button-primary' }, [t('learn.next')]);
  const heading = h('h2', {});
  ctx.left.replaceChildren(
    h('div', { class: 'learn-panel' }, [
      heading,
      dots,
      text,
      status,
      h('div', { class: 'learn-buttons' }, [back, repeat, forward]),
      freePicker(),
    ]),
  );
  ctx.right.replaceChildren(h('p', { class: 'hint' }, [t('learn.rightHint')]));

  function freePicker(): Node | null {
    const objects = ctx.module.freeObjects;
    if (!objects?.length) return null;
    const select = h('select', { id: 'learn-object' }, [
      h('option', { value: '' }, [t('learn.pickNone')]),
      ...objects.map((o) => h('option', { value: o.id }, [tk(o.labelKey)])),
    ]);
    select.addEventListener('change', () => {
      const object = objects.find((o) => o.id === select.value);
      if (object) ctx.tool.setScenario(object.scenario(randomSeed(), ctx.questionContext(true)));
    });
    return h('div', { class: 'field' }, [
      h('label', { for: 'learn-object' }, [t('learn.pickObject')]),
      select,
    ]);
  }

  const current = (): LearnStep | undefined => script[index];

  function renderText(): void {
    const step = current();
    if (!step) return;
    text.textContent = tk(step.textKey, step.params?.(ctx.tool.getObservation()));
    heading.textContent = t('learn.step', { n: index + 1, total: script.length });
    dots.replaceChildren(
      ...script.map((_, i) =>
        h('li', { class: i < index ? 'done' : i === index ? 'current' : '' }),
      ),
    );
    back.disabled = index === 0;
    forward.disabled = Boolean(step.waitFor && !completed && !step.allowSkip);
    status.textContent = step.waitFor ? t(completed ? 'learn.done' : 'learn.waiting') : '';
  }

  function complete(): void {
    if (completed) return;
    completed = true;
    renderText();
    timer = window.setTimeout(() => go(index + 1), AUTO_ADVANCE_MS);
  }

  function enter(): void {
    window.clearTimeout(timer);
    offEvents.forEach((off) => off());
    offEvents = [];
    completed = false;
    const step = current();
    if (!step) return;
    if (step.scenario) ctx.tool.setScenario(step.scenario);
    if (step.cameraPreset) ctx.goToPreset(step.cameraPreset);
    ctx.setLoupe(Boolean(step.loupe));
    ctx.highlight.show(step.highlight ?? [], step.id === script[0]?.id);
    const wait = step.waitFor;
    offEvents.push(
      ctx.events.on('change', () => {
        renderText();
        if (wait && 'check' in wait && wait.check(ctx.tool.getObservation())) complete();
      }),
    );
    if (wait && 'event' in wait) offEvents.push(ctx.events.on(wait.event, complete));
    renderText();
  }

  function go(next: number): void {
    if (next >= script.length) {
      startGuided();
      return;
    }
    index = Math.max(0, next);
    enter();
  }

  function startGuided(): void {
    window.clearTimeout(timer);
    offEvents.forEach((off) => off());
    offEvents = [];
    ctx.highlight.clear();
    ctx.setLoupe(false);
    heading.textContent = t('learn.guidedHeading');
    text.textContent = t('learn.guidedIntro', { count: GUIDED_QUESTIONS });
    status.textContent = '';
    dots.replaceChildren();
    forward.disabled = true;
    guided = startPractice(ctx, {
      count: GUIDED_QUESTIONS,
      onDone: () => {
        guided?.dispose();
        guided = null;
        ctx.progress.updateProgress(ctx.toolId, { learnDone: true });
        text.textContent = t('learn.finished');
        ctx.right.replaceChildren(
          h('p', {}, [h('a', { href: `#/alat/${ctx.toolId}/latihan` }, [t('learn.toPractice')])]),
        );
      },
    });
  }

  back.addEventListener('click', () => go(index - 1));
  forward.addEventListener('click', () => go(index + 1));
  repeat.addEventListener('click', () => {
    if (guided) {
      guided.dispose();
      guided = null;
      index = 0;
    }
    enter();
  });

  enter();
  return {
    dispose(): void {
      window.clearTimeout(timer);
      offEvents.forEach((off) => off());
      guided?.dispose();
      ctx.highlight.clear();
    },
  };
}
