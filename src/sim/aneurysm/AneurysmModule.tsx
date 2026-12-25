import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createSceneShell, type SceneShellHandle } from '../shared/sceneShell';
import { createStageState, resetStageState } from '../shared/stageEngine';
import type { SimStageDef } from '../shared/types';
import { MentorPanel } from '../shared/ui/MentorPanel';
import { SimShell } from '../shared/ui/SimShell';
import { StageChecklist } from '../shared/ui/StageChecklist';

const ANEURYSM_STAGES: readonly SimStageDef[] = [
  {
    id: 'open-sylvian',
    order: 1,
    title: 'Open the sylvian fissure',
    goal: 'Planned for Milestone M4: microsurgical dissection of arachnoid membranes.',
    teachingNote: 'Sharp arachnoid dissection separates the frontal and temporal lobes safely.',
    subTasks: [{ id: 'pending-m4', label: 'Awaiting M4 approval for microscope scene & 10 tools' }],
  },
  {
    id: 'clip-aneurysm',
    order: 2,
    title: 'Clip the IC-PC aneurysm neck',
    goal: 'Confirm ICA/optic/PCom relationships before permanent clip placement.',
    teachingNote: 'Post-clip ICG and Doppler confirm PCom patency and dome obliteration.',
    subTasks: [{ id: 'pending-clip', label: 'Scheduled for Milestone M4' }],
  },
];

export default function AneurysmModule({ onExit }: { onExit?: () => void }) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const shellRef = useRef<SceneShellHandle | null>(null);
  const [stageState, setStageState] = useState(() => createStageState(ANEURYSM_STAGES, Date.now()));
  const [webglNotice, setWebglNotice] = useState<string | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const handle = createSceneShell({
      container,
      background: 0x090b10,
      cameraPosition: [0, 0.9, 3.0],
      cameraTarget: [0, 0, 0],
      onUnavailable: (reason) => setWebglNotice(reason),
      onContextLost: () => setWebglNotice('WebGL context was lost. Reset or reload this view.'),
    });
    if (!handle) return;

    handle.scene.add(new THREE.HemisphereLight(0xfef3c7, 0x111827, 0.9));
    const spot = new THREE.DirectionalLight(0xfffbeb, 1.4);
    spot.position.set(1.5, 4, 2.5);
    handle.scene.add(spot);

    const reticle = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 0.77, 48),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.45 })
    );
    handle.scene.add(reticle);

    shellRef.current = handle;
    return () => {
      handle.dispose();
      shellRef.current = null;
    };
  }, []);

  return (
    <SimShell
      title="IC-PC Aneurysm Clipping"
      subtitle="Shared 3D scene foundation — independent module slot for M4 microsurgical clipping."
      disclaimer="Educational simulation only — not clinical training or medical advice. M1 foundation shell; lobes, arachnoid, vessels, ICG, Doppler, and tools are scheduled for M4."
      milestoneTag="M1 Foundation"
      onResetCamera={() => shellRef.current?.resetCamera()}
      onResetSimulation={() => setStageState(resetStageState(ANEURYSM_STAGES, Date.now()))}
      onExit={onExit}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        <div className="lg:col-span-3">
          <StageChecklist defs={ANEURYSM_STAGES} state={stageState} />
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
          <MentorPanel defs={ANEURYSM_STAGES} state={stageState} />
        </div>
      </div>
    </SimShell>
  );
}
