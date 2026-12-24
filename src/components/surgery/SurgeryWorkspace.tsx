import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  Activity, ArrowRight, Check, CircleHelp, Crosshair, Eye,
  Layers3, Maximize2, RotateCcw, Scissors, ShieldCheck, Stethoscope,
} from 'lucide-react';
import './surgeryWorkspace.css';

type View = 'theatre' | 'patient' | 'surface';
type Instrument = 'pointer' | 'scalpel' | 'forceps' | 'needle';

const INSTRUMENTS: { id: Instrument; label: string; use: string; ready: boolean }[] = [
  { id: 'pointer', label: 'Inspection pointer', use: 'Identify a surface location', ready: true },
  { id: 'scalpel', label: 'Scalpel', use: 'Incision requires a registered tissue pack', ready: false },
  { id: 'forceps', label: 'Forceps', use: 'Tissue handling requires a registered tissue pack', ready: false },
  { id: 'needle', label: 'Needle holder', use: 'Stitching requires incision edges and suture targets', ready: false },
];

const MODULES = [
  { number: '01', title: 'Operating theatre orientation', caption: 'Inspect the patient, orbit the room, and identify a surface point.', ready: true },
  { number: '02', title: 'Opening and layer exploration', caption: 'Incision, exposure, and anatomy by tissue plane.', ready: false },
  { number: '03', title: 'Closure and suturing', caption: 'Place and review stitches on an authored wound.', ready: false },
  { number: '04', title: 'Procedure library', caption: 'Region-specific operations with reviewed objectives.', ready: false },
];

function addStaff(scene: THREE.Scene, x: number, z: number, coat: number, accent: number) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  const fabric = new THREE.MeshStandardMaterial({ color: coat, roughness: 0.82 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xa17c66, roughness: 0.9 });
  const mask = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.7 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.55, 5, 12), fabric);
  torso.position.y = 1.42;
  group.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), skin);
  head.position.y = 1.94;
  group.add(head);
  const faceMask = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.085, 0.025), mask);
  faceMask.position.set(0, 1.91, 0.15);
  group.add(faceMask);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.44, 4, 8), fabric);
    arm.position.set(side * 0.28, 1.36, 0.15);
    arm.rotation.z = side * 0.48;
    group.add(arm);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.67, 4, 8), fabric);
    leg.position.set(side * 0.105, 0.47, 0);
    group.add(leg);
  }
  group.lookAt(0, 1.5, 0);
  scene.add(group);
  return group;
}

function TheatreScene({ view, resetToken, onSelect, onStatus }: {
  view: View;
  resetToken: number;
  onSelect: (point: string) => void;
  onStatus: (status: string) => void;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{ camera: THREE.PerspectiveCamera; controls: OrbitControls; marker: THREE.Mesh } | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b2427);
    scene.fog = new THREE.Fog(0x0b2427, 7, 14);
    const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 30);
    camera.position.set(3.05, 2.75, 4.2);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.5;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    host.appendChild(renderer.domElement);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.12, 0);
    controls.enableDamping = true;
    controls.minDistance = 1.1;
    controls.maxDistance = 7;
    controls.maxPolarAngle = Math.PI * 0.48;

    scene.add(new THREE.HemisphereLight(0xcaf0ea, 0x173638, 2.1));
    const overhead = new THREE.SpotLight(0xeafbf4, 85, 8, Math.PI * 0.24, 0.5, 0.7);
    overhead.position.set(0, 4.5, -0.4);
    overhead.target.position.set(0, 1, 0);
    overhead.castShadow = true;
    scene.add(overhead, overhead.target);
    const fill = new THREE.PointLight(0x42b8aa, 12, 5);
    fill.position.set(-2, 2.1, 1.8);
    scene.add(fill);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshStandardMaterial({ color: 0x173b3d, roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    const grid = new THREE.GridHelper(20, 20, 0x376568, 0x25494b);
    grid.position.y = 0.006;
    scene.add(grid);

    const metal = new THREE.MeshStandardMaterial({ color: 0x829d9d, metalness: 0.78, roughness: 0.35 });
    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.12, 2.25), new THREE.MeshStandardMaterial({ color: 0x667f78, roughness: 0.88 }));
    bed.position.y = 0.97;
    bed.receiveShadow = true;
    scene.add(bed);
    const under = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.12, 1.9), metal);
    under.position.y = 0.82;
    scene.add(under);
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.75, 16), metal);
    column.position.y = 0.42;
    scene.add(column);
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.28), new THREE.MeshStandardMaterial({ color: 0xb1ccc3 }));
    pillow.position.set(0, 1.08, -0.92);
    scene.add(pillow);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.055, 32), new THREE.MeshStandardMaterial({ color: 0xe7f5ef, emissive: 0x9ecfc0, emissiveIntensity: 0.28 }));
    lamp.position.set(0, 3.35, -0.25);
    scene.add(lamp);
    const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 1, 10), metal);
    lampStem.position.set(0, 3.85, -0.25);
    scene.add(lampStem);

    const doctor = addStaff(scene, -0.88, -0.13, 0x198a7b, 0xd6eee5);
    const nurse = addStaff(scene, 0.88, 0.2, 0x327a84, 0xd6eee5);
    doctor.userData.role = 'Doctor';
    nurse.userData.role = 'Nurse';
    const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.47, 0.07), new THREE.MeshStandardMaterial({ color: 0x111d22, emissive: 0x143a3e, emissiveIntensity: 0.5 }));
    monitor.position.set(1.56, 1.73, -0.85);
    monitor.rotation.y = -0.45;
    scene.add(monitor);
    const marker = new THREE.Mesh(new THREE.SphereGeometry(0.027, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffc46b, depthTest: false }));
    marker.visible = false;
    marker.renderOrder = 10;
    scene.add(marker);
    sceneRef.current = { camera, controls, marker };

    let disposed = false;
    let patient: THREE.Object3D | null = null;
    const loader = new GLTFLoader();
    loader.load('/models/anatomy-female.glb', (gltf) => {
      if (disposed) return;
      patient = gltf.scene;
      const box = new THREE.Box3().setFromObject(patient);
      const height = box.max.y - box.min.y;
      patient.scale.setScalar(1.72 / height);
      patient.position.y = -box.min.y * patient.scale.y;
      const rig = new THREE.Group();
      rig.rotation.x = -Math.PI / 2;
      rig.position.set(0, 1.11, 0.86);
      rig.add(patient);
      scene.add(rig);
      onStatus('Patient surface loaded');
    }, undefined, () => onStatus('Patient model could not load'));

    const raycaster = new THREE.Raycaster();
    const cursor = new THREE.Vector2();
    const onPointer = (event: PointerEvent) => {
      if (!patient || event.button !== 0) return;
      const bounds = renderer.domElement.getBoundingClientRect();
      cursor.set(((event.clientX - bounds.left) / bounds.width) * 2 - 1, -((event.clientY - bounds.top) / bounds.height) * 2 + 1);
      raycaster.setFromCamera(cursor, camera);
      const hit = raycaster.intersectObject(patient, true)[0];
      if (!hit) return;
      marker.position.copy(hit.point);
      marker.visible = true;
      onSelect('Surface point selected for inspection');
    };
    renderer.domElement.addEventListener('pointerup', onPointer);
    const resize = () => {
      const width = Math.max(host.clientWidth, 1);
      const height = Math.max(host.clientHeight, 1);
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();
    let frame = 0;
    let t = 0;
    const animate = () => {
      frame = requestAnimationFrame(animate);
      t += 0.015;
      if (monitor.material instanceof THREE.MeshStandardMaterial) {
        monitor.material.emissiveIntensity = 0.45 + Math.sin(t * 2) * 0.1;
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.domElement.removeEventListener('pointerup', onPointer);
      controls.dispose();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const materials = Array.isArray(object.material) ? object.material : [object.material];
          materials.forEach((material) => material.dispose());
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
      sceneRef.current = null;
    };
  }, [onSelect, onStatus]);

  useEffect(() => {
    const ctx = sceneRef.current;
    if (!ctx) return;
    const target = new THREE.Vector3(0, 1.1, 0);
    ctx.controls.target.copy(target);
    ctx.camera.position.copy(view === 'theatre' ? new THREE.Vector3(3.05, 2.75, 4.2) : view === 'patient' ? new THREE.Vector3(1.2, 2.6, 1.65) : new THREE.Vector3(0.8, 1.9, 0.65));
    ctx.controls.update();
  }, [view]);

  useEffect(() => {
    if (sceneRef.current) sceneRef.current.marker.visible = false;
  }, [resetToken]);

  return <div ref={hostRef} className="surgery-canvas" role="img" aria-label="Interactive 3D operating theatre with patient, doctor and nurse" />;
}

export function SurgeryWorkspace() {
  const [view, setView] = useState<View>('theatre');
  const [instrument, setInstrument] = useState<Instrument>('pointer');
  const [status, setStatus] = useState('Loading patient surface…');
  const [selection, setSelection] = useState('Click the patient to inspect a surface point.');
  const [activeModule, setActiveModule] = useState('01');
  const [resetToken, setResetToken] = useState(0);
  const onSelect = useCallback((point: string) => setSelection(point), []);
  const onStatus = useCallback((next: string) => setStatus(next), []);

  return <div className="surgery-page">
    <div className="surgery-intro">
      <div><span className="surgery-eyebrow"><Activity size={14} /> Surgical training studio / Foundation</span><h1>Step into the theatre.</h1><p>Take the operator’s position, inspect the patient, and prepare for guided procedures.</p></div>
      <span className="surgery-demo-tag"><ShieldCheck size={15} /> Educational prototype</span>
    </div>
    <div className="surgery-layout">
      <div className="surgery-main">
        <section className="surgery-stage" aria-label="Operating theatre">
          <div className="surgery-stage-top"><span><span className="surgery-live-dot" /> THEATRE 01 <span className="surgery-stage-divider">/</span> {status}</span><span>3D SCENE · DRAG TO ORBIT</span></div>
          <TheatreScene view={view} resetToken={resetToken} onSelect={onSelect} onStatus={onStatus} />
          <div className="surgery-view-controls">
            <button type="button" className={view === 'theatre' ? 'active' : ''} onClick={() => setView('theatre')}><Maximize2 size={15} /> Theatre</button>
            <button type="button" className={view === 'patient' ? 'active' : ''} onClick={() => setView('patient')}><Eye size={15} /> Patient</button>
            <button type="button" className={view === 'surface' ? 'active' : ''} onClick={() => setView('surface')}><Crosshair size={15} /> Close view</button>
            <button type="button" onClick={() => { setView('theatre'); setResetToken((value) => value + 1); setSelection('Click the patient to inspect a surface point.'); }}><RotateCcw size={15} /> Reset</button>
          </div>
        </section>
        <div className="surgery-bottom">
          <section className="surgery-panel surgery-checklist"><div className="surgery-panel-head"><span>OPERATOR BRIEFING</span><CircleHelp size={16} /></div><h2>Prepare before you proceed</h2><div className="surgery-step complete"><span><Check size={15} /></span><div><strong>Enter the theatre</strong><small>Doctor and nurse are at the operating table.</small></div></div><div className="surgery-step"><span>2</span><div><strong>Inspect the patient surface</strong><small>{selection}</small></div></div><div className="surgery-step locked"><span>3</span><div><strong>Open, explore and close</strong><small>Requires licensed, registered tissue layers and reviewed procedure content.</small></div></div></section>
          <section className="surgery-panel surgery-instruments"><div className="surgery-panel-head"><span>INSTRUMENT TRAY</span><Scissors size={16} /></div><h2>Choose your instrument</h2><div className="surgery-tool-grid">{INSTRUMENTS.map((tool) => <button type="button" key={tool.id} disabled={!tool.ready} onClick={() => setInstrument(tool.id)} className={instrument === tool.id ? 'selected' : ''}><span>{tool.label}</span><small>{tool.ready ? 'Available now' : 'Awaiting procedure assets'}</small></button>)}</div><p className="surgery-explainer">{INSTRUMENTS.find((tool) => tool.id === instrument)?.use}</p></section>
        </div>
      </div>
      <aside className="surgery-side"><div className="surgery-side-title"><span>TRAINING PATH</span><h2>From anatomy to action.</h2><p>A complete surgery curriculum needs separate, reviewed region and procedure packs.</p></div><div className="surgery-module-list">{MODULES.map((module) => <button type="button" key={module.number} onClick={() => setActiveModule(module.number)} className={`${activeModule === module.number ? 'active' : ''} ${!module.ready ? 'pending' : ''}`}><span className="surgery-module-number">{module.number}</span><span><strong>{module.title}</strong><small>{module.caption}</small><em>{module.ready ? 'Explore now' : 'Asset and review required'}</em></span><ArrowRight size={15} /></button>)}</div><div className="surgery-info"><Layers3 size={18} /><p><strong>{activeModule === '01' ? 'Orientation session' : MODULES.find((module) => module.number === activeModule)?.title}</strong>{activeModule === '01' ? 'Rotate the scene, use the camera views, and click the patient surface to place an inspection point.' : 'This module needs licensed tissue layers, authored interaction targets, and faculty-reviewed steps. The current whole-body skin and internal atlas do not form a cuttable patient.'}</p></div><div className="surgery-roles"><span><Stethoscope size={15} /> You · Operator</span><span>Doctor · Assistant</span><span>Nurse · Assistant</span></div></aside>
    </div>
  </div>;
}
