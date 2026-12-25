/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ABDOMINAL_ATLAS_MESHES } from '../sim/dissection/abdominalConfig';
import {
  applyToolToTissuePlane,
  createInitialDissectionState,
  recordStructureSelection,
  revealNextLayer,
  setOuterFadeOpacity,
  toggleLayerVisibility,
} from '../sim/dissection/dissectionEngine';

function readGlbMeshNames(fileId: string): Set<string> {
  const buf = readFileSync(`public/models/atlas/${fileId}.glb`);
  expect(buf.toString('utf8', 0, 4)).toBe('glTF');
  const len = buf.readUInt32LE(12);
  const doc = JSON.parse(buf.toString('utf8', 20, 20 + len));
  return new Set(
    (doc.nodes as { name: string; mesh?: number }[])
      .filter((n) => n.mesh !== undefined)
      .map((n) => n.name)
  );
}

describe('M2 abdominal wall dissection assets', () => {
  it('verifies every configured abdominal atlas mesh exists in the bundled GLB files', () => {
    for (const [fileId, spec] of Object.entries(ABDOMINAL_ATLAS_MESHES)) {
      const actual = readGlbMeshNames(fileId);
      for (const name of spec.names) {
        expect(actual.has(name), `Missing mesh "${name}" in ${fileId}.glb`).toBe(true);
      }
    }
  });
});

describe('M2 pure dissection engine', () => {
  it('enforces progressive layer-reveal order and blocks invalid tool actions', () => {
    let st = createInitialDissectionState();
    expect(st.incisionDepth).toBe(0);

    // Retractor cannot retract intact skin
    st = applyToolToTissuePlane({ ...st, activeTool: 'retractor' }, 'skin');
    expect(st.incisionDepth).toBe(0);
    expect(st.aperture).toBe(0);
    expect(st.lastFeedback?.level).toBe('warn');

    // Scissors cannot cut intact skin
    st = applyToolToTissuePlane({ ...st, activeTool: 'scissors' }, 'skin');
    expect(st.incisionDepth).toBe(0);
    expect(st.lastFeedback?.level).toBe('warn');

    // Scalpel opens skin -> fat -> fascia
    st = applyToolToTissuePlane({ ...st, activeTool: 'scalpel' }, 'skin');
    expect(st.incisionDepth).toBe(1);
    st = applyToolToTissuePlane({ ...st, activeTool: 'scissors' }, 'subcutaneous');
    expect(st.incisionDepth).toBe(2);
    st = applyToolToTissuePlane({ ...st, activeTool: 'scalpel' }, 'fascia');
    expect(st.incisionDepth).toBe(3);

    // Cutting tools blocked on deep organs, vessels, nerves
    const beforeOrgan = st.incisionDepth;
    const blocked = applyToolToTissuePlane({ ...st, activeTool: 'scalpel' }, 'organs');
    expect(blocked.incisionDepth).toBe(beforeOrgan);
    expect(blocked.lastFeedback?.level).toBe('warn');

    // Retractor widens opening and clamps at 1.0
    st = applyToolToTissuePlane({ ...st, activeTool: 'retractor' }, 'skin');
    st = applyToolToTissuePlane(st, 'skin');
    st = applyToolToTissuePlane(st, 'skin');
    expect(st.aperture).toBe(1);
  });

  it('identifies muscles and deep structures without cutting and toggles layers independently', () => {
    let st = createInitialDissectionState();
    st = recordStructureSelection(st, 'Rectus abdominis muscle.l', 'muscles');
    expect(st.identifiedMuscles).toContain('Rectus abdominis muscle.l');
    expect(st.selectedMeshName).toBe('Rectus abdominis muscle.l');

    st = recordStructureSelection(st, 'Liver', 'organs');
    expect(st.identifiedDeep).toContain('Liver');

    const toggled = toggleLayerVisibility(st, 'muscles');
    expect(toggled.layerVisible.muscles).toBe(false);
    expect(toggled.layerVisible.skin).toBe(true);
    expect(toggled.layerVisible.organs).toBe(true);

    expect(setOuterFadeOpacity(st, 0.01).outerFadeOpacity).toBe(0.15);
    expect(setOuterFadeOpacity(st, 2.5).outerFadeOpacity).toBe(1);
  });

  it('reveals next layers sequentially and resets cleanly', () => {
    let st = createInitialDissectionState();
    st = revealNextLayer(st);
    expect(st.incisionDepth).toBe(1);
    st = revealNextLayer(st);
    expect(st.incisionDepth).toBe(2);
    st = revealNextLayer(st);
    expect(st.incisionDepth).toBe(3);
    st = revealNextLayer(st);
    expect(st.layerVisible.muscles).toBe(false);

    const reset = createInitialDissectionState();
    expect(reset.incisionDepth).toBe(0);
    expect(reset.aperture).toBe(0);
    expect(reset.layerVisible.muscles).toBe(true);
    expect(reset.selectedMeshName).toBeNull();
  });
});
