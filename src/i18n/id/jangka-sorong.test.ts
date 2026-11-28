import { describe, expect, it } from 'vitest';
import { DEFAULT_APP_CONFIG } from '../../app/config';
import { CALIPER_RULES } from '../../core/check/rules/jangka-sorong';
import { generateCaliperQuestion } from '../../core/questions/jangka-sorong';
import { DEFAULT_CONFIG, toOptions } from '../../tools/jangka-sorong/options';
import { LEARN_SCRIPT } from '../../tools/jangka-sorong/learn-script';
import { registerStrings, tk } from '../id';
import { jangkaSorong } from './jangka-sorong';

registerStrings('js', jangkaSorong);
const missing = (key: string) => tk(key) === key;

describe('jangka sorong strings', () => {
  it('every key produced by questions, hints and explanations exists', () => {
    const keys = new Set<string>();
    for (const variant of DEFAULT_CONFIG.variants) {
      const options = toOptions(DEFAULT_CONFIG, DEFAULT_APP_CONFIG, variant.id, true);
      for (let seed = 1; seed <= 300; seed++) {
        const q = generateCaliperQuestion(seed, options);
        keys.add(q.promptKey);
        q.hints?.forEach((hint) => keys.add(hint.key));
        q.explanation?.forEach((step) => keys.add(step.textKey));
      }
    }
    expect([...keys].filter(missing)).toEqual([]);
  });

  it('every rule, learn step, part, variant and procedure key exists', () => {
    const keys = [
      ...CALIPER_RULES.map((rule) => rule.messageKey),
      ...LEARN_SCRIPT.map((step) => step.textKey),
      ...LEARN_SCRIPT.flatMap((step) => step.highlight ?? []).map((key) => `js.part.${key}`),
      ...DEFAULT_CONFIG.variants.map((v) => `js.variant.${v.id}`),
      'js.procedure.zeroChecked',
      'js.procedure.zeroNotChecked',
      'js.toast.locked',
    ];
    expect(keys.filter(missing)).toEqual([]);
  });
});
