import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createSceneShell, type SceneShellHandle } from '../shared/sceneShell';
import { createStageState, resetStageState } from '../shared/stageEngine';
import type { SimStageDef } from '../shared/types';
import { MentorPanel } from '../shared/ui/MentorPanel';
import { SimShell } from '../shared/ui/SimShell';
import { StageChecklist } from '../shared/ui/StageChecklist';

const PCI_STAGES: readonly SimStageDef[] = [
  {
    id: 'guide-to-root',
    order: 1,
    title: 'Advance guide catheter to aortic root',
    goal: 'Planned for Milestone M3: 1D rail navigation from right radial wrist to aortic root.',
    teachingNote: 'Right radial access reduces access-site bleeding compared with femoral access.',
    subTasks: [{ id: 'pending-m3', label: 'Awaiting M3 approval for procedural heart & fluoro engine' }],
  },
  {
    id: 'engage-lm',
    order: 2,
    title: 'Engage left main ostium',
    goal: 'Rotate curved guide tip to face the left coronary cusp and confirm with angiogram.',
    teachingNote: 'Selective contrast opacification verifies safe engagement before wiring.',
    subTasks: [{ id: 'pending-lm', label: 'Scheduled for Milestone M3' }],
  },
];

export default function PciModule({ onExit }: { onExit?: () => void }) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const shellRef = useRef<SceneShellHandle | null>(null);
  const [stageState, setStageState] = useState(() => createStageState(PCI_STAGES, Date.now()));
  const [webglNotice, setWebglNotice] = useState<string | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const handle = createSceneShell({
      container,
      background: 0x0b1220,
      cameraPosition: [0, 0.8, 3.2],
      cameraTarget: [0, 0, 0],
      onUnavailable: (reason) => setWebglNotice(reason),
      onContextLost: () => setWebglNotice('WebGL context was lost. Reset or reload this view.'),
    });
    if (!handle) return;

    handle.scene.add(new THREE.HemisphereLight(0xe2e8f0, 0x0f172a, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 1.2);
    key.position.set(2, 3, 4);
    handle.scene.add(key);

    const grid = new THREE.GridHelper(6, 12, 0x1e293b, 0x0f172a);
    grid.position.y = -0.8;
    handle.scene.add(grid);

    const refFrame = new THREE.Mesh(
      new THREE.TorusGeometry(0.65, 0.012, 12, 48),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 })
    );
    handle.scene.add(refFrame);

    shellRef.current = handle;
    return () => {
      handle.dispose();
      shellRef.current = null;
    };
  }, []);

  return (
    <SimShell
      title="PCI Stenting Simulator"
      subtitle="Shared 3D scene foundation — independent module slot for M3 90% mid-LAD stenting."
      disclaimer="Educational simulation only — not clinical training or medical advice. M1 foundation shell; procedural heart, fluoroscopy, flow/TIMI, and devices are scheduled for M3."
      milestoneTag="M1 Foundation"
      onResetCamera={() => shellRef.current?.resetCamera()}
      onResetSimulation={() => setStageState(resetStageState(PCI_STAGES, Date.now()))}
      onExit={onExit}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        <div className="lg:col-span-3">
          <StageChecklist defs={PCI_STAGES} state={stageState} />
        </div>
        <div className="lg:col-span-6 bg-slate-950 border border-slate-800 rounded-xl overflow-hidden shadow-xs">
          {webglNotice ? (
            <div className="h-[460px] flex items-center justify-center p-6 text-center text-xs text-slate-300">
              {webglNotice}
            </div>
          ) : (
            <div ref={mountRef} className="w-full h-[460px]" />
          )}
        </div>
        <div className="lg:col-span-3">
          <MentorPanel defs={PCI_STAGES} state={stageState} />
        </div>
      </div>
    </SimShell>
  );
}
