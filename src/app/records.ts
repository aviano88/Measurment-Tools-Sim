import { mergeValidated } from './validate';

/** Progress, history and exam sessions kept in localStorage (SPEC §8.2, §8.3, §17.1). */

export interface ToolProgress {
  learnDone: boolean;
  practiceAnswered: number;
  practiceCorrect: number;
  bestStreak: number;
  examsTaken: number;
  examsPassed: number;
  bestExamScore: number;
}

/** One answered (or skipped) question; texts are stored already translated. */
export interface QuestionRecord {
  seed: number;
  prompt: string;
  answer: string;
  expected: string;
  score: number;
  correct: boolean;
  skipped: boolean;
  diagnoses: string[];
}

export interface HistoryEntry {
  id: string;
  toolId: string;
  mode: 'latihan' | 'ujian';
  variantId: string;
  startedAt: number;
  durationSec: number;
  answered: number;
  correct: number;
  /** Exam score 0..100; -1 for practice sessions. */
  score: number;
  passed: boolean;
  safetyViolations: number;
  questions: QuestionRecord[];
}

/** An exam in progress; resumable after leaving the page, the clock keeps running (SPEC §8.3). */
export interface ExamSession {
  toolId: string;
  variantId: string;
  seed: number;
  startedAt: number;
  timeLimitMin: number;
  questionCount: number;
  records: QuestionRecord[];
}

export const MAX_HISTORY = 200;

export const DEFAULT_PROGRESS: ToolProgress = {
  learnDone: false,
  practiceAnswered: 0,
  practiceCorrect: 0,
  bestStreak: 0,
  examsTaken: 0,
  examsPassed: 0,
  bestExamScore: 0,
};

const DEFAULT_RECORD: QuestionRecord = {
  seed: 0,
  prompt: '',
  answer: '',
  expected: '',
  score: 0,
  correct: false,
  skipped: false,
  diagnoses: [],
};

const DEFAULT_ENTRY: HistoryEntry = {
  id: '',
  toolId: '',
  mode: 'latihan',
  variantId: '',
  startedAt: 0,
  durationSec: 0,
  answered: 0,
  correct: 0,
  score: -1,
  passed: false,
  safetyViolations: 0,
  questions: [],
};

const DEFAULT_SESSION: ExamSession = {
  toolId: '',
  variantId: '',
  seed: 0,
  startedAt: 0,
  timeLimitMin: 0,
  questionCount: 0,
  records: [],
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Stored data is user-editable: repair item by item and drop what cannot be repaired. */
const repair = <T>(defaults: T, value: unknown): T =>
  mergeValidated(defaults, value, 'localStorage').value;

function parseRecords(value: unknown): QuestionRecord[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).map((item) => {
    const record = repair(DEFAULT_RECORD, item);
    return { ...record, diagnoses: record.diagnoses.filter((d) => typeof d === 'string') };
  });
}

export function parseProgress(value: unknown): Record<string, ToolProgress> {
  if (!isRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value).map(([id, p]) => [id, repair(DEFAULT_PROGRESS, p)]),
  );
}

export function parseHistory(value: unknown): HistoryEntry[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .map((item) => {
      const entry = repair(DEFAULT_ENTRY, item);
      return {
        ...entry,
        mode: entry.mode === 'ujian' ? 'ujian' : 'latihan',
        questions: parseRecords(item.questions),
      } as HistoryEntry;
    })
    .filter((entry) => entry.id && entry.toolId)
    .slice(-MAX_HISTORY);
}

export function parseExamSessions(value: unknown): Record<string, ExamSession> {
  if (!isRecord(value)) return {};
  const sessions: Record<string, ExamSession> = {};
  for (const [id, item] of Object.entries(value)) {
    if (!isRecord(item)) continue;
    const session = { ...repair(DEFAULT_SESSION, item), records: parseRecords(item.records) };
    if (session.questionCount > 0) sessions[id] = session;
  }
  return sessions;
}

/** Best mini-quiz score (0..100) per Angka Penting lesson id. */
export function parseLessons(value: unknown): Record<string, number> {
  if (!isRecord(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, number] =>
        typeof entry[1] === 'number' && entry[1] >= 0 && entry[1] <= 100,
    ),
  );
}
