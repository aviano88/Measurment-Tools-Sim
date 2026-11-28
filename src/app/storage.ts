import {
  type ExamSession,
  type HistoryEntry,
  parseExamSessions,
  parseHistory,
  parseLessons,
  parseProgress,
  type ToolProgress,
} from './records';
import { mergeValidated, oneOf, range } from './validate';

export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'sau:data';
const BACKUP_KEY = `${STORAGE_KEY}:backup`;
export const MAX_NAME_LENGTH = 100;

export interface Trainee {
  name: string;
  participantNo: string;
  group: string;
}

export interface Settings {
  quality: 'auto' | 'low' | 'medium' | 'high';
  /** Result of the automatic frame-rate sample ('' = not sampled yet). */
  detectedQuality: '' | 'low' | 'medium' | 'high';
  soundOn: boolean;
  volume: number;
  reduceMotion: boolean;
  theme: 'light' | 'dark';
  loupePlacement: 'corner' | 'pointer';
  loupeView: 'perpendicular' | 'camera';
}

export interface StoredData {
  schemaVersion: typeof SCHEMA_VERSION;
  trainee: Trainee | null;
  settings: Settings;
  /** Per tool id (and 'angka-penting'). */
  progress: Record<string, ToolProgress>;
  history: HistoryEntry[];
  /** Exams in progress, per tool id. */
  examSessions: Record<string, ExamSession>;
  /** Best mini-quiz score per Angka Penting lesson. */
  lessons: Record<string, number>;
}

export const DEFAULT_SETTINGS: Settings = {
  quality: 'auto',
  detectedQuality: '',
  soundOn: true,
  volume: 0.3,
  reduceMotion: false,
  theme: 'light',
  loupePlacement: 'corner',
  loupeView: 'perpendicular',
};

const SETTINGS_RULES = {
  quality: oneOf('auto', 'low', 'medium', 'high'),
  detectedQuality: oneOf('', 'low', 'medium', 'high'),
  volume: range(0, 1),
  theme: oneOf('light', 'dark'),
  loupePlacement: oneOf('corner', 'pointer'),
  loupeView: oneOf('perpendicular', 'camera'),
};

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

export const defaultData = (): StoredData => ({
  schemaVersion: SCHEMA_VERSION,
  trainee: null,
  settings: { ...DEFAULT_SETTINGS },
  progress: {},
  history: [],
  examSessions: {},
  lessons: {},
});

/**
 * Reads app data (SPEC §17.1). Data that cannot be read, or that has another schema version, is
 * copied to a backup key before starting fresh, so it is never silently overwritten.
 */
export function loadData(storage: KeyValueStorage | undefined): StoredData {
  let raw: string | null;
  try {
    raw = storage?.getItem(STORAGE_KEY) ?? null;
  } catch {
    return defaultData();
  }
  if (raw === null) return defaultData();

  const data = parseData(raw);
  if (data) return data;
  // ponytail: no migrations yet; when SCHEMA_VERSION becomes 2, migrate v1 here instead of backing up.
  try {
    storage?.setItem(BACKUP_KEY, raw);
  } catch {
    // Backup is best effort; the original stays under STORAGE_KEY until the next successful save.
  }
  return defaultData();
}

/** Returns false when the browser refuses to store (quota exceeded or storage blocked). */
export function saveData(storage: KeyValueStorage | undefined, data: StoredData): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

function parseData(raw: string): StoredData | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) return null;
  const record = parsed as Record<string, unknown>;
  if (record.schemaVersion !== SCHEMA_VERSION) return null;
  return {
    schemaVersion: SCHEMA_VERSION,
    trainee: parseTrainee(record.trainee),
    settings: mergeValidated(DEFAULT_SETTINGS, record.settings, STORAGE_KEY, SETTINGS_RULES).value,
    // Added after v1 shipped; missing keys simply start empty.
    progress: parseProgress(record.progress),
    history: parseHistory(record.history),
    examSessions: parseExamSessions(record.examSessions),
    lessons: parseLessons(record.lessons),
  };
}

function parseTrainee(value: unknown): Trainee | null {
  if (typeof value !== 'object' || value === null) return null;
  const { name, participantNo, group } = value as Record<string, unknown>;
  if (typeof name !== 'string') return null;
  const trainee = {
    name: name.trim().slice(0, MAX_NAME_LENGTH),
    participantNo: typeof participantNo === 'string' ? participantNo.trim() : '',
    group: typeof group === 'string' ? group.trim() : '',
  };
  return trainee.name ? trainee : null;
}
