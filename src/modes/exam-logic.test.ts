import { describe, expect, it } from 'vitest';
import type { QuestionRecord } from '../app/records';
import { examScore, formatClock, questionSeed, remainingSeconds } from './exam-logic';

const record = (score: number): QuestionRecord => ({
  seed: 1,
  prompt: '',
  answer: '',
  expected: '',
  score,
  correct: score === 100,
  skipped: false,
  diagnoses: [],
});

describe('exam logic', () => {
  it('derives distinct, stable question seeds', () => {
    const seeds = Array.from({ length: 10 }, (_, i) => questionSeed(12345, i));
    expect(new Set(seeds).size).toBe(10);
    expect(questionSeed(12345, 3)).toBe(seeds[3]);
    expect(seeds.every((s) => Number.isInteger(s) && s >= 0 && s < 2 ** 32)).toBe(true);
  });

  it('counts time down from the start, also while away, and allows no limit', () => {
    const start = 1_000_000;
    expect(remainingSeconds(start, 20, start)).toBe(1200);
    expect(remainingSeconds(start, 20, start + 61_500)).toBe(1139);
    expect(remainingSeconds(start, 20, start + 30 * 60_000)).toBe(0);
    expect(remainingSeconds(start, 0, start + 1e9)).toBe(Infinity);
  });

  it('scores over all questions, unanswered as 0', () => {
    expect(examScore([record(100), record(50)], 4)).toBe(38);
    expect(examScore([], 10)).toBe(0);
  });

  it('formats a clock', () => {
    expect(formatClock(1139)).toBe('18:59');
    expect(formatClock(5)).toBe('00:05');
  });
});
