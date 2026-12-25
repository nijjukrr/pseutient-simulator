import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import {
  completeSubTask,
  createStageState,
  getActiveHint,
  getOverallProgressPercent,
  getStageProgressPercent,
  isStageComplete,
  isStageUnlocked,
  resetStageState,
} from '../sim/shared/stageEngine';
import { disposeObjectTree } from '../sim/shared/sceneShell';
import type { SimStageDef } from '../sim/shared/types';

const SAMPLE_STAGES: SimStageDef[] = [
  {
    id: 's1',
    order: 1,
    title: 'Prepare',
    goal: 'Prepare the field',
    teachingNote: 'Preparation avoids complications.',
    subTasks: [
      { id: 't1', label: 'Sub-task 1', hint: 'Do t1 first' },
      { id: 't2', label: 'Sub-task 2', hint: 'Now do t2' },
    ],
  },
  {
    id: 's2',
    order: 2,
    title: 'Execute',
    goal: 'Perform primary step',
    teachingNote: 'Proceed carefully.',
    subTasks: [{ id: 't3', label: 'Sub-task 3', hint: 'Do t3' }],
  },
  {
    id: 's3',
    order: 3,
    title: 'Verify',
    goal: 'Confirm result',
    teachingNote: 'Verify patency.',
    subTasks: [{ id: 't4', label: 'Sub-task 4' }],
  },
];

describe('shared stageEngine (positive, negative, boundary)', () => {
  it('unlocks only the first stage initially and computes 0% progress', () => {
    const state = createStageState(SAMPLE_STAGES, 1000);
    expect(state.activeStageId).toBe('s1');
    expect(isStageUnlocked(state, 's1')).toBe(true);
    expect(isStageUnlocked(state, 's2')).toBe(false);
    expect(isStageUnlocked(state, 's3')).toBe(false);
    expect(state.allComplete).toBe(false);
    expect(getOverallProgressPercent(SAMPLE_STAGES, state)).toBe(0);
    expect(getActiveHint(SAMPLE_STAGES, state)).toBe('Do t1 first');
  });

  it('latches sub-tasks, advances stages, records timestamps, and reaches allComplete', () => {
    let state = createStageState(SAMPLE_STAGES, 1000);
    state = completeSubTask(SAMPLE_STAGES, state, 's1', 't1', 2000);
    expect(getStageProgressPercent(SAMPLE_STAGES[0], state)).toBe(50);
    expect(isStageComplete(state, 's1')).toBe(false);
    expect(isStageUnlocked(state, 's2')).toBe(false);
    expect(getActiveHint(SAMPLE_STAGES, state)).toBe('Now do t2');

    state = completeSubTask(SAMPLE_STAGES, state, 's1', 't2', 3500);
    expect(isStageComplete(state, 's1')).toBe(true);
    expect(state.stages.s1.completedAtMs).toBe(3500);
    expect(isStageUnlocked(state, 's2')).toBe(true);
    expect(state.activeStageId).toBe('s2');

    state = completeSubTask(SAMPLE_STAGES, state, 's2', 't3', 5000);
    state = completeSubTask(SAMPLE_STAGES, state, 's3', 't4', 7000);
    expect(state.allComplete).toBe(true);
    expect(state.activeStageId).toBeNull();
    expect(state.completedAtMs).toBe(7000);
    expect(getOverallProgressPercent(SAMPLE_STAGES, state)).toBe(100);
    expect(getActiveHint(SAMPLE_STAGES, state)).toBeNull();
  });

  it('ignores locked stages, unknown IDs, and duplicate completions (idempotent)', () => {
    const initial = createStageState(SAMPLE_STAGES, 100);
    // Locked stage
    expect(completeSubTask(SAMPLE_STAGES, initial, 's2', 't3', 200)).toBe(initial);
    // Unknown stage
    expect(completeSubTask(SAMPLE_STAGES, initial, 'missing', 't1', 200)).toBe(initial);
    // Unknown sub-task
    expect(completeSubTask(SAMPLE_STAGES, initial, 's1', 'missing', 200)).toBe(initial);

    // Duplicate completion is a no-op
    const once = completeSubTask(SAMPLE_STAGES, initial, 's1', 't1', 250);
    expect(completeSubTask(SAMPLE_STAGES, once, 's1', 't1', 999)).toBe(once);
    expect(once.stages.s1.subTasks.t1.completedAtMs).toBe(250);
  });

  it('resets progress cleanly and handles empty stage boundaries', () => {
    let state = createStageState(SAMPLE_STAGES, 0);
    state = completeSubTask(SAMPLE_STAGES, state, 's1', 't1', 100);
    const reset = resetStageState(SAMPLE_STAGES, 500);
    expect(reset.startedAtMs).toBe(500);
    expect(getOverallProgressPercent(SAMPLE_STAGES, reset)).toBe(0);
    expect(isStageUnlocked(reset, 's1')).toBe(true);
    expect(isStageUnlocked(reset, 's2')).toBe(false);

    // Empty stage array boundary
    const empty = createStageState([], 0);
    expect(empty.activeStageId).toBeNull();
    expect(empty.allComplete).toBe(false);
    expect(getOverallProgressPercent([], empty)).toBe(0);
  });

  it('supports explicit non-linear prerequisite graphs', () => {
    const defs: SimStageDef[] = [
      { id: 'a', order: 1, title: 'A', goal: 'A', teachingNote: '', subTasks: [{ id: 'a1', label: 'A1' }] },
      { id: 'b', order: 2, title: 'B', goal: 'B', teachingNote: '', requires: [], subTasks: [{ id: 'b1', label: 'B1' }] },
      { id: 'c', order: 3, title: 'C', goal: 'C', teachingNote: '', requires: ['a', 'b'], subTasks: [{ id: 'c1', label: 'C1' }] },
    ];
    let st = createStageState(defs, 0);
    expect(isStageUnlocked(st, 'a')).toBe(true);
    expect(isStageUnlocked(st, 'b')).toBe(true);
    expect(isStageUnlocked(st, 'c')).toBe(false);
    st = completeSubTask(defs, st, 'a', 'a1', 10);
    expect(isStageUnlocked(st, 'c')).toBe(false);
    st = completeSubTask(defs, st, 'b', 'b1', 20);
    expect(isStageUnlocked(st, 'c')).toBe(true);
  });
});

describe('sceneShell resource disposal', () => {
  it('disposes geometry, material, and texture resources recursively', () => {
    const group = new THREE.Group();
    const geom = new THREE.BoxGeometry(1, 1, 1);
    const tex = new THREE.Texture();
    const mat = new THREE.MeshStandardMaterial({ map: tex });
    const mesh = new THREE.Mesh(geom, mat);
    group.add(mesh);

    const geomSpy = vi.spyOn(geom, 'dispose');
    const matSpy = vi.spyOn(mat, 'dispose');
    const texSpy = vi.spyOn(tex, 'dispose');

    disposeObjectTree(group);

    expect(geomSpy).toHaveBeenCalledTimes(1);
    expect(matSpy).toHaveBeenCalledTimes(1);
    expect(texSpy).toHaveBeenCalledTimes(1);
  });
});
