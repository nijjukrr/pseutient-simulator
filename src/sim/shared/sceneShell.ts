/**
 * Shared Three.js WebGL scene lifecycle helper for surgical simulator modules.
 *
 * Handles renderer creation with graceful fallback, resizing via ResizeObserver,
 * OrbitControls setup, requestAnimationFrame loop, WebGL context-loss handling,
 * and full recursive disposal of GPU resources on unmount.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export interface SceneShellOptions {
  container: HTMLElement;
  background?: number;
  fov?: number;
  near?: number;
  far?: number;
  cameraPosition?: [number, number, number];
  cameraTarget?: [number, number, number];
  minDistance?: number;
  maxDistance?: number;
  pixelRatioCap?: number;
  onFrame?: (dtSeconds: number, elapsedSeconds: number) => void;
  onContextLost?: () => void;
  onUnavailable?: (reason: string) => void;
}

export interface SceneShellHandle {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  renderer: THREE.WebGLRenderer;
  resetCamera: () => void;
  resize: () => void;
  dispose: () => void;
}

/** Dispose geometries, materials, and attached textures within a Three.js subtree. */
export function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
      obj.geometry?.dispose();
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of materials) {
        if (!mat) continue;
        // Dispose any texture maps attached to standard/basic materials
        const record = mat as unknown as Record<string, unknown>;
        for (const value of Object.values(record)) {
          if (value instanceof THREE.Texture) {
            value.dispose();
          }
        }
        mat.dispose();
      }
    }
  });
}

export function createSceneShell(options: SceneShellOptions): SceneShellHandle | null {
  const {
    container,
    background = 0x0b1220,
    fov = 42,
    near = 0.01,
    far = 200,
    cameraPosition = [0, 1.2, 4.2],
    cameraTarget = [0, 0.4, 0],
    minDistance = 0.4,
    maxDistance = 40,
    pixelRatioCap = 2,
    onFrame,
    onContextLost,
    onUnavailable,
  } = options;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  } catch (err) {
    onUnavailable?.(
      err instanceof Error
        ? `WebGL is unavailable: ${err.message}`
        : 'WebGL is unavailable in this browser environment.'
    );
    return null;
  }

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatioCap));
  renderer.setClearColor(background);

  const canvas = renderer.domElement;
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  container.replaceChildren(canvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(background);

  const initialW = container.clientWidth || 640;
  const initialH = container.clientHeight || 420;
  const camera = new THREE.PerspectiveCamera(fov, initialW / initialH, near, far);
  camera.position.set(cameraPosition[0], cameraPosition[1], cameraPosition[2]);

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.target.set(cameraTarget[0], cameraTarget[1], cameraTarget[2]);
  controls.minDistance = minDistance;
  controls.maxDistance = maxDistance;
  controls.update();

  const handleContextLost = (event: Event) => {
    event.preventDefault();
    onContextLost?.();
  };
  canvas.addEventListener('webglcontextlost', handleContextLost, false);

  const resize = () => {
    const w = container.clientWidth || 640;
    const h = container.clientHeight || 420;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };

  const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  observer?.observe(container);
  resize();

  const resetCamera = () => {
    camera.position.set(cameraPosition[0], cameraPosition[1], cameraPosition[2]);
    controls.target.set(cameraTarget[0], cameraTarget[1], cameraTarget[2]);
    controls.update();
  };

  let disposed = false;
  let frameId = 0;
  let prevTime = performance.now();
  const startTime = prevTime;

  const tick = (now: number) => {
    if (disposed) return;
    frameId = requestAnimationFrame(tick);
    const dt = Math.min(0.1, (now - prevTime) / 1000);
    prevTime = now;
    const elapsed = (now - startTime) / 1000;

    onFrame?.(dt, elapsed);
    controls.update();
    renderer.render(scene, camera);
  };
  frameId = requestAnimationFrame(tick);

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frameId);
    observer?.disconnect();
    canvas.removeEventListener('webglcontextlost', handleContextLost, false);
    controls.dispose();
    disposeObjectTree(scene);
    renderer.dispose();
    renderer.forceContextLoss?.();
    if (canvas.parentElement === container) {
      container.removeChild(canvas);
    }
  };

  return { scene, camera, controls, renderer, resetCamera, resize, dispose };
}
