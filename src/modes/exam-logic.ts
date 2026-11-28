import type { QuestionRecord } from '../app/records';

/** Pure exam helpers (SPEC §8.3, §7.10). */

/** Seed of question i, derived from the exam seed so the same exam can be rebuilt anywhere. */
export const questionSeed = (examSeed: number, index: number): number =>
  (examSeed + Math.imul(index + 1, 0x9e3779b9)) >>> 0;

/** Seconds left; Infinity without a time limit. Time keeps running while the page is closed. */
export function remainingSeconds(startedAt: number, limitMin: number, now: number): number {
  if (limitMin <= 0) return Infinity;
  return Math.max(0, Math.ceil((startedAt + limitMin * 60_000 - now) / 1000));
}

/** Mean over all questions; unanswered ones count as 0. */
export function examScore(records: QuestionRecord[], questionCount: number): number {
  if (questionCount <= 0) return 0;
  const total = records.reduce((sum, record) => sum + record.score, 0);
  return Math.round(total / questionCount);
}

export const formatClock = (seconds: number): string => {
  const whole = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(whole / 60)).padStart(2, '0')}:${String(whole % 60).padStart(2, '0')}`;
};
