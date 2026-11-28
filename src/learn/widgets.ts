import type { AppConfig } from '../app/config';
import { formatDec } from '../core/decimal/dec';
import { parseMeasurement } from '../core/input/parse';
import { createRng } from '../core/rng/rng';
import { computeWithSigFigs, type Expr } from '../core/sigfig/compute';
import { countSigFigs, significantMask } from '../core/sigfig/sigfig';
import { t, tk } from '../i18n/id';
import { createAnswerInput } from '../modes/answer-input';
import { renderFeedback } from '../modes/feedback';
import { randomSeed } from '../modes/types';
import { fill, h } from '../ui/dom';
import {
  ERROR_SCENARIOS,
  generateLessonQuestion,
  INSTRUMENT_KEYS,
  NEEDS,
  randomWrittenNumber,
  writtenValue,
} from './generators';
import { checkValue } from './quiz';
import type { LessonId, QuizContext } from './types';

export interface WidgetContext {
  app: AppConfig;
  quiz: QuizContext;
}

const newButton = (onClick: () => void) => {
  const button = h('button', { type: 'button' }, [tk('ap.widget.newOne')]);
  button.addEventListener('click', onClick);
  return button;
};

/** One generated value question at a time (L2 notation builder, L5 rounding game). */
export function questionWidget(lesson: LessonId, introKey: string) {
  return (ctx: WidgetContext): Node => {
    const root = h('div', { class: 'widget' });
    function next(): void {
      const q = generateLessonQuestion(lesson, randomSeed(), ctx.quiz);
      if (q.kind !== 'value') return;
      const slot = h('div', { class: 'feedback-slot' });
      const input = createAnswerInput({
        spec: q.spec,
        units: q.units,
        trailingZeros: ctx.app.trailingZerosInInteger,
        submitLabel: t('practice.check'),
        onSubmit: (answer) =>
          fill(slot, [renderFeedback(checkValue(q, ctx.app, answer), q.explanation, () => {})]),
      });
      fill(root, [
        h('p', {}, [tk(introKey)]),
        h('p', { class: 'prompt' }, [tk(q.promptKey, q.promptParams)]),
        input.element,
        slot,
        newButton(next),
      ]);
    }
    next();
    return root;
  };
}

/** L4 "Hitung angka penting": tap the significant digits, then enter their count. */
export function sigFigTapWidget(ctx: WidgetContext): Node {
  const root = h('div', { class: 'widget' });
  function next(): void {
    const number = randomWrittenNumber(createRng(randomSeed()));
    const mask = significantMask(number.mantissa, number.scientific, ctx.quiz.trailingZeros);
    const { count } = countSigFigs(number.mantissa, number.scientific, ctx.quiz.trailingZeros);
    const picked = new Set<number>();
    const digits = [...number.mantissa].map((ch, i) => {
      if (ch === '.') return h('span', { class: 'digit-separator' }, [',']);
      const button = h('button', { type: 'button', class: 'digit', 'aria-pressed': 'false' }, [ch]);
      button.addEventListener('click', () => {
        if (picked.has(i)) picked.delete(i);
        else picked.add(i);
        button.setAttribute('aria-pressed', String(picked.has(i)));
      });
      return button;
    });
    const exponent = number.scientific
      ? h('span', { class: 'digit-separator' }, [number.text.slice(number.text.indexOf(' ×'))])
      : null;
    const countInput = h('input', {
      id: 'sigfig-count',
      type: 'text',
      inputmode: 'numeric',
      autocomplete: 'off',
    });
    const slot = h('div', { class: 'feedback-slot', 'aria-live': 'polite' });
    const check = h('button', { type: 'button', class: 'button-primary' }, [t('practice.check')]);
    check.addEventListener('click', () => {
      const digitsOk = mask.every((significant, i) => significant === picked.has(i));
      const countOk = Number(countInput.value.trim()) === count;
      const marked = [...number.mantissa].filter((_, i) => mask[i]).join('');
      fill(slot, [
        h('p', { class: `feedback-verdict ${digitsOk && countOk ? 'ok' : 'bad'}` }, [
          t(digitsOk && countOk ? 'feedback.correct' : 'feedback.incorrect'),
        ]),
        h('ul', { class: 'criteria' }, [
          h('li', { class: digitsOk ? 'ok' : 'bad' }, [
            `${digitsOk ? '✓' : '✗'} ${tk('ap.widget.l4.digits')}`,
          ]),
          h('li', { class: countOk ? 'ok' : 'bad' }, [
            `${countOk ? '✓' : '✗'} ${tk('ap.widget.l4.count')}`,
          ]),
        ]),
        h('p', {}, [
          tk('ap.explain.l4', { number: number.text, digits: marked, count: String(count) }),
        ]),
      ]);
    });
    fill(root, [
      h('p', {}, [tk('ap.widget.l4.intro')]),
      h('div', { class: 'digit-row' }, [...digits, exponent]),
      h('div', { class: 'field' }, [
        h('label', { for: 'sigfig-count' }, [tk('ap.widget.l4.countLabel')]),
        countInput,
      ]),
      check,
      slot,
      newButton(next),
    ]);
  }
  next();
  return root;
}

const OPERATIONS = ['add', 'sub', 'mul', 'div', 'pow'] as const;
const SYMBOL = { add: '+', sub: '−', mul: '×', div: '÷', pow: 'x²' } as const;

/** L6 calculator: unrounded and correctly rounded results with the rule that applied. */
export function calculatorWidget(ctx: WidgetContext): Node {
  const a = h('input', {
    id: 'calc-a',
    type: 'text',
    inputmode: 'decimal',
    value: '2,5',
    autocomplete: 'off',
  });
  const b = h('input', {
    id: 'calc-b',
    type: 'text',
    inputmode: 'decimal',
    value: '3,14',
    autocomplete: 'off',
  });
  const op = h(
    'select',
    { id: 'calc-op' },
    OPERATIONS.map((o) => h('option', { value: o, selected: o === 'mul' }, [SYMBOL[o]])),
  );
  const exact = h('input', { id: 'calc-exact', type: 'checkbox' });
  const out = h('div', { class: 'calc-out', 'aria-live': 'polite' });
  const run = h('button', { type: 'button', class: 'button-primary' }, [
    tk('ap.widget.l6.compute'),
  ]);

  const operand = (input: HTMLInputElement, isExact: boolean): Expr | string => {
    const parsed = parseMeasurement(input.value, { trailingZeros: ctx.quiz.trailingZeros });
    if (!parsed.ok || parsed.value.unit) return tk('answer.error.invalid-number');
    return isExact
      ? { kind: 'exact', value: parsed.value.value }
      : { kind: 'measured', value: parsed.value.value, sigFigs: parsed.value.sigFigs };
  };

  run.addEventListener('click', () => {
    const kind = op.value as (typeof OPERATIONS)[number];
    const left = operand(a, false);
    const right = kind === 'pow' ? null : operand(b, exact.checked);
    if (typeof left === 'string' || typeof right === 'string') {
      fill(out, [h('p', { class: 'bad' }, [typeof left === 'string' ? left : (right as string)])]);
      return;
    }
    const expr: Expr =
      kind === 'pow' || !right ? { kind: 'pow', base: left, exponent: 2 } : { kind, left, right };
    const result = computeWithSigFigs(expr, ctx.quiz.roundingMode);
    const rule =
      result.limit.type === 'decimals'
        ? tk('ap.explain.l6.decimals', { n: result.limit.decimals })
        : result.limit.type === 'sigfigs'
          ? tk('ap.explain.l6.sigfigs', { n: result.limit.sigFigs })
          : tk('ap.widget.l6.exact');
    fill(out, [
      h('p', {}, [`${tk('ap.widget.l6.unrounded')}: ${formatDec(result.unrounded).slice(0, 14)}`]),
      h('p', {}, [rule]),
      h('p', { class: 'calc-result' }, [
        `${tk('ap.widget.l6.result')}: ${writtenValue(result.rounded)}`,
      ]),
    ]);
  });

  return h('div', { class: 'widget' }, [
    h('p', {}, [tk('ap.widget.l6.intro')]),
    h('div', { class: 'calc-row' }, [
      h('div', { class: 'field' }, [h('label', { for: 'calc-a' }, ['A']), a]),
      h('div', { class: 'field' }, [
        h('label', { for: 'calc-op' }, [tk('ap.widget.l6.operation')]),
        op,
      ]),
      h('div', { class: 'field' }, [h('label', { for: 'calc-b' }, ['B']), b]),
    ]),
    h('label', { class: 'choice' }, [exact, tk('ap.widget.l6.exactLabel')]),
    run,
    out,
  ]);
}

/** L8 and L9: several rows, each with a select; checked together. */
function matchingWidget(
  rows: () => { promptKey: string; correctKey: string; explainKey: string }[],
  optionKeys: string[],
  introKey: string,
) {
  return (): Node => {
    const root = h('div', { class: 'widget' });
    function next(): void {
      const items = rows().map((row, i) => ({
        ...row,
        select: h('select', { id: `match-${i}` }, [
          h('option', { value: '' }, [t('learn.pickNone')]),
          ...optionKeys.map((key) => h('option', { value: key }, [tk(key)])),
        ]),
        result: h('p', { class: 'hint' }),
      }));
      const check = h('button', { type: 'button', class: 'button-primary' }, [t('practice.check')]);
      check.addEventListener('click', () => {
        for (const item of items) {
          const ok = item.select.value === item.correctKey;
          item.result.className = ok ? 'ok' : 'bad';
          item.result.textContent = `${ok ? '✓' : '✗'} ${tk(item.explainKey)}`;
        }
      });
      fill(root, [
        h('p', {}, [tk(introKey)]),
        h(
          'ol',
          { class: 'match-list' },
          items.map((item, i) =>
            h('li', {}, [
              h('label', { for: `match-${i}` }, [tk(item.promptKey)]),
              item.select,
              item.result,
            ]),
          ),
        ),
        check,
        newButton(next),
      ]);
    }
    next();
    return root;
  };
}

function sample<T>(items: readonly T[], n: number): T[] {
  const rng = createRng(randomSeed());
  const pool = [...items];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, n);
}

export const errorTypesWidget = matchingWidget(
  () =>
    sample(ERROR_SCENARIOS, 5).map(([id, type]) => ({
      promptKey: `ap.scenario.${id}`,
      correctKey: `ap.option.l8.${type}`,
      explainKey: `ap.explain.l8.${type}`,
    })),
  ['ap.option.l8.umum', 'ap.option.l8.sistematis', 'ap.option.l8.acak'],
  'ap.widget.l8.intro',
);

export const instrumentWidget = matchingWidget(
  () =>
    sample(NEEDS, 4).map(([need, instrument]) => ({
      promptKey: `ap.need.${need}`,
      correctKey: `ap.instrument.${instrument}`,
      explainKey: `ap.explain.l9.${need}`,
    })),
  INSTRUMENT_KEYS.map((key) => `ap.instrument.${key}`),
  'ap.widget.l9.intro',
);
