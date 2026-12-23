import React, { useEffect, useRef, useState } from 'react';
import { Camera, Glasses, Info, Stethoscope } from 'lucide-react';
import type { ClinicalScenario } from '../../types/domain';
import { AnatomyExplorer as Patient3DView } from '../anatomy/AnatomyExplorer';
export { AnatomyExplorer as Patient3DView } from '../anatomy/AnatomyExplorer';

interface XRViewProps { scenarios: ClinicalScenario[] }

export const ARDemonstrationView: React.FC<XRViewProps> = ({ scenarios }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [webxrArSupported, setWebxrArSupported] = useState<boolean | null>(null);
  const [selectedExam, setSelectedExam] = useState<string | null>(null);

  const scenario = scenarios[0];

  useEffect(() => {
    const videoEl = videoRef.current;
    const nav = navigator as Navigator & { xr?: { isSessionSupported: (mode: string) => Promise<boolean> } };
    if (nav.xr?.isSessionSupported) {
      nav.xr
        .isSessionSupported('immersive-ar')
        .then((ok) => setWebxrArSupported(ok))
        .catch(() => setWebxrArSupported(false));
    } else {
      setWebxrArSupported(false);
    }

    return () => {
      if (videoEl?.srcObject) {
        const stream = videoEl.srcObject as MediaStream;
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const startCameraOverlay = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera access is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
    } catch {
      setCameraError('Camera permission was denied or no camera device was found.');
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-[#0F172A]">AR Demonstration</h1>
        <p className="text-xs text-slate-600 mt-0.5">
          Camera-overlay demonstration with explicit WebXR spatial AR capability detection.
        </p>
      </div>

      <div className="rounded-lg bg-[#EFF6FF] border border-blue-200 p-3.5 text-xs text-slate-700 flex gap-2.5">
        <Info className="h-4 w-4 text-[#1D4ED8] shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-[#0F172A]">
            WebXR Spatial AR Status:{' '}
            {webxrArSupported === null
              ? 'Checking…'
              : webxrArSupported
                ? 'Supported on this device'
                : 'Not supported on this browser/hardware — Camera-Overlay Demonstration mode'}
          </p>
          <p className="mt-0.5">
            This view provides a 2D camera-overlay demonstration with interactive examination controls rather than full spatial SLAM AR.
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={startCameraOverlay}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1E40AF] cursor-pointer"
          >
            <Camera className="h-4 w-4" />
            {cameraActive ? 'Camera Active' : 'Enable Camera Overlay'}
          </button>

          <div className="flex flex-wrap gap-2">
            {scenario?.examinations.slice(0, 3).map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => setSelectedExam(`${ex.name}: ${ex.finding}`)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Stethoscope className="h-3.5 w-3.5 text-[#0891B2]" />
                {ex.name}
              </button>
            ))}
          </div>
        </div>

        {cameraError && (
          <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
            {cameraError}
          </div>
        )}

        <div className="relative h-80 rounded-xl bg-slate-900 overflow-hidden flex items-center justify-center">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
          />
          {!cameraActive && (
            <p className="text-xs text-slate-300 px-4 text-center">
              Camera preview inactive. Click &ldquo;Enable Camera Overlay&rdquo; to test the overlay, or use the examination controls above.
            </p>
          )}
          <div className="absolute bottom-4 left-4 right-4 bg-white/95 backdrop-blur rounded-lg p-3 border border-slate-200 flex items-center justify-between gap-3">
            <div className="text-xs">
              <p className="font-bold text-[#0F172A]">
                Virtual Patient: {scenario?.patient.name} ({scenario?.patient.age}y)
              </p>
              <p className="text-slate-600">
                {selectedExam ?? scenario?.chiefComplaint}
              </p>
            </div>
            <span className="rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-medium text-[#1D4ED8] shrink-0">
              Overlay Demo
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const VRDemonstrationView: React.FC<XRViewProps> = ({ scenarios }) => {
  const [webxrVrSupported, setWebxrVrSupported] = useState<boolean | null>(null);
  const scenario = scenarios[0];

  useEffect(() => {
    const nav = navigator as Navigator & { xr?: { isSessionSupported: (mode: string) => Promise<boolean> } };
    if (nav.xr?.isSessionSupported) {
      nav.xr
        .isSessionSupported('immersive-vr')
        .then((ok) => setWebxrVrSupported(ok))
        .catch(() => setWebxrVrSupported(false));
    } else {
      setWebxrVrSupported(false);
    }
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-[#0F172A]">VR Demonstration</h1>
        <p className="text-xs text-slate-600 mt-0.5">
          Desktop 3D consultation room preview with honest WebXR VR headset detection.
        </p>
      </div>

      <div className="rounded-lg bg-[#EFF6FF] border border-blue-200 p-3.5 text-xs text-slate-700 flex gap-2.5">
        <Glasses className="h-4 w-4 text-[#1D4ED8] shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-[#0F172A]">
            WebXR VR Headset Status:{' '}
            {webxrVrSupported === null
              ? 'Checking…'
              : webxrVrSupported
                ? 'Compatible WebXR VR runtime detected'
                : 'No VR headset / WebXR immersive-vr runtime detected — showing Desktop 3D Room Preview'}
          </p>
          <p className="mt-0.5">
            Headset compatibility is not assumed without a connected WebXR device. Use the interactive 3D consultation room below on desktop.
          </p>
        </div>
      </div>

      <Patient3DView scenarios={[scenario]} />
    </div>
  );
};

