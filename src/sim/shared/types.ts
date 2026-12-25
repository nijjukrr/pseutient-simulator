/**
 * Shared simulation contracts used across the three independent surgical simulators.
 *
 * Intentionally minimal: module-specific physics, instruments, anatomy, vitals,
 * and evaluation logic remain inside each module's own directory.
 */

export type SimModuleId = 'dissection' | 'heart' | 'aneurysm';

export type SimFeedbackLevel = 'info' | 'ok' | 'warn' | 'danger';

export interface SimFeedbackMessage {
  id: string;
  level: SimFeedbackLevel;
  text: string;
  timestampMs: number;
}

export interface SimSubTaskDef {
  id: string;
  label: string;
  /** Optional hint surfaced in the mentor panel while this sub-task is incomplete. */
  hint?: string;
}

export interface SimStageDef {
  id: string;
  order: number;
  title: string;
  goal: string;
  teachingNote: string;
  subTasks: SimSubTaskDef[];
  /** Optional prerequisite stage IDs that must be complete before this stage unlocks. */
  requires?: string[];
}

export interface SimSubTaskProgress {
  id: string;
  completed: boolean;
  completedAtMs?: number;
}

export interface SimStageProgress {
  id: string;
  unlocked: boolean;
  completed: boolean;
  completedAtMs?: number;
  subTasks: Record<string, SimSubTaskProgress>;
}

export interface SimStageState {
  activeStageId: string | null;
  startedAtMs: number;
  stages: Record<string, SimStageProgress>;
  allComplete: boolean;
  /** Total elapsed milliseconds at the time of completion (if allComplete is true). */
  completedAtMs?: number;
}

export interface SimToolMeta {
  id: string;
  label: string;
  shortcut?: string;
  purpose: string;
}

export type SimDebriefStatus = 'ok' | 'warn' | 'bad';

export interface SimDebriefItem {
  id: string;
  label: string;
  value: string;
  status: SimDebriefStatus;
  note: string;
}

export interface SimDebriefSummary {
  moduleId: SimModuleId;
  score: number;
  grade: 'Excellent' | 'Good' | 'Acceptable' | 'Needs work' | 'Incomplete';
  headline: string;
  items: SimDebriefItem[];
}
