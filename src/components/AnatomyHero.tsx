import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

export function AnatomyHero() {
  const host = useRef<HTMLDivElement>(null);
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
    const model = new THREE.Group(); scene.add(model);
    const draco = new DRACOLoader(); draco.setDecoderPath('/models/atlas/');
    const loader = new GLTFLoader(); loader.setDRACOLoader(draco);
    let stopped = false;
    Promise.allSettled([
      loader.loadAsync('/models/atlas/skeletal.glb'),
      loader.loadAsync('/models/atlas/visceral.glb'),
    ]).then((layers) => {
      if (stopped) return;
      layers.forEach((layer, index) => {
        if (layer.status !== 'fulfilled') return;
        layer.value.scene.traverse((obj) => {
          if (!(obj instanceof THREE.Mesh)) return;
          obj.material = new THREE.MeshStandardMaterial({ color: index === 0 ? 0xe5d7c5 : 0xc97777, roughness: 0.78, side: THREE.DoubleSide });
        });
        model.add(layer.value.scene);
      });
    });
    const resize = () => { const w = element.clientWidth, h = element.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
    const observer = new ResizeObserver(resize); observer.observe(element); resize();
    let frame = 0;
    const animate = () => { frame = requestAnimationFrame(animate); model.rotation.y = Math.sin(performance.now() * 0.00023) * 0.22; renderer.render(scene, camera); };
    animate();
    return () => { stopped = true; cancelAnimationFrame(frame); observer.disconnect(); draco.dispose(); scene.traverse((obj) => { if (obj instanceof THREE.Mesh) { obj.geometry.dispose(); (obj.material as THREE.Material).dispose(); } }); renderer.dispose(); element.removeChild(renderer.domElement); };
  }, []);
  return <div ref={host} className="auth-model" role="img" aria-label="Three dimensional human anatomy preview" />;
}
