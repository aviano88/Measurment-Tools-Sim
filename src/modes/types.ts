import type { AppConfig } from '../app/config';
import type { EventBus } from '../app/events';
import type { ExamSession, HistoryEntry, ToolProgress } from '../app/records';
import type { Settings } from '../app/storage';
import type { ToolId } from '../core/tool-ids';
import type { Stage } from '../scene/stage';
import type { QuestionContext, ToolEvents, ToolInstance, ToolModule } from '../tools/types';
import type { Highlighter } from './highlight';

/** Persistence the mode controllers need; backed by the app store. */
export interface ProgressApi {
  progress(toolId: string): ToolProgress;
  updateProgress(toolId: string, patch: Partial<ToolProgress>): void;
  addHistory(entry: HistoryEntry): void;
  examSession(toolId: string): ExamSession | null;
  setExamSession(toolId: string, session: ExamSession | null): void;
  /** Best mini-quiz score of an Angka Penting lesson, or null if never taken. */
  lessonScore(lessonId: string): number | null;
  setLessonScore(lessonId: string, score: number): void;
}

/** What every mode controller (Belajar, Latihan, Ujian) receives (SPEC §8). */
export interface ModeContext {
  toolId: ToolId;
  module: ToolModule;
  tool: ToolInstance;
  stage: Stage;
  events: EventBus<ToolEvents>;
  app: AppConfig;
  settings: Settings;
  /** Question context for the current variant; contactAssist per mode. */
  questionContext(contactAssist: boolean): QuestionContext;
  /** Mode panel (left) and question/feedback panel (right). */
  left: HTMLElement;
  right: HTMLElement;
  progress: ProgressApi;
  highlight: Highlighter;
  goToPreset(id: string): void;
  setLoupe(on: boolean): void;
}

export interface ModeController {
  dispose(): void;
}

/** Seeds for practice questions; exams derive theirs from one exam seed. */
export const randomSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0] ?? 1;
