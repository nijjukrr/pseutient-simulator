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
    ctx.scene.add(group);
    ctx.isolationGroup = group;
  }, [isolated, selectedId, mode, names]);

  // Camera framing during isolation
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
    if (!(radius > 0 && Number.isFinite(radius))) {
      setStatus('This structure has no valid 3D geometry to display.');
      return;
    }
    beforeIsolation.current ??= {
      position: camera.position.clone(),
      target: controls.target.clone(),
    };
    const halfAngle = Math.atan(
      Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.min(1, camera.aspect)
    );
    const distance = (1.2 * radius) / Math.sin(halfAngle);
    const direction = camera.position.clone().sub(controls.target).normalize();
    controls.minDistance = radius * 1.03;
    controls.maxDistance = Math.max(8, distance * 8);
    camera.near = radius * 0.01;
    camera.far = Math.max(30, distance + radius * 10);
    camera.updateProjectionMatrix();
    ctx.cameraGoal = {
      position: center.clone().addScaledVector(direction, distance),
      target: center.clone(),
    };
  }, [isolated, selectedId, mode, names]);

  const placeDecal = (hit: THREE.Intersection, regionSize = 0.14) => {
    const ctx = sceneRef.current;
    if (!ctx || !(hit.object instanceof THREE.Mesh)) return;
    if (ctx.decal) {
      ctx.scene.remove(ctx.decal);
      ctx.decal.geometry.dispose();
      (ctx.decal.material as THREE.Material).dispose();
    }
    const normal =
      hit.face?.normal.clone().transformDirection(hit.object.matrixWorld) ??
      new THREE.Vector3(0, 0, 1);
    const orientation = new THREE.Euler().setFromQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal)
    );
    const decal = new THREE.Mesh(
      new DecalGeometry(
        hit.object,
        hit.point,
        orientation,
        new THREE.Vector3(regionSize, regionSize, 0.05)
      ),
      new THREE.MeshBasicMaterial({
        color: 0x0891b2,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
      })
    );
    ctx.scene.add(decal);
    ctx.decal = decal;
    ctx.externalAnchor = hit.point.clone();
  };

  const focusExternalRegion = (id: string, hitOverride?: THREE.Intersection) => {
    const ctx = sceneRef.current;
    const region = SURFACE_REGIONS.find((item) => item.id === id);
    if (!ctx?.external || !region) return;

    ctx.external.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(ctx.external);
    const anchorCfg = region.anchors[sexRef.current];
    let hit = hitOverride;

    if (!hit) {
      anchorTypeRef.current = 'curated';
      const ax = box.min.x + anchorCfg.x * (box.max.x - box.min.x);
      const ay = box.min.y + anchorCfg.y * (box.max.y - box.min.y);
      const midZ = (box.min.z + box.max.z) * 0.5;
      let origin: THREE.Vector3;
      let direction: THREE.Vector3;
      if (anchorCfg.view === 'back') {
        origin = new THREE.Vector3(ax, ay, box.min.z - 1);
        direction = new THREE.Vector3(0, 0, 1);
      } else if (anchorCfg.view === 'left') {
        origin = new THREE.Vector3(box.max.x + 1, ay, midZ);
        direction = new THREE.Vector3(-1, 0, 0);
      } else if (anchorCfg.view === 'right') {
        origin = new THREE.Vector3(box.min.x - 1, ay, midZ);
        direction = new THREE.Vector3(1, 0, 0);
      } else {
        origin = new THREE.Vector3(ax, ay, box.max.z + 1);
        direction = new THREE.Vector3(0, 0, -1);
      }
      hit = new THREE.Raycaster(origin, direction)
        .intersectObject(ctx.external, true)
        .find((item) => item.object instanceof THREE.Mesh);
    } else {
      anchorTypeRef.current = 'raycast';
    }

    if (hit) {
      const decalSize = region.bodyRegion === 'head_face' ? 0.055 : 0.11;
      placeDecal(hit, decalSize);
      const dist = region.bodyRegion === 'head_face' ? 0.65 : 1.45;
      let offset: THREE.Vector3;
      if (anchorCfg.view === 'back') offset = new THREE.Vector3(0, 0.04, -dist);
      else if (anchorCfg.view === 'left') offset = new THREE.Vector3(dist, 0.03, 0.25);
      else if (anchorCfg.view === 'right') offset = new THREE.Vector3(-dist, 0.03, 0.25);
      else offset = new THREE.Vector3(0, 0.04, dist);

      ctx.cameraGoal = {
        target: hit.point.clone(),
        position: hit.point.clone().add(offset),
      };
    }
  };

  useEffect(() => {
    if (mode === 'external' && regionId && externalReady) {
      focusExternalRegion(regionId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, regionId, externalReady]);

  const chooseInternal = (id: string, surfacePoint?: THREE.Vector3) => {
    const ctx = sceneRef.current;
    const entry = ctx?.entries.get(id);
    if (!ctx || !entry) return;
    setSelectedId(id);
    setIsolated(false);
    setEnabled((curr) => ({ ...curr, [entry.system]: true }));
    setHiddenIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    const match = regionForInternal(entry.name);
    setRegionId(match?.id ?? null);

    anchorTypeRef.current = surfacePoint ? 'raycast' : 'curated';
    entry.bounds.makeEmpty();
    entry.objects.forEach((object) => {
      object.updateWorldMatrix(true, false);
      if (object instanceof THREE.Mesh) {
        const posAttr = object.geometry.getAttribute('position');
        if (posAttr) {
          const meshBox = new THREE.Box3()
            .setFromBufferAttribute(posAttr)
            .applyMatrix4(object.matrixWorld);
          entry.bounds.union(meshBox);
        }
      }
    });
    const center = entry.bounds.getCenter(new THREE.Vector3());
    entry.anchor = (surfacePoint ?? center).clone();
    const extent = entry.bounds.getSize(new THREE.Vector3()).length();
    const distance = Math.max(0.55, Math.min(2.2, extent * 4.2));
    ctx.cameraGoal = {
      target: center.clone(),
      position: center.clone().add(new THREE.Vector3(0, extent * 0.22, distance)),
    };
  };

  const selectRegion = (id: string, hitOverride?: THREE.Intersection) => {
    setRegionId(id);
    setChoices([]);
    focusExternalRegion(id, hitOverride);
    const region = SURFACE_REGIONS.find((item) => item.id === id);
    if (region) {
      const entry = region.internal
        .map((name) =>
          Array.from(sceneRef.current?.entries.values() ?? []).find(
            (candidate) => candidate.name.toLowerCase() === name.toLowerCase()
          )
        )
        .find(Boolean);
      setSelectedId(entry?.id ?? null);
    }
  };

  const surfaceHit = (event: React.MouseEvent<HTMLDivElement>) => {
    const ctx = sceneRef.current;
    if (!ctx?.external) return null;
    const rect = ctx.renderer.domElement.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(
      new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        -((event.clientY - rect.top) / rect.height) * 2 + 1
      ),
      ctx.camera
    );
    const hit = ray
      .intersectObject(ctx.external, true)
      .find((item) => item.object instanceof THREE.Mesh);
    if (!hit) return null;
    const box = new THREE.Box3().setFromObject(ctx.external);
    const x = (hit.point.x - box.min.x) / (box.max.x - box.min.x);
    const y = (hit.point.y - box.min.y) / (box.max.y - box.min.y);
    const view = ctx.camera.position.z >= ctx.controls.target.z ? 'front' : 'back';
    return { hit, candidates: surfaceCandidates(x, y, view, sexRef.current) };
  };

  const pickAt = (event: React.MouseEvent<HTMLDivElement>) => {
    const ctx = sceneRef.current;
    if (!ctx) return;
    if (mode === 'external') {
      const picked = surfaceHit(event);
      if (!picked || !picked.candidates.length) return;
      if (picked.candidates.length === 1) {
        selectRegion(picked.candidates[0].id, picked.hit);
      } else {
        placeDecal(picked.hit);
        setChoices(picked.candidates.map((item) => item.id));
      }
      return;
    }

    const rect = ctx.renderer.domElement.getBoundingClientRect();
    const point = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(point, ctx.camera);
    const hits = ray.intersectObject(ctx.atlas, true);
    const found = hits.find((hit) => hit.object.visible && hit.object.userData.organId);
    const id = found?.object.userData.organId as string | undefined;
    if (id) chooseInternal(id, found?.point);
  };

  const reset = () => {
    const ctx = sceneRef.current;
    if (!ctx) return;
    if (ctx.decal) ctx.decal.visible = false;
    ctx.externalAnchor = null;
    setSelectedId(null);
    setRegionId(null);
    setChoices([]);
    setIsolated(false);
    setHiddenIds(new Set());
    setOpacity(100);
    setLabel(null);
    setEnabled(DEFAULT_ENABLED);
    ctx.cameraGoal = {
      target: new THREE.Vector3(0, 0.92, 0),
      position: new THREE.Vector3(0, 1.05, mode === 'atlas' ? 4.2 : 4.5),
    };
  };

  const viewFrom = (side: 'Front' | 'Back' | 'Left' | 'Right') => {
    const ctx = sceneRef.current;
    if (!ctx) return;
    const distance = Math.max(isolated ? 0 : 1.4, ctx.camera.position.distanceTo(ctx.controls.target));
    const offset =
      side === 'Front'
        ? [0, 0, distance]
        : side === 'Back'
          ? [0, 0, -distance]
          : side === 'Left'
            ? [distance, 0, 0]
            : [-distance, 0, 0];
    ctx.cameraGoal = {
      target: ctx.controls.target.clone(),
      position: ctx.controls.target.clone().add(new THREE.Vector3(offset[0], offset[1], offset[2])),
    };
  };

  const zoom = (factor: number) => {
    const ctx = sceneRef.current;
    if (!ctx) return;
    const offset = ctx.camera.position.clone().sub(ctx.controls.target).multiplyScalar(factor);
    const distance = THREE.MathUtils.clamp(
      offset.length(),
      ctx.controls.minDistance,
      ctx.controls.maxDistance
    );
    ctx.cameraGoal = {
      target: ctx.controls.target.clone(),
      position: ctx.controls.target.clone().add(offset.setLength(distance)),
    };
  };

  const switchMode = (next: 'external' | 'atlas') => {
    const ctx = sceneRef.current;
    if (ctx && next !== mode) {
      cameraViews.current[mode] = {
        position: ctx.camera.position.clone(),
        target: ctx.controls.target.clone(),
      };
    }
    setChoices([]);
    setMode(next);
  };

  const toggleIsolation = () => {
    const ctx = sceneRef.current;
    const saved = beforeIsolation.current;
    if (isolated && ctx && saved) {
      ctx.controls.minDistance = 0.25;
      ctx.cameraGoal = {
        position: saved.position.clone(),
        target: saved.target.clone(),
      };
    }
    setIsolated(!isolated);
  };

  const toggleSystemExpand = (sysId: InternalSystemId) => {
    setExpandedSystems((prev) => {
      const next = new Set(prev);
      if (next.has(sysId)) next.delete(sysId);
      else next.add(sysId);
      return next;
    });
  };

  const toggleRegionExpand = (regId: BodyRegionId) => {
    setExpandedRegions((prev) => {
      const next = new Set(prev);
      if (next.has(regId)) next.delete(regId);
      else next.add(regId);
      return next;
    });
  };

  const toggleHideItem = (id: string) => {
    setHiddenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else {
        next.add(id);
        if (selectedRef.current === id) {
          setSelectedId(null);
          setLabel(null);
        }
      }
      return next;
    });
  };

  return (
    <section className="space-y-3">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Anatomy Explorer</h1>
          <p className="text-xs text-slate-600">
            Interactive 3D reference anatomy · educational use only · pending faculty validation
          </p>
        </div>
        <select
          aria-label="Clinical scenario"
          value={scenarioId}
          onChange={(event) => {
            const next = scenarios.find((item) => item.id === event.target.value);
            setScenarioId(event.target.value);
            if (next?.patient.sex === 'Male' || next?.patient.sex === 'Female') {
              setSex(next.patient.sex);
            }
          }}
          className="rounded-lg border border-slate-300 bg-white p-2 text-xs"
        >
          {scenarios.map((item) => (
            <option key={item.id} value={item.id}>
              {item.patient.name} — {item.title}
            </option>
          ))}
        </select>
      </header>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => switchMode('external')}
          className={`rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer ${
            mode === 'external'
              ? 'bg-[#1D4ED8] text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          External View
        </button>
        <button
          type="button"
          onClick={() => switchMode('atlas')}
          className={`rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer ${
            mode === 'atlas'
              ? 'bg-[#1D4ED8] text-white'
              : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          Internal View
        </button>

        <select
          aria-label="Body model sex"
          value={sex}
          onChange={(event) => setSex(event.target.value as 'Male' | 'Female')}
          className="rounded-lg border border-slate-300 bg-white p-2 text-xs"
        >
          <option value="Female">Female</option>
          <option value="Male">Male</option>
        </select>

        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset view
        </button>
        <button
          type="button"
          onClick={() => zoom(0.8)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
        >
          Zoom in
        </button>
        <button
          type="button"
          onClick={() => zoom(1.25)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
        >
          Zoom out
        </button>
        {(['Front', 'Back', 'Left', 'Right'] as const).map((side) => (
          <button
            key={side}
            type="button"
            onClick={() => viewFrom(side)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
          >
            {side}
          </button>
        ))}
        <button
          type="button"
          onClick={() => mount.current?.parentElement?.requestFullscreen()}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
        >
          Fullscreen
        </button>
        <button
          type="button"
          onClick={() => setLeftOpen(!leftOpen)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
        >
          {leftOpen ? 'Hide' : 'Show'} structures
        </button>
        <button
          type="button"
          onClick={() => setRightOpen(!rightOpen)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
        >
          {rightOpen ? 'Hide' : 'Show'} details
        </button>
        {import.meta.env.DEV && (
          <button
            type="button"
            onClick={() => setShowDebug((v) => !v)}
            className={`rounded-lg border px-2.5 py-2 text-xs cursor-pointer ${
              showDebug
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            3D Debug
          </button>
        )}
      </div>

      {/* Main 3-Column Anatomy Explorer */}
      <div
        className="grid gap-3"
        style={{
          gridTemplateColumns: `${leftOpen ? '250px' : '0px'} minmax(0, 1fr) ${rightOpen ? '250px' : '0px'}`,
        }}
      >
        {/* LEFT SIDEBAR: Context-aware External vs Internal */}
        {leftOpen && (
          <aside className="rounded-xl border border-slate-200 bg-white p-3 space-y-3 max-h-[620px] flex flex-col">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0F172A]">
                {mode === 'external' ? 'Surface Anatomy' : 'Internal Systems'}
              </h2>
              {mode === 'atlas' && (
                <button
                  type="button"
                  onClick={() => {
                    setEnabled(DEFAULT_ENABLED);
                    setHiddenIds(new Set());
                    setOpacity(100);
                  }}
                  className="text-[11px] font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                >
                  Reset layers
                </button>
              )}
            </div>

            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                aria-label="Search anatomical structures"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={mode === 'external' ? 'Search surface region…' : 'Search organ / alias…'}
                className="w-full rounded-lg border border-slate-300 pl-8 pr-2 py-1.5 text-xs"
              />
            </div>

            {mode === 'external' ? (
              <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                {BODY_REGION_ORDER.map((regId) => {
                  const items = filteredExternal.filter((r) => r.bodyRegion === regId);
                  if (items.length === 0) return null;
                  const open = expandedRegions.has(regId) || query.trim().length > 0;
                  return (
                    <div key={regId} className="border border-slate-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => toggleRegionExpand(regId)}
                        className="w-full flex items-center justify-between px-2.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                      >
                        <span>{BODY_REGION_LABELS[regId]}</span>
                        {open ? (
                          <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                        )}
                      </button>
                      {open && (
                        <div className="px-1.5 pb-1.5 space-y-0.5">
                          {items.map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => selectRegion(item.id)}
                              className={`block w-full rounded px-2 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                                regionId === item.id
                                  ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                                  : 'text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              {item.name}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
                {filteredExternal.length === 0 && (
                  <p className="text-xs text-slate-500 text-center py-4">
                    No matching external surface structures.
                  </p>
                )}
              </div>
            ) : (
              <>
                <label className="block text-[11px] font-medium text-slate-600">
                  Other structures opacity: {opacity}%
                  <input
                    type="range"
                    min="10"
                    max="100"
                    value={opacity}
                    onChange={(event) => setOpacity(Number(event.target.value))}
                    className="w-full mt-1"
                  />
                </label>

                <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
                  {INTERNAL_SYSTEMS.map((system) => {
                    const sysItems = filteredInternalBySystem.get(system.id) ?? [];
                    const open = expandedSystems.has(system.id) || (query.trim().length > 0 && sysItems.length > 0);
                    if (query.trim().length > 0 && sysItems.length === 0) return null;

                    return (
                      <div key={system.id} className="border border-slate-100 rounded-lg">
                        <div className="flex items-center justify-between px-2 py-1.5 gap-1 hover:bg-slate-50">
                          <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 cursor-pointer flex-1 min-w-0">
                            <input
                              type="checkbox"
                              checked={enabled[system.id]}
                              onChange={(event) =>
                                setEnabled({ ...enabled, [system.id]: event.target.checked })
                              }
                            />
                            <span className="truncate">{system.label}</span>
                            <span className="text-[10px] font-normal text-slate-400">
                              ({sysItems.length})
                            </span>
                          </label>
                          <button
                            type="button"
                            onClick={() => toggleSystemExpand(system.id)}
                            aria-label={`Toggle ${system.label} list`}
                            className="p-0.5 text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            {open ? (
                              <ChevronDown className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>

                        {open && (
                          <div className="px-1.5 pb-1.5 space-y-0.5 max-h-48 overflow-y-auto">
                            {system.note && (
                              <p className="text-[10px] text-amber-800 bg-amber-50 rounded px-2 py-1 mb-1">
                                {system.note}
                              </p>
                            )}
                            {sysItems.slice(0, 60).map((item) => {
                              const isHidden = hiddenIds.has(item.id);
                              return (
                                <div
                                  key={item.id}
                                  className={`flex items-center gap-1 rounded px-1.5 py-1 text-xs ${
                                    selectedId === item.id
                                      ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                                      : 'text-slate-700 hover:bg-slate-50'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() => chooseInternal(item.id)}
                                    className="flex-1 text-left truncate cursor-pointer"
                                  >
                                    {item.name}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => toggleHideItem(item.id)}
                                    aria-label={isHidden ? `Show ${item.name}` : `Hide ${item.name}`}
                                    className="text-slate-400 hover:text-slate-700 cursor-pointer"
                                  >
                                    {isHidden ? (
                                      <EyeOff className="h-3 w-3" />
                                    ) : (
                                      <Eye className="h-3 w-3" />
                                    )}
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </aside>
        )}

        {/* CENTER 3D VIEWPORT */}
        <div
          onClick={pickAt}
          onPointerMove={(event) => {
            if (mode === 'external') {
              setHoverRegion(
                surfaceHit(event)
                  ?.candidates.map((item) => item.name)
                  .join(' / ') || null
              );
            }
          }}
          className={`relative h-[620px] overflow-hidden rounded-xl border border-slate-200 bg-[#F2F7FB] ${
            mode === 'external' && hoverRegion ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
          }`}
        >
          <div ref={mount} className="h-full w-full" />

          {mode === 'external' && hoverRegion && (
            <span className="pointer-events-none absolute left-3 top-3 rounded-md bg-slate-900/85 px-2.5 py-1 text-xs text-white shadow">
              {hoverRegion}
            </span>
          )}

          {choices.length > 0 && mode === 'external' && (
            <div className="absolute bottom-3 left-3 rounded-lg border border-slate-200 bg-white p-2.5 shadow-md">
              <p className="text-xs font-semibold text-slate-800 mb-1">Overlapping regions:</p>
              {choices.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    selectRegion(id);
                  }}
                  className="block w-full text-left rounded px-2 py-1 text-xs text-[#1D4ED8] hover:bg-[#EFF6FF] cursor-pointer"
                >
                  {SURFACE_REGIONS.find((item) => item.id === id)?.name}
                </button>
              ))}
            </div>
          )}

          {/* Pixel-exact world-projected 3D pin locator */}
          {label && (
            <>
              <svg
                className="pointer-events-none absolute inset-0"
                width={label.w}
                height={label.h}
                aria-hidden="true"
              >
                <line
                  x1={label.x}
                  y1={label.y}
                  x2={Math.min(label.w - 140, Math.max(24, label.x + 36))}
                  y2={Math.min(label.h - 24, Math.max(24, label.y - 28))}
                  stroke="#0891b2"
                  strokeWidth="1.75"
                />
              </svg>
              <span
                className="pointer-events-none absolute h-3.5 w-3.5 rounded-full bg-[#0891B2] border-2 border-white shadow-md"
                style={{
                  left: `${label.x}px`,
                  top: `${label.y}px`,
                  transform: 'translate(-50%, -50%)',
                }}
              />
              <div
                className="pointer-events-none absolute rounded-md bg-slate-900/92 px-2.5 py-1 text-xs font-medium text-white shadow whitespace-nowrap"
                style={{
                  left: `${Math.min(label.w - 140, Math.max(24, label.x + 36))}px`,
                  top: `${Math.min(label.h - 24, Math.max(24, label.y - 28))}px`,
                  transform: 'translate(0, -50%)',
                }}
              >
                {label.text}
              </div>
            </>
          )}

          {/* Development-only 3D coordinate debug overlay */}
          {import.meta.env.DEV && showDebug && debugInfo && (
            <div className="pointer-events-none absolute left-3 bottom-3 rounded-lg bg-slate-900/90 text-[10px] font-mono text-sky-100 p-2.5 space-y-0.5 border border-sky-700">
              <div>ID: {debugInfo.structureId}</div>
              <div>Anchor: {debugInfo.anchorType} | Side: {debugInfo.side}</div>
              <div>World: {debugInfo.worldPos}</div>
              <div>Screen: {debugInfo.screenPos}</div>
              <div>Cam: {debugInfo.cameraPos}</div>
            </div>
          )}
        </div>

        {/* RIGHT DETAILS PANEL */}
        {rightOpen && (
          <aside className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3 max-h-[620px] overflow-y-auto">
            <h2 className="text-sm font-bold text-[#0F172A]">Structure Details</h2>
            <p className="text-[11px] text-slate-500">{status}</p>

            {mode === 'external' && selectedRegion ? (
              <div className="space-y-2.5 text-xs">
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A]">{selectedRegion.name}</h3>
                  <p className="text-[#0891B2] font-medium">
                    {BODY_REGION_LABELS[selectedRegion.bodyRegion]} · Side:{' '}
                    <span className="capitalize">{selectedRegion.side}</span>
                  </p>
                </div>
                <p className="text-slate-700 leading-relaxed">{selectedRegion.description}</p>
                {selectedRegion.examinations.length > 0 && (
                  <div>
                    <p className="font-semibold text-slate-600 mb-1">Related Examinations</p>
                    <ul className="list-disc pl-4 text-slate-700 space-y-0.5">
                      {selectedRegion.examinations.map((ex) => (
                        <li key={ex}>{ex}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {selected && (
                  <button
                    type="button"
                    onClick={() => switchMode('atlas')}
                    className="w-full rounded-lg bg-[#EFF6FF] border border-blue-200 px-3 py-2 text-xs font-semibold text-[#1D4ED8] hover:bg-blue-100 cursor-pointer"
                  >
                    Inspect Internal Anatomy ({selected.name})
                  </button>
                )}
                <p className="text-[10px] text-slate-500 pt-2 border-t border-slate-100">
                  External CC0 model is a single surface shell; regions map via raycast onto the skin mesh. Educational reference only.
                </p>
              </div>
            ) : mode === 'atlas' && selected ? (
              <div className="space-y-2.5 text-xs">
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A]">{selected.name}</h3>
                  <p className="text-[#0891B2] font-medium">
                    {INTERNAL_SYSTEMS.find((s) => s.id === selected.system)?.label} · Side:{' '}
                    <span className="capitalize">{selected.side}</span>
                  </p>
                  <p className="text-slate-500 mt-0.5">
                    Region: {BODY_REGION_LABELS[selected.bodyRegion]}
                  </p>
                </div>

                {selected.aliases.length > 0 && (
                  <p className="text-slate-600">
                    <span className="font-semibold">Also known as:</span>{' '}
                    {selected.aliases.join(', ')}
                  </p>
                )}

                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={toggleIsolation}
                    className="w-full rounded-lg bg-[#EFF6FF] border border-blue-200 px-3 py-2 text-xs font-semibold text-[#1D4ED8] hover:bg-blue-100 cursor-pointer"
                  >
                    {isolated ? 'Restore Full Anatomy' : 'Isolate Structure'}
                  </button>
                  {selectedRegion && (
                    <button
                      type="button"
                      onClick={() => switchMode('external')}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      View External Location
                    </button>
                  )}
                </div>

                {definitions[selected.name] && (
                  <div className="pt-2 border-t border-slate-100">
                    <p className="font-semibold text-slate-600 mb-1">Description</p>
                    <p className="max-h-44 overflow-y-auto leading-relaxed text-slate-700">
                      {definitions[selected.name]}
                    </p>
                  </div>
                )}

                <p className="text-[10px] text-slate-500 pt-2 border-t border-slate-100">
                  Reference adult male anatomy atlas · not a patient finding or diagnostic tool.
                  {sex === 'Female' &&
                    ' Female reproductive structures are not included in this bundled atlas.'}
                </p>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                Click any structure on the 3D model or choose one from the left sidebar to inspect its details.
              </p>
            )}
          </aside>
        )}
      </div>
    </section>
  );
}
