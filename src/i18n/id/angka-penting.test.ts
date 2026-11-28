import { describe, expect, it } from 'vitest';
import { generateLessonQuestion } from '../../learn/generators';
import { LESSON_IDS, type QuizContext } from '../../learn/types';
import { registerStrings, tk } from '../id';
import { angkaPenting } from './angka-penting';
import indexSource from '../../learn/index.ts?raw';
import quizSource from '../../learn/quiz.ts?raw';
import widgetsSource from '../../learn/widgets.ts?raw';
import visualSource from '../../learn/widgets-visual.ts?raw';

registerStrings('ap', angkaPenting);
const missing = (key: string) => tk(key) === key;

const CTX: QuizContext = {
  roundingMode: 'half-even',
  acceptBothRoundings: true,
  trailingZeros: 'not-significant',
  analogRule: 'half-lc',
  deltaSigFigs: 1,
};

describe('Angka Penting strings', () => {
  it('every key produced by the generators exists', () => {
    const keys = new Set<string>();
    for (const lesson of LESSON_IDS) {
      for (let seed = 1; seed <= 200; seed++) {
        const q = generateLessonQuestion(lesson, seed, CTX);
        keys.add(q.promptKey);
        if (q.kind === 'value') q.explanation.forEach((s) => keys.add(s.textKey));
        else [...q.options, q.explanationKey].forEach((k) => keys.add(k));
      }
    }
    expect([...keys].filter(missing)).toEqual([]);
  });

  it('every literal "ap." key in the module source exists', () => {
    const files = [indexSource, quizSource, widgetsSource, visualSource];
    const literal = files.flatMap((source) =>
      [...source.matchAll(/'(ap\.[\w.-]+)'/g)].map((m) => m[1]!),
    );
    // Keys completed at runtime end with "." and are covered by the generator test.
    expect(literal.filter((key) => !key.endsWith('.') && missing(key))).toEqual([]);
    for (const id of LESSON_IDS) expect(missing(`ap.lessons.${id}.title`)).toBe(false);
  });
});
