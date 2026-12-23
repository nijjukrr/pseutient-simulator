export type SurfaceRegion = { id: string; name: string; internal: string[]; side: 'midline' | 'left' | 'right'; view: 'front' | 'back'; x: [number, number]; y: [number, number]; examinations: string[] };

// Coordinates are fractions of the external model's bounding box. Left/right are the patient's.
// These are teaching projections, not clinical auscultation or percussion points.
export const SURFACE_REGIONS: SurfaceRegion[] = [
  { id: 'brain', name: 'Head / brain', internal: ['Brain', 'Cerebrum'], side: 'midline', view: 'front', x: [0.25, 0.75], y: [0.86, 1], examinations: ['Neurological examination'] },
  { id: 'throat', name: 'Anterior neck / throat', internal: ['Larynx', 'Pharynx', 'Trachea'], side: 'midline', view: 'front', x: [0.34, 0.66], y: [0.77, 0.87], examinations: ['Throat examination'] },
  { id: 'heart', name: 'Precordial chest / heart', internal: ['Heart'], side: 'left', view: 'front', x: [0.46, 0.68], y: [0.61, 0.76], examinations: ['Heart sounds'] },
  { id: 'left-lung', name: 'Left thorax / lung', internal: ['Left lung'], side: 'left', view: 'front', x: [0.51, 0.82], y: [0.59, 0.78], examinations: ['Lung sounds'] },
  { id: 'right-lung', name: 'Right thorax / lung', internal: ['Right lung'], side: 'right', view: 'front', x: [0.18, 0.49], y: [0.59, 0.78], examinations: ['Lung sounds'] },
  { id: 'liver', name: 'Right upper abdomen / liver', internal: ['Liver'], side: 'right', view: 'front', x: [0.22, 0.51], y: [0.42, 0.56], examinations: ['Abdominal examination'] },
  { id: 'stomach', name: 'Left upper abdomen / stomach', internal: ['Stomach'], side: 'left', view: 'front', x: [0.49, 0.72], y: [0.42, 0.56], examinations: ['Abdominal examination'] },
  { id: 'bladder', name: 'Lower central abdomen / bladder', internal: ['Urinary bladder', 'Bladder'], side: 'midline', view: 'front', x: [0.39, 0.61], y: [0.32, 0.42], examinations: ['Abdominal examination'] },
  { id: 'left-kidney', name: 'Left posterior flank / kidney', internal: ['Left kidney'], side: 'left', view: 'back', x: [0.52, 0.72], y: [0.42, 0.56], examinations: ['Kidney examination'] },
  { id: 'right-kidney', name: 'Right posterior flank / kidney', internal: ['Right kidney'], side: 'right', view: 'back', x: [0.28, 0.48], y: [0.42, 0.56], examinations: ['Kidney examination'] },
];

export function surfaceCandidates(x: number, y: number, view: 'front' | 'back') {
  return SURFACE_REGIONS.filter((region) => region.view === view && x >= region.x[0] && x <= region.x[1] && y >= region.y[0] && y <= region.y[1]);
}

export function regionForInternal(name: string) {
  return SURFACE_REGIONS.find((region) => region.internal.some((candidate) => candidate.toLowerCase() === name.toLowerCase()));
}
