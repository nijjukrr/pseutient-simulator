import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { ChevronDown, ChevronRight, Eye, EyeOff, RotateCcw, Search } from 'lucide-react';
import type { ClinicalScenario } from '../../types/domain';
import {
  ATLAS_SOURCE_FILES,
  BODY_REGION_LABELS,
  classifyAtlasSystem,
  formatDisplayName,
  getAliasesForName,
  inferBodyRegion,
  inferSide,
  INTERNAL_SYSTEMS,
  matchesAnatomyQuery,
  type AnatomicalSide,
  type BodyRegionId,
  type InternalSystemId,
} from './anatomyRegistry';
import { regionForInternal, surfaceCandidates, SURFACE_REGIONS } from './surfaceMapping';

type Entry = {
  id: string;
  name: string;
  system: InternalSystemId;
  bodyRegion: BodyRegionId;
  side: AnatomicalSide;
  aliases: string[];
  objects: THREE.Object3D[];
  bounds: THREE.Box3;
  anchor?: THREE.Vector3;
};

type ListItem = {
  id: string;
  name: string;
  system: InternalSystemId;
  bodyRegion: BodyRegionId;
  side: AnatomicalSide;
  aliases: string[];
};

const EXTERNAL = { Male: '/models/anatomy-male.glb', Female: '/models/anatomy-female.glb' };
const ATLAS = '/models/atlas/';

const DEFAULT_ENABLED: Record<InternalSystemId, boolean> = INTERNAL_SYSTEMS.reduce(
  (acc, sys) => ({ ...acc, [sys.id]: sys.defaultVisible }),
  {} as Record<InternalSystemId, boolean>
);

const BODY_REGION_ORDER: BodyRegionId[] = ['head_face', 'neck_throat', 'upper_body', 'lower_body'];

export function AnatomyExplorer({ scenarios }: { scenarios: ClinicalScenario[] }) {
  const mount = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    renderer: THREE.WebGLRenderer;
    entries: Map<string, Entry>;
    atlas: THREE.Group;
    external: THREE.Object3D | null;
    isolationGroup: THREE.Group | null;
    target: THREE.Vector3;
    decal: THREE.Mesh | null;
    externalAnchor: THREE.Vector3 | null;
    cameraGoal: { position: THREE.Vector3; target: THREE.Vector3 } | null;
    cleanup: () => void;
  } | null>(null);

  const [mode, setMode] = useState<'external' | 'atlas'>('external');
  const [sex, setSex] = useState<'Male' | 'Female'>('Female');
  const [scenarioId, setScenarioId] = useState(scenarios[0]?.id ?? '');
  const [enabled, setEnabled] = useState<Record<InternalSystemId, boolean>>(DEFAULT_ENABLED);
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(() => new Set());
  const [expandedSystems, setExpandedSystems] = useState<Set<InternalSystemId>>(
    () => new Set(['respiratory', 'cardiovascular', 'digestive'])
  );
  const [expandedRegions, setExpandedRegions] = useState<Set<BodyRegionId>>(
    () => new Set(['head_face', 'neck_throat', 'upper_body', 'lower_body'])
  );
  const [opacity, setOpacity] = useState(100);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [regionId, setRegionId] = useState<string | null>(null);
  const [hoverRegion, setHoverRegion] = useState<string | null>(null);
  const [externalReady, setExternalReady] = useState(0);
  const [choices, setChoices] = useState<string[]>([]);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [isolated, setIsolated] = useState(false);
  const [names, setNames] = useState<ListItem[]>([]);
  const [status, setStatus] = useState('Loading anatomy…');
  const [definitions, setDefinitions] = useState<Record<string, string>>({});
  const [label, setLabel] = useState<{ x: number; y: number; w: number; h: number; text: string } | null>(null);
  const [showDebug, setShowDebug] = useState(false);
  const [debugInfo, setDebugInfo] = useState<{
    structureId: string;
    anchorType: 'raycast' | 'curated' | 'surface';
    side: string;
    worldPos: string;
    screenPos: string;
    cameraPos: string;
  } | null>(null);

  const cameraViews = useRef<{
    external?: { position: THREE.Vector3; target: THREE.Vector3 };
    atlas?: { position: THREE.Vector3; target: THREE.Vector3 };
  }>({});
  const selectedRef = useRef<string | null>(null);
  const regionRef = useRef<string | null>(null);
  const modeRef = useRef(mode);
  const sexRef = useRef(sex);
  const showDebugRef = useRef(showDebug);
  const anchorTypeRef = useRef<'raycast' | 'curated' | 'surface'>('curated');
  const beforeIsolation = useRef<{ position: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  modeRef.current = mode;
  sexRef.current = sex;
  showDebugRef.current = showDebug;
  useEffect(() => {
    selectedRef.current = selectedId;
  }, [selectedId]);
  useEffect(() => {
    regionRef.current = regionId;
  }, [regionId]);

  useEffect(() => {
    fetch(`${ATLAS}definitions.json`)
      .then((response) => (response.ok ? response.json() : {}))
      .then(setDefinitions)
      .catch(() => setDefinitions({}));
  }, []);

  const selected = useMemo(
    () => names.find((item) => item.id === selectedId) ?? null,
    [names, selectedId]
  );
  const selectedRegion = useMemo(
    () => SURFACE_REGIONS.find((r) => r.id === regionId) ?? null,
    [regionId]
  );

  const filteredExternal = useMemo(
    () => SURFACE_REGIONS.filter((region) => matchesAnatomyQuery(region, query)),
    [query]
  );

  const filteredInternalBySystem = useMemo(() => {
    const map = new Map<InternalSystemId, ListItem[]>();
    for (const sys of INTERNAL_SYSTEMS) map.set(sys.id, []);
    for (const item of names) {
      if (matchesAnatomyQuery(item, query)) {
        map.get(item.system)?.push(item);
      }
    }
    return map;
  }, [names, query]);

  // Initialize Three.js scene, Draco GLTF atlas, and external body GLB
  useEffect(() => {
    const host = mount.current;
    if (!host) return;
    let disposed = false;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    } catch {
      setStatus('WebGL is unavailable on this device.');
      return;
    }

    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.3;
    renderer.setClearColor(0xf2f7fb);
    Object.assign(renderer.domElement.style, { width: '100%', height: '100%', display: 'block' });
    host.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0xa5b8c8, 2));
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(2, 3, 4);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xb5d8ec, 0.7);
    fill.position.set(-3, 2, -2);
    scene.add(fill);

    const camera = new THREE.PerspectiveCamera(42, 1, 0.01, 30);
    camera.position.set(0, 1.08, 4.5);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 0.92, 0);
    controls.minDistance = 0.25;
    controls.maxDistance = 8;
    controls.enablePan = true;

    // Cancel smooth camera lerp if the user interacts manually
    const onControlStart = () => {
      if (sceneRef.current) sceneRef.current.cameraGoal = null;
    };
    controls.addEventListener('start', onControlStart);

    const atlas = new THREE.Group();
    atlas.visible = modeRef.current === 'atlas';
    scene.add(atlas);
    const entries = new Map<string, Entry>();
    const target = new THREE.Vector3(0, 0.92, 0);

    const resize = () => {
      const w = host.clientWidth || 800;
      const h = host.clientHeight || 620;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const ctx = sceneRef.current;

      // Smooth damped camera transition toward focused target
      if (ctx?.cameraGoal) {
        camera.position.lerp(ctx.cameraGoal.position, 0.12);
        controls.target.lerp(ctx.cameraGoal.target, 0.12);
        if (
          camera.position.distanceTo(ctx.cameraGoal.position) < 0.015 &&
          controls.target.distanceTo(ctx.cameraGoal.target) < 0.015
        ) {
          camera.position.copy(ctx.cameraGoal.position);
          controls.target.copy(ctx.cameraGoal.target);
          ctx.cameraGoal = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      // Update world-anchored 3D locator pin every frame in TRUE PIXEL coordinates
      if (ctx) {
        const w = host.clientWidth || 800;
        const h = host.clientHeight || 620;
        let activeAnchor: THREE.Vector3 | null = null;
        let activeText = '';
        let activeId = '';
        let activeSide = 'midline';

        if (modeRef.current === 'atlas' && selectedRef.current) {
          const picked = ctx.entries.get(selectedRef.current);
          if (picked?.anchor) {
            activeAnchor = picked.anchor;
            activeText = picked.name;
            activeId = picked.id;
            activeSide = picked.side;
          }
        } else if (modeRef.current === 'external' && regionRef.current && ctx.externalAnchor) {
          const r = SURFACE_REGIONS.find((item) => item.id === regionRef.current);
          if (r) {
            activeAnchor = ctx.externalAnchor;
            activeText = r.name;
            activeId = r.id;
            activeSide = r.side;
          }
        }

        if (activeAnchor) {
          const projected = activeAnchor.clone().project(camera);
          if (projected.z >= -1 && projected.z <= 1) {
            const px = (projected.x + 1) * 0.5 * w;
            const py = (1 - projected.y) * 0.5 * h;
            setLabel({ x: px, y: py, w, h, text: activeText });
            if (showDebugRef.current) {
              setDebugInfo({
                structureId: activeId,
                anchorType: anchorTypeRef.current,
                side: activeSide,
                worldPos: `[${activeAnchor.x.toFixed(3)}, ${activeAnchor.y.toFixed(3)}, ${activeAnchor.z.toFixed(3)}]`,
                screenPos: `[${Math.round(px)}px, ${Math.round(py)}px]`,
                cameraPos: `[${camera.position.x.toFixed(2)}, ${camera.position.y.toFixed(2)}, ${camera.position.z.toFixed(2)}]`,
              });
            }
          } else {
            setLabel(null);
          }
        }
      }
    };
    tick();

    const cleanup = () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
          materials.forEach((mat) => mat.dispose());
        }
      });
      renderer.dispose();
      host.replaceChildren();
    };

    sceneRef.current = {
      scene,
      camera,
      controls,
      renderer,
      entries,
      atlas,
      external: null,
      isolationGroup: null,
      target,
      decal: null,
      externalAnchor: null,
      cameraGoal: null,
      cleanup,
    };

    const draco = new DRACOLoader();
    draco.setDecoderPath('/models/atlas/');
    const loader = new GLTFLoader();
    loader.setDRACOLoader(draco);

    Promise.allSettled(
      ATLAS_SOURCE_FILES.map(async (source) => {
        const gltf = await loader.loadAsync(`${ATLAS}${source.id}.glb`);
        if (disposed) return;
        gltf.scene.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          const anatomicalName =
            typeof obj.userData.za_name === 'string'
              ? obj.userData.za_name
              : typeof obj.parent?.userData.za_name === 'string'
                ? obj.parent.userData.za_name
                : obj.name.replaceAll('_', ' ');
          if (!anatomicalName || /^\?+$/.test(anatomicalName)) return;

          const systemId = classifyAtlasSystem(source.id, anatomicalName);
          const sysDef = INTERNAL_SYSTEMS.find((s) => s.id === systemId);
          const displayName = formatDisplayName(anatomicalName);
          const id = `${systemId}:${anatomicalName}`;
          obj.userData.organId = id;
          obj.userData.systemId = systemId;
          obj.material = new THREE.MeshStandardMaterial({
            color: sysDef?.color ?? source.color,
            roughness: 0.83,
            metalness: 0,
            side: THREE.DoubleSide,
          });
          obj.updateWorldMatrix(true, false);
          const position = obj.geometry.getAttribute('position');
          const bounds = new THREE.Box3().setFromBufferAttribute(position).applyMatrix4(obj.matrixWorld);
          const existing = entries.get(id);
          if (existing) {
            existing.objects.push(obj);
            existing.bounds.union(bounds);
          } else {
            entries.set(id, {
              id,
              name: displayName,
              system: systemId,
              bodyRegion: inferBodyRegion(anatomicalName, systemId),
              side: inferSide(anatomicalName),
              aliases: getAliasesForName(displayName),
              objects: [obj],
              bounds,
            });
          }
        });
        atlas.add(gltf.scene);
        setNames(
          Array.from(entries.values())
            .map(({ id, name, system, bodyRegion, side, aliases }) => ({
              id,
              name,
              system,
              bodyRegion,
              side,
              aliases,
            }))
            .sort((a, b) => a.name.localeCompare(b.name))
        );
      })
    ).then((results) => {
      if (disposed) return;
      // Add composite anatomical groups for major multi-mesh organs
      const groups: { id: string; name: string; system: InternalSystemId; members: string[] }[] = [
        {
          id: 'heart',
          name: 'Heart',
          system: 'cardiovascular',
          members: ['Left atrium', 'Right atrium', 'Left ventricle', 'Right ventricle'],
        },
        {
          id: 'left-lung',
          name: 'Left lung',
          system: 'respiratory',
          members: ['Inferior lobe of left lung', 'Superior lobe of left lung'],
        },
        {
          id: 'right-lung',
          name: 'Right lung',
          system: 'respiratory',
          members: ['Inferior lobe of right lung', 'Middle lobe of right lung', 'Superior lobe of right lung'],
        },
      ];
      groups.forEach((group) => {
        const members = group.members
          .map((m) => entries.get(`${group.system}:${m}`))
          .filter((entry): entry is Entry => Boolean(entry));
        if (members.length !== group.members.length) return;
        const bounds = new THREE.Box3();
        members.forEach((entry) => bounds.union(entry.bounds));
        entries.set(`group:${group.id}`, {
          id: `group:${group.id}`,
          name: group.name,
          system: group.system,
          bodyRegion: 'upper_body',
          side: inferSide(group.name),
          aliases: getAliasesForName(group.name),
          objects: members.flatMap((entry) => entry.objects),
          bounds,
        });
      });

      setNames(
        Array.from(entries.values())
          .map(({ id, name, system, bodyRegion, side, aliases }) => ({
            id,
            name,
            system,
            bodyRegion,
            side,
            aliases,
          }))
          .sort((a, b) => a.name.localeCompare(b.name))
      );
      setStatus(
        results.some((result) => result.status === 'rejected')
          ? 'Some anatomy files could not load.'
          : `${entries.size} selectable structures loaded · pending faculty validation`
      );
    });

    const outside = new GLTFLoader();
    outside.load(
      EXTERNAL[sex],
      (gltf) => {
        if (disposed) return;
        const body = gltf.scene;
        const box = new THREE.Box3().setFromObject(body);
        const height = box.max.y - box.min.y;
        body.scale.setScalar(1.75 / height);
        body.position.y = -box.min.y * body.scale.y;
        body.visible = modeRef.current === 'external';
        scene.add(body);
        if (sceneRef.current) sceneRef.current.external = body;
        setExternalReady((value) => value + 1);
      },
      undefined,
      () => {
        if (!disposed) setStatus('External model could not load.');
      }
    );

    return () => {
      cleanup();
      draco.dispose();
      sceneRef.current = null;
    };
  }, [sex]);

  // Mode switching: preserve gender, separate views, clear stale pin labels
  useEffect(() => {
    const ctx = sceneRef.current;
    if (!ctx) return;
    ctx.atlas.visible = mode === 'atlas' && !isolated;
    if (ctx.decal) ctx.decal.visible = mode === 'external' && Boolean(regionId);
    if (ctx.external) ctx.external.visible = mode === 'external';
    const saved = cameraViews.current[mode];
    if (saved) {
      ctx.cameraGoal = { position: saved.position.clone(), target: saved.target.clone() };
    } else {
      ctx.cameraGoal = {
        position: new THREE.Vector3(0, 1.05, mode === 'atlas' ? 4.2 : 4.5),
        target: new THREE.Vector3(0, 0.92, 0),
      };
    }
    setLabel(null);
  }, [mode, isolated, regionId]);

  // Visibility, opacity, and highlight management for internal atlas meshes
  useEffect(() => {
    const ctx = sceneRef.current;
    if (!ctx) return;
    const selectedObjects = new Set(ctx.entries.get(selectedId ?? '')?.objects ?? []);
    ctx.atlas.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const system = obj.userData.systemId as InternalSystemId | undefined;
        const organId = obj.userData.organId as string | undefined;
        const picked = selectedObjects.has(obj);
        const explicitlyHidden = organId ? hiddenIds.has(organId) : false;
        obj.visible = isolated
          ? false
          : Boolean(system && enabled[system] && !explicitlyHidden && !picked);
        const mat = obj.material as THREE.MeshStandardMaterial;
        mat.transparent = !picked && (opacity < 100 || selectedId !== null);
        mat.opacity = picked ? 1 : selectedId ? Math.min(opacity / 100, 0.14) : opacity / 100;
        mat.depthWrite = !mat.transparent;
        mat.emissive.setHex(picked ? 0x204d46 : 0x000000);
      }
    });
  }, [enabled, hiddenIds, opacity, selectedId, isolated, names]);

  // Isolation clone group so highlighted structure renders crisp & opaque above faded context
  useEffect(() => {
    const ctx = sceneRef.current;
    if (!ctx) return;
    if (ctx.isolationGroup) {
      ctx.scene.remove(ctx.isolationGroup);
      ctx.isolationGroup.traverse((obj) => {
        if (obj instanceof THREE.Mesh) (obj.material as THREE.Material).dispose();
      });
      ctx.isolationGroup = null;
    }
    ctx.atlas.visible = mode === 'atlas' && !isolated;
    if (mode !== 'atlas') return;
    const entry = ctx.entries.get(selectedId ?? '');
    if (!entry) return;
    const group = new THREE.Group();
    for (const object of entry.objects) {
      if (!(object instanceof THREE.Mesh)) continue;
      object.updateWorldMatrix(true, false);
      const clone = new THREE.Mesh(object.geometry, (object.material as THREE.Material).clone());
      clone.applyMatrix4(object.matrixWorld);
      group.add(clone);
    }
    ctx.scene.add(group); ctx.isolationGroup = group;
  }, [isolated, selectedId, mode, names]);

  const choose = (id: string, surfacePoint?: THREE.Vector3) => {
    const ctx = sceneRef.current; const entry = ctx?.entries.get(id);
    if (!ctx || !entry) return;
    setSelectedId(id); setIsolated(false);
    const match = regionForInternal(entry.name); setRegionId(match?.id ?? null);
    entry.bounds.makeEmpty(); entry.objects.forEach((object) => entry.bounds.union(new THREE.Box3().setFromObject(object, true)));
    const center = entry.bounds.getCenter(new THREE.Vector3());
    entry.anchor = surfacePoint?.clone();
    setLabel(null);
    ctx.target.copy(center); ctx.controls.target.copy(center);
    const extent = entry.bounds.getSize(new THREE.Vector3()).length();
    const distance = Math.max(0.95, Math.min(2.4, extent * 4.5));
    ctx.camera.position.copy(center).add(new THREE.Vector3(0, extent * 0.25, distance));
    ctx.camera.lookAt(center);
    ctx.controls.update();
  };
  const beforeIsolation = useRef<{ position: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  useEffect(() => {
    const ctx = sceneRef.current;
    if (!ctx) return;
    const { camera, controls } = ctx;
    if (!isolated || mode !== 'atlas') {
      controls.minDistance = 0.25;
      controls.maxDistance = 8;
      camera.near = 0.01;
      camera.far = 30;
      camera.updateProjectionMatrix();
      if (!isolated) beforeIsolation.current = null;
      return;
    }
    const entry = ctx.entries.get(selectedId ?? '');
    if (!entry) return;
    const box = new THREE.Box3();
    for (const mesh of entry.objects) {
      mesh.updateWorldMatrix(true, false);
      box.expandByObject(mesh, true);
    }
    const { center, radius } = box.getBoundingSphere(new THREE.Sphere());
    if (!(radius > 0 && Number.isFinite(radius))) { setStatus('This structure has no valid 3D geometry to display.'); return; }
    beforeIsolation.current ??= { position: camera.position.clone(), target: controls.target.clone() };
    const fit = () => {
      const halfAngle = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.min(1, camera.aspect));
      const distance = 1.15 * radius / Math.sin(halfAngle);
      const direction = camera.position.clone().sub(controls.target).normalize();
      controls.minDistance = radius * 1.03;
      controls.maxDistance = Math.max(8, distance * 8);
      camera.near = radius * 0.01;
      camera.far = Math.max(30, distance + radius * 10);
      camera.updateProjectionMatrix();
      controls.target.copy(center);
      camera.position.copy(center).addScaledVector(direction, distance);
      controls.update();
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(ctx.renderer.domElement);
    return () => observer.disconnect();
  }, [isolated, selectedId, mode, names]);

  const toggleIsolation = () => {
    const ctx = sceneRef.current;
    const saved = beforeIsolation.current;
    if (isolated && ctx && saved) {
      ctx.controls.minDistance = 0.25;
      ctx.camera.position.copy(saved.position);
      ctx.controls.target.copy(saved.target);
      ctx.controls.update();
    }
    setIsolated(!isolated);
  };
  const reset = () => { const ctx = sceneRef.current; if (!ctx) return; if (ctx.decal) ctx.decal.visible = false; setSelectedId(null); setRegionId(null); setChoices([]); setIsolated(false); setOpacity(100); setEnabled({ visceral: true, cardiovascular: true, nervous: false, skeletal: true, muscular: false, joints: false, lymphatic: false }); ctx.target.set(0, 0.92, 0); ctx.controls.target.copy(ctx.target); ctx.camera.position.set(0, 1.05, 4.5); };
  const viewFrom = (side: 'Front' | 'Back' | 'Left' | 'Right') => {
    const ctx = sceneRef.current; if (!ctx) return;
    const distance = Math.max(isolated ? 0 : 1.4, ctx.camera.position.distanceTo(ctx.controls.target));
    const offset = side === 'Front' ? [0, 0, distance] : side === 'Back' ? [0, 0, -distance] : side === 'Left' ? [distance, 0, 0] : [-distance, 0, 0];
    ctx.camera.position.copy(ctx.controls.target).add(new THREE.Vector3(offset[0], offset[1], offset[2]));
    ctx.controls.update();
  };
  const zoom = (factor: number) => {
    const ctx = sceneRef.current; if (!ctx) return;
    const offset = ctx.camera.position.clone().sub(ctx.controls.target).multiplyScalar(factor);
    const distance = THREE.MathUtils.clamp(offset.length(), ctx.controls.minDistance, ctx.controls.maxDistance);
    ctx.camera.position.copy(ctx.controls.target).add(offset.setLength(distance)); ctx.controls.update();
  };
  const switchMode = (next: 'external' | 'atlas') => {
    const ctx = sceneRef.current;
    if (ctx && next !== mode) cameraViews.current[mode] = { position: ctx.camera.position.clone(), target: ctx.controls.target.clone() };
    setMode(next);
  };
  const selectRegion = (id: string) => {
    setRegionId(id); setChoices([]);
    const region = SURFACE_REGIONS.find((item) => item.id === id);
    const entry = region?.internal.map((name) => Array.from(sceneRef.current?.entries.values() ?? []).find((candidate) => candidate.name.toLowerCase() === name.toLowerCase())).find(Boolean);
    if (entry) { setSelectedId(entry.id); setEnabled((current) => ({ ...current, [entry.system]: true })); }
  };
  const surfaceHit = (event: React.MouseEvent<HTMLDivElement>) => {
    const ctx = sceneRef.current; if (!ctx?.external) return null;
    const rect = ctx.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1), ctx.camera);
    const hit = ray.intersectObject(ctx.external, true).find((item) => item.object instanceof THREE.Mesh);
    if (!hit) return null;
    const box = new THREE.Box3().setFromObject(ctx.external);
    const x = (hit.point.x - box.min.x) / (box.max.x - box.min.x);
    const y = (hit.point.y - box.min.y) / (box.max.y - box.min.y);
    const view = ctx.camera.position.z >= ctx.controls.target.z ? 'front' : 'back';
    return { hit, candidates: surfaceCandidates(x, y, view) };
  };
  const placeDecal = (hit: THREE.Intersection) => {
    const ctx = sceneRef.current; if (!ctx || !(hit.object instanceof THREE.Mesh)) return;
    if (ctx.decal) { ctx.scene.remove(ctx.decal); ctx.decal.geometry.dispose(); (ctx.decal.material as THREE.Material).dispose(); }
    const normal = hit.face?.normal.clone().transformDirection(hit.object.matrixWorld) ?? new THREE.Vector3(0, 0, 1);
    const orientation = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal));
    const decal = new THREE.Mesh(new DecalGeometry(hit.object, hit.point, orientation, new THREE.Vector3(0.16, 0.16, 0.04)), new THREE.MeshBasicMaterial({ color: 0x0d9488, transparent: true, opacity: 0.48, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    ctx.scene.add(decal); ctx.decal = decal;
  };
  // A reverse lookup uses a ray cast onto the actual skin mesh; the decal never floats in space.
  const projectRegion = (id: string) => {
    const ctx = sceneRef.current; const region = SURFACE_REGIONS.find((item) => item.id === id);
    if (!ctx?.external || !region) return;
    const box = new THREE.Box3().setFromObject(ctx.external);
    const x = box.min.x + (region.x[0] + region.x[1]) * 0.5 * (box.max.x - box.min.x);
    const y = box.min.y + (region.y[0] + region.y[1]) * 0.5 * (box.max.y - box.min.y);
    const origin = new THREE.Vector3(x, y, region.view === 'front' ? box.max.z + 1 : box.min.z - 1);
    const direction = new THREE.Vector3(0, 0, region.view === 'front' ? -1 : 1);
    const hit = new THREE.Raycaster(origin, direction).intersectObject(ctx.external, true).find((item) => item.object instanceof THREE.Mesh);
    if (hit) placeDecal(hit);
  };
  useEffect(() => { if (mode === 'external' && regionId && externalReady) projectRegion(regionId); }, [mode, regionId, externalReady]);
  const pickAt = (event: React.MouseEvent<HTMLDivElement>) => {
    const ctx = sceneRef.current; if (!ctx) return;
    if (mode === 'external') {
      const picked = surfaceHit(event); if (!picked || !picked.candidates.length) return;
      placeDecal(picked.hit);
      if (picked.candidates.length === 1) selectRegion(picked.candidates[0].id);
      else setChoices(picked.candidates.map((item) => item.id));
      return;
    }
    const rect = ctx.renderer.domElement.getBoundingClientRect();
    const point = new THREE.Vector2(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    const ray = new THREE.Raycaster(); ray.setFromCamera(point, ctx.camera);
    const hits = ray.intersectObject(ctx.atlas, true);
    const id = hits.find((hit) => hit.object.visible && hit.object.userData.organId)?.object.userData.organId as string | undefined;
    if (id) choose(id, hits.find((hit) => hit.object.visible && hit.object.userData.organId)?.point);
  };

  return <section className="space-y-3">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-xl font-bold text-slate-900">Anatomy Explorer</h1><p className="text-xs text-slate-600">Registered 3D reference atlas · educational use · pending faculty validation</p></div>
      <select aria-label="Clinical scenario" value={scenarioId} onChange={(event) => { const next = scenarios.find((item) => item.id === event.target.value); setScenarioId(event.target.value); if (next?.patient.sex === 'Male' || next?.patient.sex === 'Female') setSex(next.patient.sex); }} className="rounded-lg border border-slate-300 p-2 text-xs">{scenarios.map((item) => <option key={item.id} value={item.id}>{item.patient.name} — {item.title}</option>)}</select></header>
    <div className="flex flex-wrap gap-2"><button onClick={() => switchMode('external')} className={`rounded-lg px-3 py-2 text-xs ${mode === 'external' ? 'bg-blue-700 text-white' : 'bg-white border'}`}>External View</button><button onClick={() => switchMode('atlas')} className={`rounded-lg px-3 py-2 text-xs ${mode === 'atlas' ? 'bg-blue-700 text-white' : 'bg-white border'}`}>Internal View</button>
      {mode === 'external' && <select aria-label="External body model" value={sex} onChange={(event) => setSex(event.target.value as 'Male' | 'Female')} className="rounded-lg border p-2 text-xs"><option>Female</option><option>Male</option></select>}
      <button onClick={reset} className="rounded-lg border bg-white px-3 py-2 text-xs">Reset view</button><button onClick={() => zoom(0.8)} className="rounded-lg border bg-white px-3 py-2 text-xs">Zoom in</button><button onClick={() => zoom(1.25)} className="rounded-lg border bg-white px-3 py-2 text-xs">Zoom out</button>{(['Front', 'Back', 'Left', 'Right'] as const).map((side) => <button key={side} onClick={() => viewFrom(side)} className="rounded-lg border bg-white px-3 py-2 text-xs">{side}</button>)}<button onClick={() => mount.current?.parentElement?.requestFullscreen()} className="rounded-lg border bg-white px-3 py-2 text-xs">Fullscreen</button><button onClick={() => setLeftOpen(!leftOpen)} className="rounded-lg border bg-white px-3 py-2 text-xs">{leftOpen ? 'Hide' : 'Show'} structures</button><button onClick={() => setRightOpen(!rightOpen)} className="rounded-lg border bg-white px-3 py-2 text-xs">{rightOpen ? 'Hide' : 'Show'} details</button><span className="self-center text-xs text-slate-500">Drag rotate · wheel zoom · right drag pan · click select</span></div>
    <div className="grid gap-3" style={{ gridTemplateColumns: `${leftOpen ? '220px' : '0px'} minmax(0, 1fr) ${rightOpen ? '230px' : '0px'}` }}>
      {leftOpen && <aside className="rounded-xl border bg-white p-3 space-y-3"><h2 className="text-sm font-bold">Structures</h2><input aria-label="Search structures" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search anatomy" className="w-full rounded border p-2 text-xs" />
        {SYSTEMS.map((system) => <label key={system.id} className="flex items-center gap-2 text-xs"><input type="checkbox" checked={enabled[system.id]} onChange={(event) => setEnabled({ ...enabled, [system.id]: event.target.checked })} />{system.label}</label>)}
        <label className="block text-xs">Other structures opacity {opacity}%<input type="range" min="10" max="100" value={opacity} onChange={(event) => setOpacity(Number(event.target.value))} className="w-full" /></label>
        <div className="max-h-72 overflow-auto space-y-1">{matches.map((item) => <button key={item.id} onClick={() => { if (mode === 'external') switchMode('atlas'); choose(item.id); }} className={`block w-full rounded px-2 py-1 text-left text-xs hover:bg-blue-50 ${selectedId === item.id ? 'bg-blue-100 text-blue-800' : ''}`}>{item.name}</button>)}</div>
      </aside>}
      <div onClick={pickAt} onPointerMove={(event) => { if (mode === 'external') setHoverRegion(surfaceHit(event)?.candidates.map((item) => item.name).join(' / ') || null); }} className={`relative h-[620px] overflow-hidden rounded-xl border bg-slate-100 ${mode === 'external' && hoverRegion ? 'cursor-pointer' : ''}`}><div ref={mount} className="h-full w-full" />{mode === 'external' && hoverRegion && <span className="pointer-events-none absolute left-3 top-3 rounded bg-slate-900/85 px-2 py-1 text-xs text-white">{hoverRegion}</span>}{choices.length > 0 && mode === 'external' && <div className="absolute bottom-3 left-3 rounded-lg border bg-white p-2 shadow"><p className="text-xs font-semibold">Choose a structure</p>{choices.map((id) => <button key={id} onClick={(event) => { event.stopPropagation(); selectRegion(id); }} className="block p-1 text-xs text-blue-700">{SURFACE_REGIONS.find((item) => item.id === id)?.name}</button>)}</div>}{selected && label && mode === 'atlas' && <><svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><line x1={label.x} y1={label.y} x2={Math.min(80, Math.max(2, label.x + 4))} y2={Math.min(90, Math.max(2, label.y - 4))} stroke="#0f766e" strokeWidth="0.35" /><circle cx={label.x} cy={label.y} r="0.7" fill="#0f766e" /></svg><div className="pointer-events-none absolute rounded bg-slate-900/90 px-2 py-1 text-xs text-white" style={{ left: `${Math.min(80, Math.max(2, label.x + 4))}%`, top: `${Math.min(90, Math.max(2, label.y - 4))}%` }}>{selected.name}</div></>}</div>
      {rightOpen && <aside className="rounded-xl border bg-white p-3 space-y-3"><h2 className="text-sm font-bold">Structure details</h2><p className="text-xs text-slate-600">{status}</p>
        {mode === 'external' && regionId && <><h3 className="font-semibold">{SURFACE_REGIONS.find((item) => item.id === regionId)?.name}</h3><p className="text-xs text-slate-600">Teaching surface projection; examination points may differ.</p><button onClick={() => switchMode('atlas')} className="rounded-lg border px-3 py-2 text-xs">View Internal Organ</button></>}
        {selected && mode === 'atlas' ? <><h3 className="font-semibold text-slate-900">{selected.name}</h3><p className="text-xs text-slate-600">{SYSTEMS.find((system) => system.id === selected.system)?.label}</p><button onClick={toggleIsolation} className="rounded-lg border px-3 py-2 text-xs">{isolated ? 'Restore anatomy' : 'Isolate structure'}</button>{regionId && <button onClick={() => switchMode('external')} className="rounded-lg border px-3 py-2 text-xs">View External Location</button>}{definitions[selected.name] && <p className="max-h-44 overflow-auto text-xs leading-relaxed text-slate-700">{definitions[selected.name]}</p>}<p className="text-xs text-slate-500">Reference anatomy · Not a patient finding</p></> : !regionId && <p className="text-xs text-slate-500">Select a visible mesh or search for a structure.</p>}
        <details className="text-xs text-slate-600"><summary className="cursor-pointer">Sources & Licensing</summary><p>Adult male reference atlas. External models are not anatomically registered to this atlas. Some meshes have non-commercial license terms.</p><a href="https://github.com/Z-Anatomy/Models-of-human-anatomy" className="text-xs text-blue-700 underline" target="_blank" rel="noreferrer">Z-Anatomy source and attribution</a></details></aside>}
    </div>
  </section>;
}
