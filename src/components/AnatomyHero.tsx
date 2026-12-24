import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

export type HeroLayer = 'overview' | 'skeleton' | 'organs' | 'nerves';

export function AnatomyHero({ layer = 'overview', resetSignal = 0 }: { layer?: HeroLayer; resetSignal?: number }) {
  const host = useRef<HTMLDivElement>(null);
  const layers = useRef<Record<string, THREE.Object3D>>({});
  const requestedLayer = useRef(layer);
  requestedLayer.current = layer;
  const requestedReset = useRef(resetSignal);
  requestedReset.current = resetSignal;
  useEffect(() => {
    Object.entries(layers.current).forEach(([name, group]) => { group.visible = layer === 'overview' ? name !== 'nerves' : layer === name; });
  }, [layer]);
  useEffect(() => {
    const element = host.current; if (!element) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); }
    catch { return; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.65;
    renderer.domElement.setAttribute('aria-hidden', 'true');
    element.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x314958, 2.6));
    const key = new THREE.DirectionalLight(0xffffff, 3); key.position.set(2, 3, 5); scene.add(key);
    const rim = new THREE.DirectionalLight(0x56e0d0, 2); rim.position.set(-2, 2, -3); scene.add(rim);
    const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 20);
    camera.position.set(0, 1.53, 1.75); camera.lookAt(0, 1.53, 0);
    const model = new THREE.Group(); model.position.y = 1.53; scene.add(model);
    const draco = new DRACOLoader(); draco.setDecoderPath('/models/atlas/');
    const loader = new GLTFLoader(); loader.setDRACOLoader(draco);
    let stopped = false;
    Promise.allSettled([
      loader.loadAsync('/models/atlas/skeletal.glb'),
      loader.loadAsync('/models/atlas/visceral.glb'),
      loader.loadAsync('/models/atlas/nervous.glb'),
    ]).then((loaded) => {
      if (stopped) return;
      loaded.forEach((result, index) => {
        if (result.status !== 'fulfilled') return;
        const name = ['skeleton', 'organs', 'nerves'][index];
        result.value.scene.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          obj.material = new THREE.MeshStandardMaterial({ color: [0xe5d7c5, 0xd98278, 0xe4b783][index], roughness: 0.76, side: THREE.DoubleSide });
        });
        layers.current[name] = result.value.scene;
        result.value.scene.visible = requestedLayer.current === 'overview' ? name !== 'nerves' : requestedLayer.current === name;
        result.value.scene.position.y = -1.53;
        model.add(result.value.scene);
      });
    });
    const resize = () => { const w = element.clientWidth, h = element.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
    const observer = new ResizeObserver(resize); observer.observe(element); resize();
    let angle = 0;
    let pitch = 0;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let interacted = false;
    let lastReset = requestedReset.current;
    const pointerDown = (event: PointerEvent) => {
      dragging = true;
      interacted = true;
      lastX = event.clientX;
      lastY = event.clientY;
      element.setPointerCapture(event.pointerId);
    };
    const pointerMove = (event: PointerEvent) => {
      if (!dragging) return;
      angle += (event.clientX - lastX) * 0.008;
      pitch = THREE.MathUtils.clamp(pitch + (event.clientY - lastY) * 0.005, -0.55, 0.55);
      lastX = event.clientX;
      lastY = event.clientY;
    };
    const pointerUp = () => { dragging = false; };
    const wheel = (event: WheelEvent) => { event.preventDefault(); interacted = true; camera.position.z = THREE.MathUtils.clamp(camera.position.z + event.deltaY * 0.002, 1.15, 3.4); };
    const keyDown = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); interacted = true; angle += event.key === 'ArrowLeft' ? -0.18 : 0.18; }
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') { event.preventDefault(); interacted = true; pitch = THREE.MathUtils.clamp(pitch + (event.key === 'ArrowUp' ? -0.12 : 0.12), -0.55, 0.55); }
      if (event.key === '+' || event.key === '=') { camera.position.z = Math.max(1.15, camera.position.z - 0.15); }
      if (event.key === '-') { camera.position.z = Math.min(3.4, camera.position.z + 0.15); }
    };
    element.addEventListener('pointerdown', pointerDown);
    element.addEventListener('pointermove', pointerMove);
    element.addEventListener('pointerup', pointerUp);
    element.addEventListener('pointercancel', pointerUp);
    element.addEventListener('wheel', wheel, { passive: false });
    element.addEventListener('keydown', keyDown);
    let frame = 0;
    const animate = () => { frame = requestAnimationFrame(animate); if (lastReset !== requestedReset.current) { lastReset = requestedReset.current; angle = 0; pitch = 0; camera.position.z = 1.75; interacted = false; } model.rotation.y = angle + (interacted ? 0 : Math.sin(performance.now() * 0.00023) * 0.12); model.rotation.x = pitch; renderer.render(scene, camera); };
    animate();
    return () => { stopped = true; cancelAnimationFrame(frame); observer.disconnect(); element.removeEventListener('pointerdown', pointerDown); element.removeEventListener('pointermove', pointerMove); element.removeEventListener('pointerup', pointerUp); element.removeEventListener('pointercancel', pointerUp); element.removeEventListener('wheel', wheel); element.removeEventListener('keydown', keyDown); draco.dispose(); layers.current = {}; scene.traverse((obj) => { if (obj instanceof THREE.Mesh) { obj.geometry.dispose(); (obj.material as THREE.Material).dispose(); } }); renderer.dispose(); element.removeChild(renderer.domElement); };
  }, []);
  return <div ref={host} className="auth-model" role="group" tabIndex={0} aria-label="Interactive three dimensional anatomy. Drag to rotate, scroll to zoom, or use arrow keys." />;
}
