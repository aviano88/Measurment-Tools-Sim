import type { AnswerSpec } from '../core/check/types';
import { formatDec } from '../core/decimal/dec';
import type { DotMeaning } from '../core/input/number';
import { type ParsedMeasurement, parseMeasurement } from '../core/input/parse';
import { formatQuantity, type Quantity } from '../core/input/units';
import type { TrailingZerosRule } from '../core/sigfig/sigfig';
import { t, tk } from '../i18n/id';
import { h } from '../ui/dom';

const QUANTITIES = new Set<string>([
  'length',
  'angle',
  'voltage',
  'current',
  'resistance',
  'pressure',
]);
const HAS_UNIT = /[a-zA-ZµΩ°′'"%]/;

export interface AnswerInputOptions {
  spec: AnswerSpec;
  units: string[];
  trailingZeros: TrailingZerosRule;
  submitLabel: string;
  onSubmit(answer: ParsedMeasurement, raw: string): void;
}

/**
 * Answer field (SPEC §8.4): value, unit dropdown, optional ± field, live parse preview, and an
 * inline question for an ambiguous "1.500". Enter submits.
 */
export function createAnswerInput(options: AnswerInputOptions) {
  const { spec } = options;
  let dot: DotMeaning | undefined;
  const value = h('input', {
    id: 'answer-value',
    type: 'text',
    inputmode: 'decimal',
    autocomplete: 'off',
    'aria-describedby': 'answer-preview',
  });
  const unit = h('select', { id: 'answer-unit' }, [
    h('option', { value: '' }, [t('answer.unitNone')]),
    ...options.units.map((u) => h('option', { value: u }, [u])),
  ]);
  const delta = spec.requireUncertainty
    ? h('input', { id: 'answer-delta', type: 'text', inputmode: 'decimal', autocomplete: 'off' })
    : null;
  const preview = h('p', { id: 'answer-preview', class: 'answer-preview', 'aria-live': 'polite' });
  const ambiguity = h('div', { class: 'answer-ambiguity' });
  const submit = h('button', { type: 'submit', class: 'button-primary' }, [options.submitLabel]);

  const raw = () => {
    const text = value.value.trim();
    const suffix = HAS_UNIT.test(text) ? '' : unit.value;
    const body = delta ? `(${text} ± ${delta.value.trim()})` : text;
    return `${body} ${suffix}`.trim();
  };

  const parse = (meaning = dot) =>
    parseMeasurement(raw(), {
      trailingZeros: options.trailingZeros,
      quantity: QUANTITIES.has(spec.quantity) ? (spec.quantity as Quantity) : undefined,
      dot: meaning,
    });

  function describe(answer: ParsedMeasurement): string {
    const symbol = answer.unit?.symbol ?? '';
    const shown = answer.uncertainty
      ? `(${formatDec(answer.value)} ± ${formatDec(answer.uncertainty)}) ${symbol}`.trim()
      : formatQuantity(answer.value, symbol);
    const warnings = answer.warnings.map((w) => tk(`answer.warning.${w}`));
    return [t('answer.preview', { value: shown, sigFigs: answer.sigFigs }), ...warnings].join(' ');
  }

  function update(): void {
    ambiguity.replaceChildren();
    if (!value.value.trim()) {
      preview.textContent = '';
      return;
    }
    const result = parse();
    if (result.ok) {
      preview.textContent = describe(result.value);
      return;
    }
    preview.textContent = tk(`answer.error.${result.error}`, { unit: result.unitText ?? '' });
    if (result.error === 'ambiguous-dot') {
      const choices = (['decimal', 'thousands'] as const).map((meaning) => {
        const parsed = parse(meaning);
        const label = parsed.ok ? formatDec(parsed.value.value) : meaning;
        const button = h('button', { type: 'button' }, [label]);
        button.addEventListener('click', () => {
          dot = meaning;
          update();
          value.focus();
        });
        return { label, button };
      });
      ambiguity.append(
        h('p', {}, [
          t('answer.ambiguous', { decimal: choices[0]!.label, thousands: choices[1]!.label }),
        ]),
        ...choices.map((c) => c.button),
      );
    }
  }

  value.addEventListener('input', () => {
    dot = undefined;
    update();
  });
  unit.addEventListener('change', update);
  delta?.addEventListener('input', update);

  const form = h('form', { class: 'answer-form', novalidate: true }, [
    h('div', { class: 'answer-row' }, [
      h('div', { class: 'field' }, [
        h('label', { for: 'answer-value' }, [t('answer.label')]),
        value,
      ]),
      delta &&
        h('div', { class: 'field' }, [
          h('label', { for: 'answer-delta' }, [t('answer.uncertainty')]),
          delta,
        ]),
      options.units.length > 0 &&
        h('div', { class: 'field field-unit' }, [
          h('label', { for: 'answer-unit' }, [t('answer.unit')]),
          unit,
        ]),
    ]),
    preview,
    ambiguity,
    submit,
  ]);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const result = parse();
    if (!result.ok) {
      update();
      value.focus();
      return;
    }
    options.onSubmit(result.value, raw());
  });

  return {
    element: form,
    focus: () => value.focus(),
    setDisabled(disabled: boolean): void {
      for (const control of [value, unit, delta, submit]) if (control) control.disabled = disabled;
    },
  };
}
