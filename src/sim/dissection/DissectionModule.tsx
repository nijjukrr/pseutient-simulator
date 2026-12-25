import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Eye, EyeOff, Scissors, PenLine, MoveHorizontal, Hand, ScanSearch } from 'lucide-react';
import { createSceneShell, type SceneShellHandle } from '../shared/sceneShell';
import { completeSubTask, createStageState, resetStageState } from '../shared/stageEngine';
import { MentorPanel } from '../shared/ui/MentorPanel';
import { SimShell } from '../shared/ui/SimShell';
import { StageChecklist } from '../shared/ui/StageChecklist';
import {
  ABDOMINAL_ATLAS_MESHES,
  ABDOMINAL_LAYERS,
  DISSECTION_STAGES,
  DISSECTION_TOOLS,
  type DissectionLayerId,
  type DissectionToolId,
} from './abdominalConfig';
import {
  applyToolToTissuePlane,
  createInitialDissectionState,
  recordStructureSelection,
  setOuterFadeOpacity,
  toggleLayerVisibility,
  type DissectionState,
} from './dissectionEngine';
import { distanceToStroke, isValidTrainingStroke, type UvPoint } from './strokeGeometry';
import './dissectionInteraction.css';

const ATLAS_PATH = '/models/atlas/';
type CutLayer = 'skin' | 'subcutaneous' | 'fascia';
type CutMask = { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D; texture: THREE.CanvasTexture; points: UvPoint[] };

function paintCutMask(mask: CutMask, points: readonly UvPoint[], aperture: number) {
  const { context, canvas } = mask;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#000';
  context.fillRect(0, 0, canvas.width, canvas.height);
  if (points.length > 1) {
    context.strokeStyle = '#fff';
    context.lineWidth = 10 + aperture * 125;
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.beginPath();
    points.forEach((point, index) => {
      const x = point.u * canvas.width;
      const y = (1 - point.v) * canvas.height;
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.stroke();
  }
  mask.texture.needsUpdate = true;
}

function createCurvedAbdominalPatch(
  zOffset: number,
  colorHex: number,
  rimColorHex: number,
  layerId: DissectionLayerId
): { mesh: THREE.Mesh; uniforms: Record<string, THREE.IUniform>; mask: CutMask } {
  const width = 0.34;
  const height = 0.38;
  const geo = new THREE.PlaneGeometry(width, height, 48, 48);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    // Gentle anatomical anterior curve wrapping the rectus & oblique wall
    const curve = -Math.pow(x / (width * 0.62), 2) * 0.068;
    pos.setZ(i, curve);
  }
  geo.computeVertexNormals();

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('2D canvas is required for the cutaway mask.');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  const mask: CutMask = { canvas, context, texture, points: [] };
  paintCutMask(mask, [], 0);

  const uniforms: Record<string, THREE.IUniform> = {
    uColor: { value: new THREE.Color(colorHex) },
    uRimColor: { value: new THREE.Color(rimColorHex) },
    uCutMask: { value: texture },
    uOpacity: { value: 1.0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: true,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uRimColor;
      uniform sampler2D uCutMask;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      void main() {
        float cut = texture2D(uCutMask, vUv).r;
        if (cut > 0.65) discard;

        vec3 lightDir = normalize(vec3(0.35, 0.55, 0.78));
        float ndl = max(dot(normalize(vNormal), lightDir), 0.25);
        vec3 base = uColor * (0.48 + 0.58 * ndl);

        // Subtle anatomical cut-edge rim highlight when incised
        float edge = smoothstep(0.05, 0.6, cut);
        vec3 finalColor = mix(base, uRimColor, edge * 0.75);

        gl_FragColor = vec4(finalColor, uOpacity);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 1.075, zOffset);
  mesh.userData.dissectionLayer = layerId;
  mesh.userData.structureName =
    layerId === 'skin'
      ? 'Anterior Abdominal Skin (Epidermis/Dermis)'
      : layerId === 'subcutaneous'
        ? 'Subcutaneous Adipose Tissue'
        : 'Superficial Fascia (Cutaway Plane)';
  return { mesh, uniforms, mask };
}

function inferSideLabel(name: string): string {
  if (name.endsWith('.l')) return 'Left (patient)';
  if (name.endsWith('.r')) return 'Right (patient)';
  return 'Midline';
}

function formatCleanName(name: string): string {
  if (name.endsWith('.l')) return `Left ${name.slice(0, -2)}`;
  if (name.endsWith('.r')) return `Right ${name.slice(0, -2)}`;
  return name;
}

export default function DissectionModule({ onExit }: { onExit?: () => void }) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const shellRef = useRef<SceneShellHandle | null>(null);
  const atlasMeshesRef = useRef<THREE.Mesh[]>([]);
  const patchUniformsRef = useRef<
    Partial<Record<'skin' | 'subcutaneous' | 'fascia', Record<string, THREE.IUniform>>>
  >({});
  const patchMeshesRef = useRef<Partial<Record<'skin' | 'subcutaneous' | 'fascia', THREE.Mesh>>>({});
  const patchMasksRef = useRef<Partial<Record<CutLayer, CutMask>>>({});
  const cursorRef = useRef<HTMLDivElement | null>(null);

  const [state, setState] = useState<DissectionState>(() => createInitialDissectionState());
  const [stageState, setStageState] = useState(() => createStageState(DISSECTION_STAGES, Date.now()));
  const [definitions, setDefinitions] = useState<Record<string, string>>({});
  const [loadStatus, setLoadStatus] = useState('Loading real Z-Anatomy abdominal meshes…');
  const [meshCount, setMeshCount] = useState(0);
  const [webglNotice, setWebglNotice] = useState<string | null>(null);

  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Load anatomical definitions
  useEffect(() => {
    fetch(`${ATLAS_PATH}definitions.json`)
      .then((res) => (res.ok ? res.json() : {}))
      .then(setDefinitions)
      .catch(() => setDefinitions({}));
  }, []);

  // Keyboard shortcuts 1-5 for surgical instruments
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      const idx = Number(event.key) - 1;
      if (idx >= 0 && idx < DISSECTION_TOOLS.length) {
        const tool = DISSECTION_TOOLS[idx].id;
        setState((prev) => ({
          ...prev,
          activeTool: tool,
          lastFeedback: { level: 'info', text: `Selected instrument: ${DISSECTION_TOOLS[idx].label}.` },
        }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Sync shader cutaway apertures, visibility, opacity & highlight state
  useEffect(() => {
    const { aperture, layerVisible, outerFadeOpacity, selectedMeshName } = state;

    const applyPatch = (
      id: 'skin' | 'subcutaneous' | 'fascia',
      visible: boolean
    ) => {
      const u = patchUniformsRef.current[id];
      const m = patchMeshesRef.current[id];
      const mask = patchMasksRef.current[id];
      if (!u || !m) return;
      u.uOpacity.value = outerFadeOpacity;
      m.visible = visible;
      if (mask) paintCutMask(mask, mask.points, aperture);
    };

    applyPatch('skin', layerVisible.skin);
    applyPatch('subcutaneous', layerVisible.subcutaneous);
    applyPatch('fascia', layerVisible.fascia);

    for (const mesh of atlasMeshesRef.current) {
      const layer = mesh.userData.dissectionLayer as DissectionLayerId;
      const name = mesh.userData.structureName as string;
      mesh.visible = Boolean(layerVisible[layer]);
      const mat = mesh.material as THREE.MeshStandardMaterial;
      const isSelected = selectedMeshName === name;
      mat.emissive.setHex(isSelected ? 0x0f766e : 0x000000);
      mat.emissiveIntensity = isSelected ? 0.75 : 0;
    }
  }, [state]);

  // Mount Three.js scene + real Draco Z-Anatomy abdominal meshes
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const handle = createSceneShell({
      container,
      background: 0xeef4f8,
      cameraPosition: [0, 1.12, 0.76],
      cameraTarget: [0, 1.075, 0.04],
      minDistance: 0.28,
      maxDistance: 2.2,
      onUnavailable: (reason) => setWebglNotice(reason),
      onContextLost: () => setWebglNotice('WebGL context was lost. Reset or reload this view.'),
    });
    if (!handle) return;

    handle.scene.add(new THREE.HemisphereLight(0xffffff, 0x94a3b8, 1.6));
    const key = new THREE.DirectionalLight(0xffffff, 1.4);
    key.position.set(1.2, 2.2, 2.0);
    handle.scene.add(key);
    const fill = new THREE.DirectionalLight(0xbae6fd, 0.75);
    fill.position.set(-1.5, 1.2, -1.0);
    handle.scene.add(fill);

    // 3 curved procedural cutaway tissue-plane shells fitted directly over Z-Anatomy abdominal wall
    const skin = createCurvedAbdominalPatch(0.146, 0xd9ad8e, 0x8b2e2e, 'skin');
    const fat = createCurvedAbdominalPatch(0.132, 0xe7cb7e, 0xb8860b, 'subcutaneous');
    const fascia = createCurvedAbdominalPatch(0.120, 0xdcd6cb, 0x64748b, 'fascia');
    handle.scene.add(skin.mesh, fat.mesh, fascia.mesh);

    patchMeshesRef.current = { skin: skin.mesh, subcutaneous: fat.mesh, fascia: fascia.mesh };
    patchUniformsRef.current = {
      skin: skin.uniforms,
      subcutaneous: fat.uniforms,
      fascia: fascia.uniforms,
    };
    patchMasksRef.current = { skin: skin.mask, subcutaneous: fat.mask, fascia: fascia.mask };

    const draco = new DRACOLoader();
    draco.setDecoderPath(ATLAS_PATH);
    const loader = new GLTFLoader();
    loader.setDRACOLoader(draco);

    const atlasGroup = new THREE.Group();
    handle.scene.add(atlasGroup);
    const collectedMeshes: THREE.Mesh[] = [];
    let disposed = false;

    const layerColors: Record<DissectionLayerId, number> = {
      skin: 0xd9ad8e,
      subcutaneous: 0xe7cb7e,
      fascia: 0xdcd6cb,
      muscles: 0xa64d47,
      vessels: 0xb9383c,
      nerves: 0xd4a84f,
      organs: 0x9c5a52,
      skeletal: 0xe5d8c5,
    };

    const entries = Object.entries(ABDOMINAL_ATLAS_MESHES) as [
      keyof typeof ABDOMINAL_ATLAS_MESHES,
      { layer: DissectionLayerId; names: readonly string[] },
    ][];

    Promise.allSettled(
      entries.map(async ([fileId, spec]) => {
        const gltf = await loader.loadAsync(`${ATLAS_PATH}${fileId}.glb`);
        if (disposed) return;
        const allowSet = new Set(spec.names);
        const keepGroup = new THREE.Group();

        gltf.scene.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const rawName =
            typeof obj.userData.za_name === 'string'
              ? obj.userData.za_name
              : typeof obj.parent?.userData.za_name === 'string'
                ? obj.parent.userData.za_name
                : obj.name;
          if (!allowSet.has(rawName)) return;

          const effectiveLayer: DissectionLayerId =
            rawName.toLowerCase().includes('fascia') ? 'fascia' : spec.layer;
          const mat = new THREE.MeshStandardMaterial({
            color:
              effectiveLayer === 'vessels' && rawName.toLowerCase().includes('vein')
                ? 0x2f5da8
                : layerColors[effectiveLayer],
            roughness: effectiveLayer === 'organs' ? 0.55 : 0.78,
            metalness: 0.02,
            side: THREE.DoubleSide,
          });
          obj.updateWorldMatrix(true, false);
          const clone = new THREE.Mesh(obj.geometry.clone(), mat);
          clone.applyMatrix4(obj.matrixWorld);
          clone.userData.dissectionLayer = effectiveLayer;
          clone.userData.structureName = rawName;
          keepGroup.add(clone);
          collectedMeshes.push(clone);
        });

        atlasGroup.add(keepGroup);
      })
    ).then((results) => {
      if (disposed) return;
      atlasMeshesRef.current = collectedMeshes;
      setMeshCount(collectedMeshes.length);
      setLoadStatus(
        results.some((r) => r.status === 'rejected')
          ? 'Some atlas files failed to load.'
          : `${collectedMeshes.length} real Z-Anatomy abdominal meshes loaded.`
      );
    });

    // Instrument strokes are captured in the UV space of the currently exposed practice plane.
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let activeStroke: { layer: CutLayer; points: UvPoint[] } | null = null;
    const setRay = (event: PointerEvent) => {
      const rect = handle.renderer.domElement.getBoundingClientRect();
      pointer.set(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(pointer, handle.camera);
      if (cursorRef.current) {
        cursorRef.current.style.left = `${event.clientX - rect.left}px`;
        cursorRef.current.style.top = `${event.clientY - rect.top}px`;
        cursorRef.current.style.opacity = '1';
      }
    };
    const currentPlane = (depth: number): CutLayer | null =>
      depth === 0 ? 'skin' : depth === 1 ? 'subcutaneous' : depth === 2 ? 'fascia' : null;
    const hitPlane = (layer: CutLayer): UvPoint | null => {
      const mesh = patchMeshesRef.current[layer];
      if (!mesh) return null;
      const hit = raycaster.intersectObject(mesh, false)[0];
      return hit?.uv ? { u: hit.uv.x, v: hit.uv.y } : null;
    };
    const completeCutStage = (depth: number, priorDepth: number) => {
      if (depth <= priorDepth) return;
      setStageState((previous) => {
        const now = Date.now();
        if (depth === 1) return completeSubTask(DISSECTION_STAGES, previous, 'stage-skin', 'cut-skin', now);
        if (depth === 2) return completeSubTask(DISSECTION_STAGES, previous, 'stage-subcut', 'cut-fat', now);
        return completeSubTask(DISSECTION_STAGES, previous, 'stage-subcut', 'cut-fascia', now);
      });
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      setRay(event);
      const curr = stateRef.current;
      if (curr.activeTool !== 'scalpel' && curr.activeTool !== 'scissors') return;
      const layer = currentPlane(curr.incisionDepth);
      if (!layer) return;
      const expected = layer === 'subcutaneous' ? 'scissors' : 'scalpel';
      if (curr.activeTool !== expected) {
        const next = applyToolToTissuePlane(curr, layer);
        stateRef.current = next;
        setState(next);
        return;
      }
      const point = hitPlane(layer);
      if (!point) return;
      activeStroke = { layer, points: [point] };
      handle.controls.enabled = false;
      handle.renderer.domElement.setPointerCapture(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      setRay(event);
      if (!activeStroke) return;
      const point = hitPlane(activeStroke.layer);
      if (!point) return;
      const prior = activeStroke.points[activeStroke.points.length - 1];
      if (Math.hypot(point.u - prior.u, point.v - prior.v) < 0.003) return;
      activeStroke.points.push(point);
      const mask = patchMasksRef.current[activeStroke.layer];
      if (mask) paintCutMask(mask, activeStroke.points, stateRef.current.aperture);
    };
    const onPointerUp = (event: PointerEvent) => {
      if (event.button !== 0) return;
      setRay(event);
      if (activeStroke) {
        const { layer, points } = activeStroke;
        const mask = patchMasksRef.current[layer];
        const valid = isValidTrainingStroke(points);
        if (mask) {
          mask.points = valid ? [...points] : [];
          paintCutMask(mask, mask.points, stateRef.current.aperture);
        }
        if (valid) {
          const prior = stateRef.current;
          const next = applyToolToTissuePlane(prior, layer);
          stateRef.current = next;
          setState(next);
          completeCutStage(next.incisionDepth, prior.incisionDepth);
        } else {
          setState((prior) => ({ ...prior, lastFeedback: { level: 'warn', text: 'Drag a longer, controlled line on the practice tissue. A tap does not make an incision.' } }));
        }
        activeStroke = null;
        handle.controls.enabled = true;
        if (handle.renderer.domElement.hasPointerCapture(event.pointerId)) handle.renderer.domElement.releasePointerCapture(event.pointerId);
        return;
      }

      const curr = stateRef.current;
      if (curr.activeTool === 'retractor') {
        const hit = hitPlane('skin');
        const incision = patchMasksRef.current.skin?.points ?? [];
        if (!hit || distanceToStroke(hit, incision) > 0.16) {
          setState((prior) => ({ ...prior, lastFeedback: { level: 'warn', text: 'Place the retractor on the incision opening.' } }));
          return;
        }
        const next = applyToolToTissuePlane(curr, 'skin');
        stateRef.current = next;
        setState(next);
        if (next.aperture > curr.aperture) {
          setStageState((prior) => completeSubTask(DISSECTION_STAGES, prior, 'stage-retract', 'widen-window', Date.now()));
        }
        return;
      }
      if (curr.activeTool !== 'forceps' && curr.activeTool !== 'probe') return;
      const hits = raycaster.intersectObjects(collectedMeshes, false).filter((hit) => hit.object.visible);
      if (hits.length === 0) return;

      const hitObj = hits[0].object;
      const hitLayer = hitObj.userData.dissectionLayer as DissectionLayerId;
      const hitName = hitObj.userData.structureName as string;

      setState((prior) => recordStructureSelection(prior, hitName, hitLayer));
      setStageState((prior) => {
        const now = Date.now();
        if (hitLayer === 'muscles') return completeSubTask(DISSECTION_STAGES, prior, 'stage-identify', 'identify-muscle', now);
        if (hitLayer === 'vessels' || hitLayer === 'nerves' || hitLayer === 'organs' || hitLayer === 'skeletal') {
          return completeSubTask(DISSECTION_STAGES, prior, 'stage-identify', 'identify-deep', now);
        }
        return prior;
      });
    };
    const onPointerCancel = () => {
      if (activeStroke) {
        const mask = patchMasksRef.current[activeStroke.layer];
        if (mask) paintCutMask(mask, mask.points, stateRef.current.aperture);
      }
      activeStroke = null;
      handle.controls.enabled = true;
      if (cursorRef.current) cursorRef.current.style.opacity = '0';
    };
    const onPointerLeave = () => { if (!activeStroke && cursorRef.current) cursorRef.current.style.opacity = '0'; };
    handle.renderer.domElement.addEventListener('pointerdown', onPointerDown);
    handle.renderer.domElement.addEventListener('pointermove', onPointerMove);
    handle.renderer.domElement.addEventListener('pointerup', onPointerUp);
    handle.renderer.domElement.addEventListener('pointercancel', onPointerCancel);
    handle.renderer.domElement.addEventListener('pointerleave', onPointerLeave);
    shellRef.current = handle;

    return () => {
      disposed = true;
      handle.renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      handle.renderer.domElement.removeEventListener('pointermove', onPointerMove);
      handle.renderer.domElement.removeEventListener('pointerup', onPointerUp);
      handle.renderer.domElement.removeEventListener('pointercancel', onPointerCancel);
      handle.renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      Object.values(patchMasksRef.current).forEach((mask) => mask?.texture.dispose());
      patchMasksRef.current = {};
      draco.dispose();
      atlasMeshesRef.current = [];
      handle.dispose();
      shellRef.current = null;
    };
  }, []);

  const handleResetAll = () => {
    Object.values(patchMasksRef.current).forEach((mask) => {
      if (!mask) return;
      mask.points = [];
      paintCutMask(mask, [], 0);
    });
    setState(createInitialDissectionState());
    setStageState(resetStageState(DISSECTION_STAGES, Date.now()));
    shellRef.current?.resetCamera();
  };

  const cleanSelectedName = state.selectedMeshName ? formatCleanName(state.selectedMeshName) : null;
  const selectedDefinition =
    (cleanSelectedName && definitions[cleanSelectedName]) ||
    (state.selectedMeshName && definitions[state.selectedMeshName]) ||
    null;

  return (
    <SimShell
      title="Virtual Surgery & Dissection — Abdominal Wall"
      subtitle="M2 prototype: progressive midline cutaway over real Z-Anatomy muscles, vessels, nerves & organs."
      disclaimer="Educational simulation only — not a clinical surgical device. Skin, subcutaneous fat, and superficial cutaway sheath are procedural educational shells aligned over adult male Z-Anatomy internal meshes."
      milestoneTag="M2 Prototype"
      onResetCamera={() => shellRef.current?.resetCamera()}
      onResetSimulation={handleResetAll}
      onExit={onExit}
    >
      {/* Instrument Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5 shadow-xs flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5" role="toolbar" aria-label="Surgical instruments">
          {DISSECTION_TOOLS.map((tool) => {
            const active = state.activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() =>
                  setState((prev) => ({
                    ...prev,
                    activeTool: tool.id as DissectionToolId,
                    lastFeedback: { level: 'info', text: `Active instrument: ${tool.label}.` },
                  }))
                }
                title={tool.purpose}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1D4ED8] text-white border-[#1D4ED8]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {tool.id === 'scalpel' ? <PenLine className="h-3.5 w-3.5" /> : tool.id === 'scissors' ? <Scissors className="h-3.5 w-3.5" /> : tool.id === 'retractor' ? <MoveHorizontal className="h-3.5 w-3.5" /> : tool.id === 'forceps' ? <Hand className="h-3.5 w-3.5" /> : <ScanSearch className="h-3.5 w-3.5" />}
                <span>
                  {tool.shortcut}. {tool.label}
                </span>
              </button>
            );
          })}
        </div>

        <span className="text-[11px] text-slate-500">Drag to cut · Click to inspect · Scroll to zoom</span>
      </div>

      {state.lastFeedback && (
        <div
          className={`rounded-lg border px-3.5 py-2 text-xs ${
            state.lastFeedback.level === 'warn'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : state.lastFeedback.level === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-[#EFF6FF] border-blue-200 text-slate-800'
          }`}
        >
          {state.lastFeedback.text}
        </div>
      )}

      {/* Main 3-Column Dissection Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
        {/* LEFT: Guided Stages */}
        <div className="lg:col-span-3 space-y-3">
          <StageChecklist defs={DISSECTION_STAGES} state={stageState} />
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs text-[11px] text-slate-600 space-y-1">
            <p className="font-semibold text-[#0F172A]">Asset Status</p>
            <p>{loadStatus}</p>
            <p className="font-mono text-slate-500">
              Incision Depth: {state.incisionDepth}/3 · Opening: {Math.round(state.aperture * 100)}%
            </p>
          </div>
        </div>

        {/* CENTER: Interactive 3D Viewport */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs relative">
          {webglNotice ? (
            <div className="h-[520px] flex items-center justify-center p-6 text-center text-xs text-slate-600">
              {webglNotice}
            </div>
          ) : (
            <div
              ref={mountRef}
              className="w-full h-[520px] dissection-viewport"
              aria-label="Interactive 3D abdominal wall dissection viewport"
            />
          )}
          <div ref={cursorRef} className={`dissection-tool-cursor tool-${state.activeTool}`} aria-hidden="true">
            {state.activeTool === 'scalpel' ? <PenLine size={22} /> : state.activeTool === 'scissors' ? <Scissors size={22} /> : state.activeTool === 'retractor' ? <MoveHorizontal size={22} /> : state.activeTool === 'forceps' ? <Hand size={22} /> : <ScanSearch size={22} />}
          </div>
          <div className="px-3 py-2 border-t border-slate-100 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>Drag on tissue with knife or scissors · Scroll zoom · Probe to inspect</span>
            <span>{meshCount} atlas meshes</span>
          </div>
        </div>

        {/* RIGHT: Layers, Structure Details & Mentor */}
        <div className="lg:col-span-3 space-y-3">
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Tissue Layers
              </h2>
              <button
                type="button"
                onClick={handleResetAll}
                className="text-[11px] font-medium text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Restore
              </button>
            </div>

            <label className="block text-[11px] text-slate-600">
              Outer tissue opacity: {Math.round(state.outerFadeOpacity * 100)}%
              <input
                type="range"
                min="0.15"
                max="1"
                step="0.05"
                value={state.outerFadeOpacity}
                onChange={(e) =>
                  setState((prev) => setOuterFadeOpacity(prev, Number(e.target.value)))
                }
                className="w-full mt-1"
              />
            </label>

            <ul className="space-y-1 text-xs">
              {ABDOMINAL_LAYERS.map((layer) => {
                const vis = state.layerVisible[layer.id];
                return (
                  <li key={layer.id}>
                    <button
                      type="button"
                      onClick={() => setState((prev) => toggleLayerVisibility(prev, layer.id))}
                      className="w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 border border-slate-100 hover:bg-slate-50 cursor-pointer"
                    >
                      <span className="truncate text-slate-700 font-medium">{layer.label}</span>
                      {vis ? (
                        <Eye className="h-3.5 w-3.5 text-[#1D4ED8] shrink-0" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3.5 shadow-xs space-y-2 text-xs">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Selected Structure
            </h2>
            {state.selectedMeshName ? (
              <>
                <p className="text-sm font-bold text-[#0F172A]">{cleanSelectedName}</p>
                <p className="text-[#0891B2] font-medium">
                  Layer: <span className="capitalize">{state.selectedLayer}</span> ·{' '}
                  {inferSideLabel(state.selectedMeshName)}
                </p>
                {selectedDefinition ? (
                  <p className="text-slate-600 leading-relaxed max-h-36 overflow-y-auto">
                    {selectedDefinition}
                  </p>
                ) : (
                  <p className="text-slate-500 italic">
                    Educational reference mesh from bundled Z-Anatomy atlas.
                  </p>
                )}
              </>
            ) : (
              <p className="text-slate-500">
                Incise the skin or hide outer layers, then use <strong>Probe (5)</strong> or{' '}
                <strong>Forceps (4)</strong> to identify muscles, vessels, nerves, and organs.
              </p>
            )}
          </div>

          <MentorPanel defs={DISSECTION_STAGES} state={stageState} />
        </div>
      </div>
    </SimShell>
  );
}
