import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff, ScanFace, ScanLine, Hand } from 'lucide-react';
import type { HolisticLandmarker, HolisticLandmarkerResult, NormalizedLandmark } from '@mediapipe/tasks-vision';
import { isUsablePoint, projectPoint, type Frame } from './overlayGeometry';
import './trackedAnatomy.css';

type ViewMode = 'full' | 'face' | 'hands';
type Segment = { start: number; end: number };
const MODEL_URL = '/models/ar/holistic_landmarker.task';
const WASM_URL = '/models/ar/wasm';

function drawSegments(ctx: CanvasRenderingContext2D, points: NormalizedLandmark[], segments: Segment[], frame: Frame, color: string, width: number, visibility = 0) {
  ctx.beginPath();
  for (const { start, end } of segments) {
    const a = points[start], b = points[end];
    if (!isUsablePoint(a, visibility) || !isUsablePoint(b, visibility)) continue;
    const pa = projectPoint(a, frame), pb = projectPoint(b, frame);
    ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function drawTorsoBones(ctx: CanvasRenderingContext2D, pose: NormalizedLandmark[], frame: Frame) {
  if (![11, 12, 23, 24].every((index) => isUsablePoint(pose[index], 0.55))) return;
  const shoulders = [projectPoint(pose[11], frame), projectPoint(pose[12], frame)];
  const hips = [projectPoint(pose[23], frame), projectPoint(pose[24], frame)];
  const centerX = (shoulders[0].x + shoulders[1].x) / 2;
  const top = (shoulders[0].y + shoulders[1].y) / 2;
  const bottom = (hips[0].y + hips[1].y) / 2;
  const halfWidth = Math.abs(shoulders[0].x - shoulders[1].x) * 0.48;
  if (bottom <= top || halfWidth < 10) return;
  const draw = (color: string, width: number) => {
    ctx.beginPath();
    ctx.moveTo(centerX, top + 4); ctx.lineTo(centerX, top + (bottom - top) * 0.65);
    for (let rib = 0; rib < 5; rib++) {
      const y = top + (bottom - top) * (0.18 + rib * 0.105);
      const reach = halfWidth * (0.9 - rib * 0.055);
      for (const side of [-1, 1]) {
        ctx.moveTo(centerX, y);
        ctx.bezierCurveTo(centerX + side * reach * 0.3, y + 9, centerX + side * reach * 0.8, y + 12, centerX + side * reach, y - 4);
      }
    }
    ctx.moveTo(hips[0].x, hips[0].y); ctx.quadraticCurveTo(centerX, bottom + (bottom - top) * 0.15, hips[1].x, hips[1].y);
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.stroke();
  };
  draw('rgba(8,43,56,.85)', 7);
  draw('rgba(238,252,246,.9)', 3.5);
}

function drawResult(ctx: CanvasRenderingContext2D, result: HolisticLandmarkerResult, frame: Frame, mode: ViewMode, api: typeof HolisticLandmarker) {
  const face = result.faceLandmarks[0];
  const pose = result.poseLandmarks[0];
  const hands = [...result.leftHandLandmarks, ...result.rightHandLandmarks];
  if (face && mode !== 'hands') {
    drawSegments(ctx, face, api.FACE_LANDMARKS_TESSELATION, frame, 'rgba(113,221,246,.17)', 0.7);
    drawSegments(ctx, face, api.FACE_LANDMARKS_FACE_OVAL, frame, 'rgba(5,31,46,.85)', 5);
    drawSegments(ctx, face, api.FACE_LANDMARKS_FACE_OVAL, frame, '#83edff', 2);
    for (const segments of [api.FACE_LANDMARKS_LEFT_EYE, api.FACE_LANDMARKS_RIGHT_EYE, api.FACE_LANDMARKS_LIPS]) {
      drawSegments(ctx, face, segments, frame, 'rgba(170,245,255,.85)', 1.3);
    }
  }
  if (pose && mode === 'full') {
    const body = api.POSE_CONNECTIONS.filter(({ start, end }) => start >= 11 && end >= 11);
    drawSegments(ctx, pose, body, frame, 'rgba(8,43,56,.85)', 12, 0.55);
    drawSegments(ctx, pose, body, frame, 'rgba(238,252,246,.88)', 7, 0.55);
    drawSegments(ctx, pose, body, frame, 'rgba(75,202,212,.85)', 1.4, 0.55);
    drawTorsoBones(ctx, pose, frame);
    for (const index of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) {
      const point = pose[index];
      if (!isUsablePoint(point, 0.55)) continue;
      const { x, y } = projectPoint(point, frame);
      ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fillStyle = '#e9fff1'; ctx.fill();
    }
  }
  if (mode !== 'face') for (const hand of hands) {
    drawSegments(ctx, hand, api.HAND_CONNECTIONS, frame, 'rgba(8,43,56,.85)', 6);
    drawSegments(ctx, hand, api.HAND_CONNECTIONS, frame, '#e7fff5', 3);
    drawSegments(ctx, hand, api.HAND_CONNECTIONS, frame, '#61d6df', 1);
  }
}

export function TrackedAnatomyOverlay() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<HolisticLandmarker | null>(null);
  const apiRef = useRef<typeof HolisticLandmarker | null>(null);
  const frameRef = useRef(0);
  const runRef = useRef(0);
  const modeRef = useRef<ViewMode>('full');
  const statusRef = useRef('');
  const [mode, setMode] = useState<ViewMode>('full');
  const [phase, setPhase] = useState<'idle' | 'loading' | 'tracking'>('idle');
  const [status, setStatus] = useState('Camera off');
  const [error, setError] = useState<string | null>(null);

  const stop = () => {
    runRef.current += 1;
    cancelAnimationFrame(frameRef.current);
    detectorRef.current?.close(); detectorRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop()); streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    const canvas = canvasRef.current;
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    setPhase('idle'); setStatus('Camera off'); statusRef.current = '';
  };

  useEffect(() => () => {
    runRef.current += 1;
    cancelAnimationFrame(frameRef.current);
    detectorRef.current?.close();
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia) { setError('Camera access is unavailable in this browser.'); return; }
    const run = ++runRef.current;
    setError(null); setPhase('loading'); setStatus('Opening camera…');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      if (run !== runRef.current) { stream.getTracks().forEach((track) => track.stop()); return; }
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) throw new Error('Camera preview unavailable');
      video.srcObject = stream;
      await video.play();
      setStatus('Loading body tracker…');
      const { FilesetResolver, HolisticLandmarker: Tracker } = await import('@mediapipe/tasks-vision');
      const vision = await FilesetResolver.forVisionTasks(WASM_URL);
      const detector = await Tracker.createFromOptions(vision, { baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' }, runningMode: 'VIDEO', minFaceDetectionConfidence: 0.55, minPoseDetectionConfidence: 0.55, minHandLandmarksConfidence: 0.55 });
      if (run !== runRef.current) { detector.close(); return; }
      detectorRef.current = detector; apiRef.current = Tracker;
      setPhase('tracking'); setStatus('Looking for a face and body…');
      let lastFrame = 0;
      const loop = (time: number) => {
        if (run !== runRef.current) return;
        frameRef.current = requestAnimationFrame(loop);
        if (time - lastFrame < 55 || video.readyState < 2 || !video.videoWidth) return;
        lastFrame = time;
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;
        const bounds = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const width = Math.round(bounds.width * dpr), height = Math.round(bounds.height * dpr);
        if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, bounds.width, bounds.height);
        try {
          const result = detector.detectForVideo(video, time);
          const frame = { width: bounds.width, height: bounds.height, videoWidth: video.videoWidth, videoHeight: video.videoHeight, mirrored: true };
          drawResult(ctx, result, frame, modeRef.current, Tracker);
          const next = [result.faceLandmarks.length && 'Face', result.poseLandmarks.length && 'Body', (result.leftHandLandmarks.length || result.rightHandLandmarks.length) && 'Hands'].filter(Boolean).join(' · ');
          const label = next ? `${next} tracked` : 'Looking for a face and body…';
          if (label !== statusRef.current) { statusRef.current = label; setStatus(label); }
        } catch { setError('Tracking paused. Restart the camera to try again.'); stop(); }
      };
      frameRef.current = requestAnimationFrame(loop);
    } catch {
      if (run !== runRef.current) return;
      stop();
      setError('Could not start camera tracking. Allow camera access and check your connection to load the tracking model.');
    }
  };

  const changeMode = (next: ViewMode) => { modeRef.current = next; setMode(next); };
  return <div className="ar-tracker">
    <div className="ar-tracker-controls"><div><span className="ar-tracker-kicker">LIVE ANATOMY GUIDE</span><h2>Track the person, not the screen.</h2><p>Face contours, hands, and a full body skeletal guide follow visible landmarks in real time.</p></div><button className="ar-camera-button" onClick={phase === 'idle' ? start : stop}>{phase === 'idle' ? <Camera size={17} /> : <CameraOff size={17} />}{phase === 'idle' ? 'Enable camera' : phase === 'loading' ? 'Cancel' : 'Stop camera'}</button></div>
    <div className="ar-tracker-stage"><video ref={videoRef} autoPlay playsInline muted /><canvas ref={canvasRef} aria-hidden="true" /><div className="ar-stage-top"><span className={phase === 'tracking' ? 'ar-on' : ''} />{status}</div>{phase === 'idle' && <div className="ar-stage-empty"><ScanLine size={42} /><strong>Your camera stays on this device</strong><span>Enable the camera to see anatomy guides follow you.</span></div>}<div className="ar-stage-bottom">LIVE LANDMARK PREVIEW <span>●</span> EDUCATIONAL GUIDE</div></div>
    <div className="ar-mode-row" aria-label="Anatomy overlay view"><button className={mode === 'full' ? 'active' : ''} onClick={() => changeMode('full')}><ScanLine size={16} /> Full body</button><button className={mode === 'face' ? 'active' : ''} onClick={() => changeMode('face')}><ScanFace size={16} /> Face</button><button className={mode === 'hands' ? 'active' : ''} onClick={() => changeMode('hands')}><Hand size={16} /> Hands</button></div>
    {error && <p className="ar-tracker-error" role="alert">{error}</p>}
    <p className="ar-tracker-note">The lines estimate visible surface landmarks. They do not show or diagnose actual bones. Step back until your whole body is in frame for the full body view.</p>
  </div>;
}
