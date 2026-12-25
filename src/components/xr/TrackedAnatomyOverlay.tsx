import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, CameraOff, ScanFace, ScanLine, Hand, Scissors, RotateCcw } from 'lucide-react';
import type { HolisticLandmarker, HolisticLandmarkerResult, NormalizedLandmark } from '@mediapipe/tasks-vision';
import { advance, cases, samples, sequence, type Point, type Region } from '../../sim/practice/cases';
import {
  computePinchState,
  getSurgerySquare,
  mapCanvasToSurgery,
  mapSurgeryToCanvas,
} from './arSurgeryEngine';
import { isUsablePoint, projectPoint, type Frame } from './overlayGeometry';
import './trackedAnatomy.css';

type ViewMode = 'full' | 'face' | 'hands' | 'surgery';
type Segment = { start: number; end: number };
const MODEL_URL = '/models/ar/holistic_landmarker.task';
const WASM_URL = '/models/ar/wasm';
const SURGERY_REGIONS: Region[] = ['Body', 'Heart', 'Brain', 'Thorax'];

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
  if (face && (mode === 'full' || mode === 'face')) {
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
  if (mode !== 'face') {
    for (const hand of hands) {
      drawSegments(ctx, hand, api.HAND_CONNECTIONS, frame, 'rgba(8,43,56,.85)', 6);
      drawSegments(ctx, hand, api.HAND_CONNECTIONS, frame, mode === 'surgery' ? 'rgba(167,243,208,.85)' : '#e7fff5', 2.5);
      drawSegments(ctx, hand, api.HAND_CONNECTIONS, frame, '#61d6df', 1);
    }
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

  // AR Surgery state (reuses exact same cases & sequence engine from src/sim/practice/cases.ts)
  const [region, setRegion] = useState<Region>('Body');
  const [exerciseIdx, setExerciseIdx] = useState(0);
  const [taskIdx, setTaskIdx] = useState(0);
  const [progressIdx, setProgressIdx] = useState(0);
  const [isPinching, setIsPinching] = useState(false);

  const activeExercise = cases[region][exerciseIdx] ?? cases[region][0];
  const tasks = useMemo(() => sequence(activeExercise), [activeExercise]);
  const taskTracks = useMemo(() => tasks.map((t) => samples(t.path)), [tasks]);
  const allComplete = taskIdx >= tasks.length;
  const activeTask = allComplete ? null : tasks[taskIdx];

  const surgeryRef = useRef({
    tasks,
    taskTracks,
    taskIdx: 0,
    progressIdx: 0,
    pinching: false,
    prevPoint: null as Point | null,
    cursor: null as { x: number; y: number } | null,
    mouseDown: false,
  });

  useEffect(() => {
    surgeryRef.current.tasks = tasks;
    surgeryRef.current.taskTracks = taskTracks;
    surgeryRef.current.taskIdx = taskIdx;
    surgeryRef.current.progressIdx = progressIdx;
  }, [tasks, taskTracks, taskIdx, progressIdx]);

  const resetOperation = () => {
    setTaskIdx(0);
    setProgressIdx(0);
    surgeryRef.current.taskIdx = 0;
    surgeryRef.current.progressIdx = 0;
    surgeryRef.current.prevPoint = null;
    surgeryRef.current.pinching = false;
    setIsPinching(false);
  };

  const applySurgicalInput = (px: number, py: number, engaged: boolean, w: number, h: number) => {
    const s = surgeryRef.current;
    s.cursor = { x: px, y: py };
    if (s.pinching !== engaged) {
      s.pinching = engaged;
      setIsPinching(engaged);
    }

    if (!engaged || s.taskIdx >= s.taskTracks.length) {
      s.prevPoint = null;
      return;
    }

    const pt = mapCanvasToSurgery(px, py, w, h);
    const from = s.prevPoint ?? pt;
    const track = s.taskTracks[s.taskIdx];
    const nextProg = advance(track, s.progressIdx, from, pt);
    s.prevPoint = pt;

    if (nextProg !== s.progressIdx) {
      s.progressIdx = nextProg;
      if (nextProg >= track.length) {
        s.taskIdx += 1;
        s.progressIdx = 0;
        s.prevPoint = null;
        setTaskIdx(s.taskIdx);
        setProgressIdx(0);
      } else {
        setProgressIdx(nextProg);
      }
    }
  };

  const drawSurgeryOverlay = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
    const sq = getSurgerySquare(w, h);
    const s = surgeryRef.current;

    // Subtle translucent surgical field frame
    ctx.save();
    ctx.strokeStyle = 'rgba(131, 237, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 6]);
    ctx.strokeRect(sq.ox, sq.oy, sq.size, sq.size);
    ctx.restore();

    // Target region marker
    const tgt = mapSurgeryToCanvas(activeExercise.x, activeExercise.y, w, h);
    ctx.beginPath();
    ctx.arc(tgt.x, tgt.y, 14, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Completed tasks trail
    for (let i = 0; i < s.taskIdx && i < s.taskTracks.length; i++) {
      const tr = s.taskTracks[i];
      if (tr.length < 2) continue;
      ctx.beginPath();
      tr.forEach(([tx, ty], idx) => {
        const p = mapSurgeryToCanvas(tx, ty, w, h);
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.85)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Active task dashed guide + completed progress
    const currTrack = s.taskTracks[s.taskIdx];
    const currTask = s.tasks[s.taskIdx];
    if (currTrack && currTrack.length > 0 && currTask) {
      ctx.save();
      ctx.beginPath();
      currTrack.forEach(([tx, ty], idx) => {
        const p = mapSurgeryToCanvas(tx, ty, w, h);
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)';
      ctx.lineWidth = 4;
      ctx.setLineDash([7, 7]);
      ctx.stroke();
      ctx.restore();

      if (s.progressIdx > 0) {
        ctx.beginPath();
        for (let i = 0; i <= Math.min(s.progressIdx, currTrack.length - 1); i++) {
          const p = mapSurgeryToCanvas(currTrack[i][0], currTrack[i][1], w, h);
          if (i === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      // Pulsing next point beacon
      const nextPt = currTrack[Math.min(s.progressIdx, currTrack.length - 1)];
      const beacon = mapSurgeryToCanvas(nextPt[0], nextPt[1], w, h);
      ctx.beginPath();
      ctx.arc(beacon.x, beacon.y, 10, 0, Math.PI * 2);
      ctx.fillStyle = s.pinching ? 'rgba(239, 68, 68, 0.9)' : 'rgba(56, 189, 248, 0.9)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }

    // Reticle cursor for fingertip / pointer
    if (s.cursor) {
      ctx.beginPath();
      ctx.arc(s.cursor.x, s.cursor.y, s.pinching ? 10 : 15, 0, Math.PI * 2);
      ctx.fillStyle = s.pinching ? 'rgba(239, 68, 68, 0.35)' : 'rgba(97, 214, 223, 0.25)';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = s.pinching ? '#ef4444' : '#61d6df';
      ctx.stroke();

      if (currTask) {
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(
          `${currTask.tool}${s.pinching ? ' (CUTTING)' : ' — Pinch to cut'}`,
          s.cursor.x + 18,
          s.cursor.y + 4
        );
      }
    }
  };

  // Keep surgery guide visible even when camera is off (allows mouse/touch testing)
  useEffect(() => {
    if (mode !== 'surgery' || phase === 'tracking') return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const bounds = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, bounds.width);
    const h = Math.max(1, bounds.height);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    drawSurgeryOverlay(ctx, w, h);
  });

  const stop = () => {
    runRef.current += 1;
    cancelAnimationFrame(frameRef.current);
    detectorRef.current?.close();
    detectorRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    const canvas = canvasRef.current;
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    setPhase('idle');
    setStatus('Camera off');
    statusRef.current = '';
  };

  useEffect(
    () => () => {
      runRef.current += 1;
      cancelAnimationFrame(frameRef.current);
      detectorRef.current?.close();
      streamRef.current?.getTracks().forEach((track) => track.stop());
    },
    []
  );

  const start = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Camera access is unavailable in this browser.');
      return;
    }
    const run = ++runRef.current;
    setError(null);
    setPhase('loading');
    setStatus('Opening camera…');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      if (run !== runRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) throw new Error('Camera preview unavailable');
      video.srcObject = stream;
      await video.play();
      setStatus('Loading hand & body tracker…');
      const { FilesetResolver, HolisticLandmarker: Tracker } = await import('@mediapipe/tasks-vision');
      const vision = await FilesetResolver.forVisionTasks(WASM_URL);
      const detector = await Tracker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
        runningMode: 'VIDEO',
        minFaceDetectionConfidence: 0.55,
        minPoseDetectionConfidence: 0.55,
        minHandLandmarksConfidence: 0.55,
      });
      if (run !== runRef.current) {
        detector.close();
        return;
      }
      detectorRef.current = detector;
      apiRef.current = Tracker;
      setPhase('tracking');
      setStatus('Looking for a face and hands…');
      let lastFrame = 0;
      const loop = (time: number) => {
        if (run !== runRef.current) return;
        frameRef.current = requestAnimationFrame(loop);
        if (time - lastFrame < 50 || video.readyState < 2 || !video.videoWidth) return;
        lastFrame = time;
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (!canvas || !ctx) return;
        const bounds = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const width = Math.round(bounds.width * dpr);
        const height = Math.round(bounds.height * dpr);
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, bounds.width, bounds.height);
        try {
          const result = detector.detectForVideo(video, time);
          const frame = {
            width: bounds.width,
            height: bounds.height,
            videoWidth: video.videoWidth,
            videoHeight: video.videoHeight,
            mirrored: true,
          };
          drawResult(ctx, result, frame, modeRef.current, Tracker);

          if (modeRef.current === 'surgery') {
            const hand = result.rightHandLandmarks[0] ?? result.leftHandLandmarks[0];
            if (hand) {
              const tip = projectPoint(hand[8], frame);
              const { pinching } = computePinchState(hand[4], hand[8], surgeryRef.current.pinching);
              applySurgicalInput(tip.x, tip.y, pinching, bounds.width, bounds.height);
            } else if (!surgeryRef.current.mouseDown) {
              surgeryRef.current.prevPoint = null;
              if (surgeryRef.current.pinching) {
                surgeryRef.current.pinching = false;
                setIsPinching(false);
              }
            }
            drawSurgeryOverlay(ctx, bounds.width, bounds.height);
          }

          const next = [
            result.faceLandmarks.length && 'Face',
            result.poseLandmarks.length && 'Body',
            (result.leftHandLandmarks.length || result.rightHandLandmarks.length) && 'Hands',
          ]
            .filter(Boolean)
            .join(' · ');
          const label = next ? `${next} tracked` : 'Looking for a face and hands…';
          if (label !== statusRef.current) {
            statusRef.current = label;
            setStatus(label);
          }
        } catch {
          setError('Tracking paused. Restart the camera to try again.');
          stop();
        }
      };
      frameRef.current = requestAnimationFrame(loop);
    } catch {
      if (run !== runRef.current) return;
      stop();
      setError('Could not start camera tracking. Allow camera access and check your connection to load the tracking model.');
    }
  };

  const changeMode = (next: ViewMode) => {
    modeRef.current = next;
    setMode(next);
  };

  const handleStagePointer = (e: React.PointerEvent<HTMLDivElement>, active: boolean) => {
    if (mode !== 'surgery') return;
    const bounds = e.currentTarget.getBoundingClientRect();
    applySurgicalInput(e.clientX - bounds.left, e.clientY - bounds.top, active, bounds.width, bounds.height);
  };

  return (
    <div className="ar-tracker">
      <div className="ar-tracker-controls">
        <div>
          <span className="ar-tracker-kicker">
            {mode === 'surgery' ? 'WEBCAM HAND-GESTURE SURGERY' : 'LIVE ANATOMY GUIDE'}
          </span>
          <h2>
            {mode === 'surgery'
              ? 'Pinch in mid-air to cut & stitch.'
              : 'Track the person, not the screen.'}
          </h2>
          <p>
            {mode === 'surgery'
              ? 'Uses local MediaPipe hand tracking (thumb + index pinch) over Body, Heart, Brain & Thorax operations.'
              : 'Face contours, hands, and a full body skeletal guide follow visible landmarks in real time.'}
          </p>
        </div>
        <button className="ar-camera-button" onClick={phase === 'idle' ? start : stop}>
          {phase === 'idle' ? <Camera size={17} /> : <CameraOff size={17} />}
          {phase === 'idle' ? 'Enable camera' : phase === 'loading' ? 'Cancel' : 'Stop camera'}
        </button>
      </div>

      {/* AR Surgery Operation Selector */}
      {mode === 'surgery' && (
        <div className="mb-3 rounded-xl border border-slate-200 bg-white p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Surgery region"
              value={region}
              onChange={(e) => {
                setRegion(e.target.value as Region);
                setExerciseIdx(0);
                resetOperation();
              }}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5 font-medium"
            >
              {SURGERY_REGIONS.map((r) => (
                <option key={r} value={r}>
                  {r} Surgery
                </option>
              ))}
            </select>

            <select
              aria-label="Surgery operation"
              value={exerciseIdx}
              onChange={(e) => {
                setExerciseIdx(Number(e.target.value));
                resetOperation();
              }}
              className="rounded-lg border border-slate-300 px-2.5 py-1.5"
            >
              {cases[region].map((c, idx) => (
                <option key={c.name} value={idx}>
                  {c.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={resetOperation}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw size={13} />
              Reset
            </button>
          </div>

          <div className="flex items-center gap-2 font-medium">
            {allComplete ? (
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-emerald-800">
                Operation complete ({tasks.length}/{tasks.length})
              </span>
            ) : (
              <>
                <span className="rounded-full bg-[#EFF6FF] border border-blue-200 px-2.5 py-1 text-[#1D4ED8]">
                  {activeTask?.tool} · {activeTask?.title}
                </span>
                <span className="text-slate-500 font-mono">
                  {taskIdx + 1}/{tasks.length}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    isPinching ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {isPinching ? 'CUTTING' : 'PINCH'}
                </span>
              </>
            )}
          </div>
        </div>
      )}

      <div
        className="ar-tracker-stage"
        onPointerDown={(e) => {
          surgeryRef.current.mouseDown = true;
          handleStagePointer(e, true);
        }}
        onPointerMove={(e) => handleStagePointer(e, surgeryRef.current.mouseDown)}
        onPointerUp={(e) => {
          surgeryRef.current.mouseDown = false;
          handleStagePointer(e, false);
        }}
        onPointerLeave={() => {
          surgeryRef.current.mouseDown = false;
        }}
      >
        <video ref={videoRef} autoPlay playsInline muted />
        <canvas ref={canvasRef} aria-hidden="true" />
        <div className="ar-stage-top">
          <span className={phase === 'tracking' ? 'ar-on' : ''} />
          {status}
        </div>
        {phase === 'idle' && mode !== 'surgery' && (
          <div className="ar-stage-empty">
            <ScanLine size={42} />
            <strong>Your camera stays on this device</strong>
            <span>Enable the camera to see anatomy guides follow you.</span>
          </div>
        )}
        <div className="ar-stage-bottom">
          {mode === 'surgery'
            ? 'MEDIA PIPE HAND-PINCH SURGERY (OR DRAG MOUSE TO TEST)'
            : 'LIVE LANDMARK PREVIEW'}{' '}
          <span>●</span> EDUCATIONAL GUIDE
        </div>
      </div>

      <div className="ar-mode-row" aria-label="Anatomy overlay view">
        <button className={mode === 'full' ? 'active' : ''} onClick={() => changeMode('full')}>
          <ScanLine size={16} /> Full body
        </button>
        <button className={mode === 'face' ? 'active' : ''} onClick={() => changeMode('face')}>
          <ScanFace size={16} /> Face
        </button>
        <button className={mode === 'hands' ? 'active' : ''} onClick={() => changeMode('hands')}>
          <Hand size={16} /> Hands
        </button>
        <button className={mode === 'surgery' ? 'active' : ''} onClick={() => changeMode('surgery')}>
          <Scissors size={16} /> AR Surgery
        </button>
      </div>

      {error && (
        <p className="ar-tracker-error" role="alert">
          {error}
        </p>
      )}
      <p className="ar-tracker-note">
        {mode === 'surgery'
          ? 'Hold up one hand in front of the camera. Pinch your thumb and index finger together to cut, snip, pull, or stitch along the dashed amber guide line. You can also drag with a mouse or touch to test without a camera.'
          : 'The lines estimate visible surface landmarks. They do not show or diagnose actual bones. Step back until your whole body is in frame for the full body view.'}
      </p>
    </div>
  );
}
