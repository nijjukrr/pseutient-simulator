import React, { useEffect, useState } from 'react';
import { Glasses, Info, Stethoscope } from 'lucide-react';
import type { ClinicalScenario } from '../../types/domain';
import { AnatomyExplorer as Patient3DView } from '../anatomy/AnatomyExplorer';
import { TrackedAnatomyOverlay } from './TrackedAnatomyOverlay';
export { AnatomyExplorer as Patient3DView } from '../anatomy/AnatomyExplorer';

interface XRViewProps { scenarios: ClinicalScenario[] }

export const ARDemonstrationView: React.FC<XRViewProps> = ({ scenarios }) => {
  const [webxrArSupported, setWebxrArSupported] = useState<boolean | null>(null);
  const [selectedExam, setSelectedExam] = useState<string | null>(null);
  const scenario = scenarios[0];

  useEffect(() => {
    const nav = navigator as Navigator & { xr?: { isSessionSupported: (mode: string) => Promise<boolean> } };
    if (nav.xr?.isSessionSupported) nav.xr.isSessionSupported('immersive-ar').then(setWebxrArSupported).catch(() => setWebxrArSupported(false));
    else setWebxrArSupported(false);
  }, []);

  return <div className="space-y-4">
    <div><h1 className="text-xl font-bold text-[#0F172A]">AR Anatomy Guide</h1><p className="text-xs text-slate-600 mt-0.5">A live, landmark-based educational overlay that follows the person in the camera.</p></div>
    <TrackedAnatomyOverlay />
    <div className="rounded-lg bg-[#EFF6FF] border border-blue-200 p-3.5 text-xs text-slate-700 flex gap-2.5"><Info className="h-4 w-4 text-[#1D4ED8] shrink-0 mt-0.5" /><div><p className="font-semibold text-[#0F172A]">WebXR Spatial AR: {webxrArSupported === null ? 'Checking…' : webxrArSupported ? 'Supported on this device' : 'Not supported on this browser or device'}</p><p className="mt-0.5">The camera guide above follows detected 2D landmarks. It does not place 3D objects in physical space.</p></div></div>
    {scenario && <section className="bg-white border border-slate-200 rounded-xl p-5"><h2 className="text-sm font-semibold text-slate-800 mb-3">Case examination reference · {scenario.patient.name}</h2><div className="flex flex-wrap gap-2">{scenario.examinations.slice(0, 3).map((ex) => <button key={ex.id} type="button" onClick={() => setSelectedExam(`${ex.name}: ${ex.finding}`)} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"><Stethoscope size={14} />{ex.name}</button>)}</div><p className="mt-3 text-xs text-slate-600">{selectedExam ?? scenario.chiefComplaint}</p></section>}
  </div>;
};

export const VRDemonstrationView: React.FC<XRViewProps> = ({ scenarios }) => {
  const [webxrVrSupported, setWebxrVrSupported] = useState<boolean | null>(null);
  const scenario = scenarios[0];
  useEffect(() => {
    const nav = navigator as Navigator & { xr?: { isSessionSupported: (mode: string) => Promise<boolean> } };
    if (nav.xr?.isSessionSupported) nav.xr.isSessionSupported('immersive-vr').then(setWebxrVrSupported).catch(() => setWebxrVrSupported(false));
    else setWebxrVrSupported(false);
  }, []);
  return <div className="space-y-4"><div><h1 className="text-xl font-bold text-[#0F172A]">VR Demonstration</h1><p className="text-xs text-slate-600 mt-0.5">Desktop 3D consultation room preview with WebXR VR headset detection.</p></div><div className="rounded-lg bg-[#EFF6FF] border border-blue-200 p-3.5 text-xs text-slate-700 flex gap-2.5"><Glasses className="h-4 w-4 text-[#1D4ED8] shrink-0 mt-0.5" /><div><p className="font-semibold text-[#0F172A]">WebXR VR Headset Status: {webxrVrSupported === null ? 'Checking…' : webxrVrSupported ? 'Compatible WebXR VR runtime detected' : 'No VR headset or WebXR immersive-vr runtime detected'}</p><p className="mt-0.5">Use the interactive 3D consultation room below on desktop.</p></div></div>{scenario && <Patient3DView scenarios={[scenario]} />}</div>;
};
