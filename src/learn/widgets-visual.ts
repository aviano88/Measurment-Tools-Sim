import { add, type Dec, dec, fromInt, mul, toNumber } from '../core/decimal/dec';
import { formatQuantity } from '../core/input/units';
import { createRng, type Rng } from '../core/rng/rng';
import { tickMarks } from '../core/scales/dial';
import { leastCount, mainScaleLines, vernierLines } from '../core/scales/vernier';
import { t, tk } from '../i18n/id';
import { createAnswerInput } from '../modes/answer-input';
import { renderFeedback } from '../modes/feedback';
import { randomSeed } from '../modes/types';
import { fill, h } from '../ui/dom';
import { generateLessonQuestion, repeatedQuestion, spec } from './generators';
import { checkValue, choiceFeedback, renderChoice } from './quiz';
import type { WidgetContext } from './widgets';

const NS = 'http://www.w3.org/2000/svg';

function svg(
  tag: string,
  attrs: Record<string, string | number> = {},
  children: (Node | string)[] = [],
): SVGElement {
  const element = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, String(value));
  element.append(...children);
  return element;
}

const line = (x1: number, y1: number, x2: number, y2: number, width = 1) =>
  svg('line', { x1, y1, x2, y2, stroke: 'currentColor', 'stroke-width': width });
const label = (x: number, y: number, text: string, size = 12) =>
  svg('text', { x, y, 'font-size': size, 'text-anchor': 'middle', fill: 'currentColor' }, [text]);

function drawing(width: number, height: number, children: SVGElement[], title: string): SVGElement {
  // Never much wider than drawn, so a small dial is not blown up.
  const attrs = { viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': title };
  return svg(
    'svg',
    { ...attrs, class: 'widget-drawing', style: `max-width:${width * 1.2}px` },
    children,
  );
}

interface Snippet {
  picture: SVGElement;
  lc: Dec;
  unit: string;
  explainKey: string;
  params: Record<string, string>;
}

function ruler(rng: Rng): Snippet {
  const perCm = rng.pick([10, 20] as const);
  const lc = leastCount({ d: dec('10'), n: perCm, k: 1 });
  const px = 18;
  const parts: SVGElement[] = [line(20, 60, 20 + 30 * px, 60)];
  for (let i = 0; i <= 3 * perCm; i++) {
    const x = 20 + toNumber(mul(lc, fromInt(i))) * px;
    const cm = i % perCm === 0;
    const half = i % (perCm / 2) === 0;
    parts.push(line(x, 60, x, 60 - (cm ? 24 : half ? 16 : 10)));
    if (cm) parts.push(label(x, 28, String(i / perCm)));
  }
  parts.push(label(20 + 30 * px + 8, 64, 'cm', 11));
  return {
    picture: drawing(600, 80, parts, tk('ap.widget.l1.ruler')),
    lc,
    unit: 'mm',
    explainKey: 'ap.widget.l1.explainRuler',
    params: { n: String(perCm) },
  };
}

function vernier(rng: Rng): Snippet {
  const [n, k, every, stepLabel] = rng.pick([
    [10, 1, 5, 5],
    [20, 2, 2, 1],
    [50, 1, 5, 1],
  ] as const);
  const params = { d: dec('1'), n, k };
  const lc = leastCount(params);
  const px = 9;
  const parts: SVGElement[] = [];
  for (const m of mainScaleLines(params, { from: 0, to: 60, midEvery: 5, longEvery: 10 })) {
    const x = 20 + toNumber(m.position) * px;
    parts.push(line(x, 50, x, 50 - (m.length === 'long' ? 22 : m.length === 'mid' ? 15 : 9)));
    if (m.length === 'long') parts.push(label(x, 22, String(m.index / 10)));
  }
  for (const v of vernierLines(params, dec('0'), { midEvery: 0, longEvery: every })) {
    const x = 20 + toNumber(v.position) * px;
    parts.push(line(x, 52, x, 52 + (v.index % every === 0 ? 18 : 10)));
    if (v.index % every === 0) parts.push(label(x, 86, String((v.index / every) * stepLabel), 10));
  }
  return {
    picture: drawing(600, 96, parts, tk('ap.widget.l1.vernier')),
    lc,
    unit: 'mm',
    explainKey: 'ap.widget.l1.explainVernier',
    params: { n: String(n) },
  };
}

function dial(rng: Rng): Snippet {
  const perBar = rng.pick([2, 5, 10] as const);
  const lc = leastCount({ d: dec('1'), n: perBar, k: 1 });
  const fs = rng.pick([6, 10] as const);
  const ticks = tickMarks({
    min: dec('0'),
    max: fromInt(fs),
    sweepDeg: 270,
    startDeg: 225,
    majorStep: dec('1'),
    minorStep: lc,
    labelStep: dec('1'),
  });
  const parts: SVGElement[] = [
    svg('circle', { cx: 130, cy: 130, r: 118, fill: 'none', stroke: 'currentColor' }),
  ];
  for (const tick of ticks) {
    const a = (tick.angleDeg * Math.PI) / 180;
    const outer = 110;
    const inner = outer - (tick.kind === 'major' ? 16 : 8);
    parts.push(
      line(
        130 + inner * Math.sin(a),
        130 - inner * Math.cos(a),
        130 + outer * Math.sin(a),
        130 - outer * Math.cos(a),
        tick.kind === 'major' ? 2 : 1,
      ),
    );
    if (tick.label) parts.push(label(130 + 80 * Math.sin(a), 134 - 80 * Math.cos(a), tick.label));
  }
  parts.push(label(130, 190, 'bar', 13));
  return {
    picture: drawing(260, 260, parts, tk('ap.widget.l1.dial')),
    lc,
    unit: 'bar',
    explainKey: 'ap.widget.l1.explainDial',
    params: { n: String(perBar) },
  };
}

/** L1 "Tentukan NST": a random scale snippet; the trainee enters its least count. */
export function nstWidget(ctx: WidgetContext): Node {
  const root = h('div', { class: 'widget' });
  function next(): void {
    const rng = createRng(randomSeed());
    const snippet = rng.pick([ruler, vernier, dial])(rng);
    const answerSpec = spec(snippet.lc, snippet.unit);
    const slot = h('div', { class: 'feedback-slot' });
    const explanation = [
      {
        textKey: snippet.explainKey,
        params: { ...snippet.params, lc: formatQuantity(snippet.lc, snippet.unit) },
      },
    ];
    const input = createAnswerInput({
      spec: answerSpec,
      units: [snippet.unit],
      trailingZeros: ctx.app.trailingZerosInInteger,
      submitLabel: t('practice.check'),
      onSubmit: (answer) => {
        const question = {
          kind: 'value' as const,
          lesson: 'l1' as const,
          seed: 0,
          promptKey: '',
          promptParams: {},
          spec: answerSpec,
          units: [],
          explanation,
        };
        fill(slot, [renderFeedback(checkValue(question, ctx.app, answer), explanation, () => {})]);
      },
    });
    const again = h('button', { type: 'button' }, [tk('ap.widget.newOne')]);
    again.addEventListener('click', next);
    fill(root, [
      h('p', {}, [tk('ap.widget.l1.intro')]),
      snippet.picture,
      input.element,
      slot,
      again,
    ]);
  }
  next();
  return root;
}

/** L3: "measure" the same shaft five times (random scatter), then compute x̄ and Δx. */
export function repeatedWidget(ctx: WidgetContext): Node {
  const root = h('div', { class: 'widget' });
  function start(): void {
    const rng = createRng(randomSeed());
    const step = dec('0.05');
    const shaft = rng.decStep(dec('12'), dec('25'), step);
    const values: Dec[] = [];
    const rows = h('tbody');
    const slot = h('div', { class: 'answer-slot' });
    const measure = h('button', { type: 'button', class: 'button-primary' }, [
      tk('ap.widget.l3.measure'),
    ]);
    measure.addEventListener('click', () => {
      const x = add(shaft, mul(fromInt(rng.int(-1, 1)), step));
      values.push(x);
      rows.append(
        h('tr', {}, [h('td', {}, [String(values.length)]), h('td', {}, [formatQuantity(x, 'mm')])]),
      );
      if (values.length < 5) return;
      measure.disabled = true;
      const question = repeatedQuestion(values, step, 0, ctx.quiz);
      const feedback = h('div', { class: 'feedback-slot' });
      const input = createAnswerInput({
        spec: question.spec,
        units: question.units,
        trailingZeros: ctx.app.trailingZerosInInteger,
        submitLabel: t('practice.check'),
        onSubmit: (answer) =>
          fill(feedback, [
            renderFeedback(checkValue(question, ctx.app, answer), question.explanation, () => {}),
          ]),
      });
      fill(slot, [h('p', {}, [tk('ap.widget.l3.compute')]), input.element, feedback]);
    });
    const again = h('button', { type: 'button' }, [tk('ap.widget.newOne')]);
    again.addEventListener('click', start);
    fill(root, [
      h('p', {}, [tk('ap.widget.l3.intro')]),
      h('table', { class: 'data-table' }, [
        h('thead', {}, [h('tr', {}, [h('th', {}, ['i']), h('th', {}, ['xᵢ'])])]),
        rows,
      ]),
      measure,
      slot,
      again,
    ]);
  }
  start();
  return root;
}

/** L7: target diagram with bias and spread sliders, then a data-set classification exercise. */
export function targetWidget(ctx: WidgetContext): Node {
  const dots = svg('g');
  const caption = h('p', { class: 'target-caption', 'aria-live': 'polite' });
  const bias = h('input', { type: 'range', min: '0', max: '100', value: '10', id: 'target-bias' });
  const spread = h('input', {
    type: 'range',
    min: '0',
    max: '100',
    value: '10',
    id: 'target-spread',
  });
  const rng = createRng(7);
  const offsets = Array.from({ length: 10 }, () => [rng.normal(0, 1), rng.normal(0, 1)] as const);
  const rings = [100, 75, 50, 25].map((r) =>
    svg('circle', {
      cx: 110,
      cy: 110,
      r,
      fill: 'none',
      stroke: 'currentColor',
      'stroke-opacity': 0.5,
    }),
  );
  function draw(): void {
    const b = Number(bias.value) / 100;
    const s = Number(spread.value) / 100;
    dots.replaceChildren(
      ...offsets.map(([dx, dy]) =>
        svg('circle', {
          cx: 110 + b * 70 + dx * s * 30,
          cy: 110 - b * 40 + dy * s * 30,
          r: 4,
          fill: '#E86A10',
        }),
      ),
    );
    const key = (b < 0.25 ? 0 : 2) + (s < 0.25 ? 0 : 1);
    caption.textContent = tk(
      [
        'ap.option.l7.both',
        'ap.option.l7.accurate',
        'ap.option.l7.precise',
        'ap.option.l7.neither',
      ][key] ?? '',
    );
  }
  bias.addEventListener('input', draw);
  spread.addEventListener('input', draw);
  draw();

  const exercise = h('div', { class: 'widget-exercise' });
  function nextData(): void {
    const q = generateLessonQuestion('l7', randomSeed(), ctx.quiz);
    if (q.kind !== 'choice') return;
    const slot = h('div', { class: 'feedback-slot' });
    const again = h('button', { type: 'button' }, [tk('ap.widget.newOne')]);
    again.addEventListener('click', nextData);
    fill(exercise, [
      h('p', { class: 'prompt' }, [tk(q.promptKey, q.promptParams)]),
      renderChoice(q, (i) => fill(slot, [choiceFeedback(q, i)]), t('practice.check')),
      slot,
      again,
    ]);
  }
  nextData();

  return h('div', { class: 'widget' }, [
    drawing(
      220,
      220,
      [...rings, svg('circle', { cx: 110, cy: 110, r: 4, fill: 'currentColor' }), dots],
      tk('ap.widget.l7.target'),
    ),
    caption,
    h('div', { class: 'field' }, [
      h('label', { for: 'target-bias' }, [tk('ap.widget.l7.bias')]),
      bias,
    ]),
    h('div', { class: 'field' }, [
      h('label', { for: 'target-spread' }, [tk('ap.widget.l7.spread')]),
      spread,
    ]),
    exercise,
  ]);
}
