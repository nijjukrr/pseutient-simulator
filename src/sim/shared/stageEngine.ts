/**
 * Pure finite-state stage progression engine with latching sub-tasks.
 *
 * Zero DOM and zero Three.js dependencies so every simulator module can reuse
 * and unit-test its stage graph deterministically.
 */

import type { SimStageDef, SimStageProgress, SimStageState, SimSubTaskProgress } from './types';

function sortStages(defs: readonly SimStageDef[]): SimStageDef[] {
  return [...defs].sort((a, b) => a.order - b.order);
}

function defaultRequires(sorted: readonly SimStageDef[], index: number, def: SimStageDef): string[] {
  if (def.requires !== undefined) return def.requires;
  return index === 0 ? [] : [sorted[index - 1].id];
}

function recomputeGraph(
  sorted: readonly SimStageDef[],
  prevStages: Record<string, SimStageProgress>,
  nowMs: number,
  startedAtMs: number
): SimStageState {
  const nextStages: Record<string, SimStageProgress> = {};

  // First pass: determine per-stage completion from latching sub-tasks.
  for (const def of sorted) {
    const prev = prevStages[def.id];
    const subTasks: Record<string, SimSubTaskProgress> = {};
    for (const st of def.subTasks) {
      const prevSt = prev?.subTasks[st.id];
      subTasks[st.id] = prevSt
        ? { ...prevSt }
        : { id: st.id, completed: false };
    }
    const completed =
      def.subTasks.length > 0
        ? def.subTasks.every((st) => subTasks[st.id].completed)
        : Boolean(prev?.completed);

    nextStages[def.id] = {
      id: def.id,
      unlocked: false,
      completed,
      completedAtMs: completed ? (prev?.completedAtMs ?? nowMs) : undefined,
      subTasks,
    };
  }

  // Second pass: determine unlock status based on prerequisites.
  for (let i = 0; i < sorted.length; i++) {
    const def = sorted[i];
    const prereqs = defaultRequires(sorted, i, def);
    const unlocked = prereqs.every((reqId) => Boolean(nextStages[reqId]?.completed));
    nextStages[def.id].unlocked = unlocked;
  }

  const allComplete =
    sorted.length > 0 && sorted.every((def) => nextStages[def.id].completed);

  const firstIncompleteUnlocked =
    sorted.find((def) => nextStages[def.id].unlocked && !nextStages[def.id].completed) ?? null;

  return {
    activeStageId: firstIncompleteUnlocked?.id ?? null,
    startedAtMs,
    stages: nextStages,
    allComplete,
    completedAtMs: allComplete ? nowMs : undefined,
  };
}

/** Create initial stage state with stage 0 (or prerequisite-free stages) unlocked. */
export function createStageState(defs: readonly SimStageDef[], startedAtMs = 0): SimStageState {
  const sorted = sortStages(defs);
  const empty: Record<string, SimStageProgress> = {};
  for (const def of sorted) {
    const subTasks: Record<string, SimSubTaskProgress> = {};
    for (const st of def.subTasks) {
      subTasks[st.id] = { id: st.id, completed: false };
    }
    empty[def.id] = {
      id: def.id,
      unlocked: false,
      completed: false,
      subTasks,
    };
  }
  return recomputeGraph(sorted, empty, startedAtMs, startedAtMs);
}

/**
 * Latch a sub-task as completed (never un-latches once completed).
 * Returns the original state reference if the stage/sub-task is unknown, locked,
 * or already completed.
 */
export function completeSubTask(
  defs: readonly SimStageDef[],
  state: SimStageState,
  stageId: string,
  subTaskId: string,
  nowMs: number
): SimStageState {
  const stage = state.stages[stageId];
  if (!stage || !stage.unlocked) return state;

  const subTask = stage.subTasks[subTaskId];
  if (!subTask || subTask.completed) return state;

  const sorted = sortStages(defs);
  const nextStages: Record<string, SimStageProgress> = {
    ...state.stages,
    [stageId]: {
      ...stage,
      subTasks: {
        ...stage.subTasks,
        [subTaskId]: { id: subTaskId, completed: true, completedAtMs: nowMs },
      },
    },
  };

  return recomputeGraph(sorted, nextStages, nowMs, state.startedAtMs);
}

/** Reset all stage progress back to the starting state. */
export function resetStageState(defs: readonly SimStageDef[], startedAtMs = 0): SimStageState {
  return createStageState(defs, startedAtMs);
}

/** Check whether a specific stage is unlocked. */
export function isStageUnlocked(state: SimStageState, stageId: string): boolean {
  return Boolean(state.stages[stageId]?.unlocked);
}

/** Check whether a specific stage is complete. */
export function isStageComplete(state: SimStageState, stageId: string): boolean {
  return Boolean(state.stages[stageId]?.completed);
}

/** Compute overall completion percentage [0..100] across all sub-tasks. */
export function getOverallProgressPercent(
  defs: readonly SimStageDef[],
  state: SimStageState
): number {
  let total = 0;
  let done = 0;
  for (const def of defs) {
    const stage = state.stages[def.id];
    for (const st of def.subTasks) {
      total++;
      if (stage?.subTasks[st.id]?.completed) done++;
    }
  }
  if (total === 0) return 0;
  return Math.round((done / total) * 100);
}

/** Compute completion percentage [0..100] for a single stage. */
export function getStageProgressPercent(def: SimStageDef, state: SimStageState): number {
  if (def.subTasks.length === 0) return state.stages[def.id]?.completed ? 100 : 0;
  const stage = state.stages[def.id];
  const done = def.subTasks.filter((st) => stage?.subTasks[st.id]?.completed).length;
  return Math.round((done / def.subTasks.length) * 100);
}

/** Get the first incomplete sub-task hint for the currently active stage. */
export function getActiveHint(
  defs: readonly SimStageDef[],
  state: SimStageState
): string | null {
  if (!state.activeStageId) return null;
  const def = defs.find((d) => d.id === state.activeStageId);
  if (!def) return null;
  const stage = state.stages[def.id];
  const nextSub = def.subTasks.find((st) => !stage?.subTasks[st.id]?.completed);
  return nextSub?.hint ?? def.goal;
}
