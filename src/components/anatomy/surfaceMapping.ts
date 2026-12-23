import type { AnatomicalSide, BodyRegionId } from './anatomyRegistry';

export type ModelSex = 'Female' | 'Male';

export type NormalizedAnchor = {
  /** Normalized [0..1] X coordinate within the model's bounding box (0.5 = midline, >0.5 = patient left). */
  x: number;
  /** Normalized [0..1] Y coordinate within the model's bounding box (0 = soles of feet, 1 = crown of head). */
  y: number;
  /** Which ray direction hits this landmark cleanly. */
  view: 'front' | 'back' | 'left' | 'right';
};

export type SurfaceRegion = {
  id: string;
  name: string;
  bodyRegion: BodyRegionId;
  internal: string[];
  side: AnatomicalSide;
  view: 'front' | 'back';
  /** Generic fallback hit box (used for legacy tests and non-calibrated fallback). */
  x: [number, number];
  y: [number, number];
  /** Model-specific measured bounding-box anchors derived from actual GLB vertex slices. */
  anchors: Record<ModelSex, NormalizedAnchor>;
  /** Model-specific bounding boxes for accurate click hit-testing. */
  boxes: Record<ModelSex, { x: [number, number]; y: [number, number] }>;
  examinations: string[];
  description: string;
  aliases?: string[];
};

/**
 * Calibrated strictly from actual GLB vertex measurements:
 * - anatomy-female.glb: H=1.903, W=1.375 (wide A-pose, hands at ny≈0.14), nose tip ny=0.840, shoulders ny=0.74, feet ny=0.03
 * - anatomy-male.glb:   H=1.903, W=0.784 (arms closer, hands at ny≈0.44), nose tip ny=0.900, shoulders ny=0.82, feet ny=0.03
 * Patient left is +X (viewer's right when facing front +Z).
 */
export const SURFACE_REGIONS: SurfaceRegion[] = [
  // HEAD & FACE
  {
    id: 'brain',
    name: 'Head / scalp',
    bodyRegion: 'head_face',
    internal: ['Brain', 'Cerebrum'],
    side: 'midline',
    view: 'front',
    x: [0.38, 0.62],
    y: [0.92, 1.0],
    anchors: {
      Female: { x: 0.50, y: 0.945, view: 'front' },
      Male: { x: 0.50, y: 0.965, view: 'front' },
    },
    boxes: {
      Female: { x: [0.39, 0.61], y: [0.90, 1.0] },
      Male: { x: [0.39, 0.61], y: [0.94, 1.0] },
    },
    examinations: ['Neurological examination', 'Cranial inspection'],
    description: 'Superior cranial surface including scalp and forehead region.',
    aliases: ['scalp', 'forehead', 'head', 'cranium'],
  },
  {
    id: 'right-eye',
    name: 'Right eye',
    bodyRegion: 'head_face',
    internal: ['Right optic nerve', 'Optic chiasm.r'],
    side: 'right',
    view: 'front',
    x: [0.43, 0.495],
    y: [0.855, 0.89],
    anchors: {
      Female: { x: 0.472, y: 0.868, view: 'front' },
      Male: { x: 0.462, y: 0.920, view: 'front' },
    },
    boxes: {
      Female: { x: [0.435, 0.492], y: [0.855, 0.895] },
      Male: { x: [0.425, 0.490], y: [0.908, 0.940] },
    },
    examinations: ['Visual acuity & pupils', 'Fundoscopy'],
    description: 'Patient right orbital region including eyelids and visible ocular surface.',
    aliases: ['eye', 'orbit', 'right eyelid'],
  },
  {
    id: 'left-eye',
    name: 'Left eye',
    bodyRegion: 'head_face',
    internal: ['Left optic nerve', 'Optic chiasm.l'],
    side: 'left',
    view: 'front',
    x: [0.505, 0.57],
    y: [0.855, 0.89],
    anchors: {
      Female: { x: 0.528, y: 0.868, view: 'front' },
      Male: { x: 0.538, y: 0.920, view: 'front' },
    },
    boxes: {
      Female: { x: [0.508, 0.565], y: [0.855, 0.895] },
      Male: { x: [0.510, 0.575], y: [0.908, 0.940] },
    },
    examinations: ['Visual acuity & pupils', 'Fundoscopy'],
    description: 'Patient left orbital region including eyelids and visible ocular surface.',
    aliases: ['eye', 'orbit', 'left eyelid'],
  },
  {
    id: 'nose',
    name: 'Nose & nostrils',
    bodyRegion: 'head_face',
    internal: ['Mucosa of nasal cavity'],
    side: 'midline',
    view: 'front',
    x: [0.48, 0.52],
    y: [0.825, 0.86],
    anchors: {
      Female: { x: 0.500, y: 0.840, view: 'front' },
      Male: { x: 0.500, y: 0.900, view: 'front' },
    },
    boxes: {
      Female: { x: [0.478, 0.522], y: [0.828, 0.855] },
      Male: { x: [0.478, 0.522], y: [0.885, 0.912] },
    },
    examinations: ['Nasal inspection'],
    description: 'External nasal bridge, tip, and nostrils.',
    aliases: ['nose', 'nostril', 'nasal'],
  },
  {
    id: 'mouth-jaw',
    name: 'Mouth, lips & chin',
    bodyRegion: 'head_face',
    internal: ['Tongue', 'Mandible'],
    side: 'midline',
    view: 'front',
    x: [0.44, 0.56],
    y: [0.79, 0.83],
    anchors: {
      Female: { x: 0.500, y: 0.812, view: 'front' },
      Male: { x: 0.500, y: 0.870, view: 'front' },
    },
    boxes: {
      Female: { x: [0.445, 0.555], y: [0.790, 0.828] },
      Male: { x: [0.440, 0.560], y: [0.850, 0.885] },
    },
    examinations: ['Oral & jaw examination'],
    description: 'Oral surface region including lips, cheeks, chin, and lower jaw contour.',
    aliases: ['mouth', 'lips', 'chin', 'jaw', 'face'],
  },
  {
    id: 'right-ear',
    name: 'Right ear',
    bodyRegion: 'head_face',
    internal: [],
    side: 'right',
    view: 'front',
    x: [0.37, 0.435],
    y: [0.84, 0.895],
    anchors: {
      Female: { x: 0.400, y: 0.862, view: 'right' },
      Male: { x: 0.392, y: 0.905, view: 'right' },
    },
    boxes: {
      Female: { x: [0.370, 0.434], y: [0.835, 0.895] },
      Male: { x: [0.365, 0.424], y: [0.885, 0.935] },
    },
    examinations: ['Otoscopy / ear inspection'],
    description: 'Patient right external ear (auricle / pinna).',
    aliases: ['ear', 'pinna'],
  },
  {
    id: 'left-ear',
    name: 'Left ear',
    bodyRegion: 'head_face',
    internal: [],
    side: 'left',
    view: 'front',
    x: [0.565, 0.63],
    y: [0.84, 0.895],
    anchors: {
      Female: { x: 0.600, y: 0.862, view: 'left' },
      Male: { x: 0.608, y: 0.905, view: 'left' },
    },
    boxes: {
      Female: { x: [0.566, 0.630], y: [0.835, 0.895] },
      Male: { x: [0.576, 0.635], y: [0.885, 0.935] },
    },
    examinations: ['Otoscopy / ear inspection'],
    description: 'Patient left external ear (auricle / pinna).',
    aliases: ['ear', 'pinna'],
  },

  // NECK & THROAT (surface only)
  {
    id: 'throat',
    name: 'Anterior neck (surface)',
    bodyRegion: 'neck_throat',
    internal: ['Larynx', 'Pharynx', 'Trachea'],
    side: 'midline',
    view: 'front',
    x: [0.42, 0.58],
    y: [0.75, 0.80],
    anchors: {
      Female: { x: 0.500, y: 0.775, view: 'front' },
      Male: { x: 0.500, y: 0.838, view: 'front' },
    },
    boxes: {
      Female: { x: [0.43, 0.57], y: [0.752, 0.790] },
      Male: { x: [0.42, 0.58], y: [0.822, 0.855] },
    },
    examinations: ['Neck palpation & JVP', 'Thyroid inspection'],
    description: 'External anterior neck surface and laryngeal prominence landmark. Internal airway structures are shown in Internal View.',
    aliases: ['neck', 'throat', 'anterior neck'],
  },
  {
    id: 'posterior-neck',
    name: 'Posterior neck (nape)',
    bodyRegion: 'neck_throat',
    internal: [],
    side: 'midline',
    view: 'back',
    x: [0.42, 0.58],
    y: [0.75, 0.82],
    anchors: {
      Female: { x: 0.500, y: 0.775, view: 'back' },
      Male: { x: 0.500, y: 0.838, view: 'back' },
    },
    boxes: {
      Female: { x: [0.43, 0.57], y: [0.752, 0.795] },
      Male: { x: [0.42, 0.58], y: [0.820, 0.865] },
    },
    examinations: ['Cervical spine inspection'],
    description: 'Posterior surface of the neck overlying the cervical spine.',
    aliases: ['nape', 'back of neck'],
  },

  // UPPER BODY — SHOULDERS, CHEST, ABDOMEN, HANDS
  {
    id: 'right-shoulder',
    name: 'Right shoulder',
    bodyRegion: 'upper_body',
    internal: ['Right scapula', 'Right clavicle', 'Right humerus'],
    side: 'right',
    view: 'front',
    x: [0.24, 0.39],
    y: [0.69, 0.76],
    anchors: {
      Female: { x: 0.355, y: 0.735, view: 'front' },
      Male: { x: 0.280, y: 0.805, view: 'front' },
    },
    boxes: {
      Female: { x: [0.25, 0.41], y: [0.69, 0.76] },
      Male: { x: [0.20, 0.36], y: [0.77, 0.84] },
    },
    examinations: ['Shoulder range of motion'],
    description: 'Patient right deltoid and acromioclavicular surface region.',
    aliases: ['shoulder'],
  },
  {
    id: 'left-shoulder',
    name: 'Left shoulder',
    bodyRegion: 'upper_body',
    internal: ['Left scapula', 'Left clavicle', 'Left humerus'],
    side: 'left',
    view: 'front',
    x: [0.61, 0.76],
    y: [0.69, 0.76],
    anchors: {
      Female: { x: 0.645, y: 0.735, view: 'front' },
      Male: { x: 0.720, y: 0.805, view: 'front' },
    },
    boxes: {
      Female: { x: [0.59, 0.75], y: [0.69, 0.76] },
      Male: { x: [0.64, 0.80], y: [0.77, 0.84] },
    },
    examinations: ['Shoulder range of motion'],
    description: 'Patient left deltoid and acromioclavicular surface region.',
    aliases: ['shoulder'],
  },
  {
    id: 'heart',
    name: 'Precordial chest surface',
    bodyRegion: 'upper_body',
    internal: ['Heart'],
    side: 'left',
    view: 'front',
    x: [0.46, 0.68],
    y: [0.61, 0.74],
    anchors: {
      Female: { x: 0.545, y: 0.650, view: 'front' },
      Male: { x: 0.545, y: 0.715, view: 'front' },
    },
    boxes: {
      Female: { x: [0.49, 0.62], y: [0.59, 0.70] },
      Male: { x: [0.48, 0.62], y: [0.66, 0.77] },
    },
    examinations: ['Heart sounds'],
    description: 'Anterior thoracic surface overlying the precordium. Teaching projection only.',
    aliases: ['chest', 'heart', 'precordium'],
  },
  {
    id: 'left-lung',
    name: 'Left thorax surface',
    bodyRegion: 'upper_body',
    internal: ['Left lung'],
    side: 'left',
    view: 'front',
    x: [0.51, 0.82],
    y: [0.59, 0.78],
    anchors: {
      Female: { x: 0.585, y: 0.645, view: 'front' },
      Male: { x: 0.585, y: 0.720, view: 'front' },
    },
    boxes: {
      Female: { x: [0.51, 0.66], y: [0.59, 0.72] },
      Male: { x: [0.51, 0.68], y: [0.65, 0.78] },
    },
    examinations: ['Lung sounds'],
    description: 'Anterior left chest wall surface overlying the left lung fields.',
    aliases: ['chest', 'left chest', 'lung'],
  },
  {
    id: 'right-lung',
    name: 'Right thorax surface',
    bodyRegion: 'upper_body',
    internal: ['Right lung'],
    side: 'right',
    view: 'front',
    x: [0.18, 0.49],
    y: [0.59, 0.78],
    anchors: {
      Female: { x: 0.415, y: 0.645, view: 'front' },
      Male: { x: 0.415, y: 0.720, view: 'front' },
    },
    boxes: {
      Female: { x: [0.34, 0.49], y: [0.59, 0.72] },
      Male: { x: [0.32, 0.49], y: [0.65, 0.78] },
    },
    examinations: ['Lung sounds'],
    description: 'Anterior right chest wall surface overlying the right lung fields.',
    aliases: ['chest', 'right chest', 'lung'],
  },
  {
    id: 'liver',
    name: 'Right upper abdomen (RUQ)',
    bodyRegion: 'upper_body',
    internal: ['Liver'],
    side: 'right',
    view: 'front',
    x: [0.22, 0.51],
    y: [0.46, 0.58],
    anchors: {
      Female: { x: 0.435, y: 0.555, view: 'front' },
      Male: { x: 0.430, y: 0.610, view: 'front' },
    },
    boxes: {
      Female: { x: [0.36, 0.495], y: [0.50, 0.585] },
      Male: { x: [0.35, 0.495], y: [0.55, 0.64] },
    },
    examinations: ['Abdominal examination'],
    description: 'Right upper abdominal surface quadrant overlying the liver and gallbladder.',
    aliases: ['abdomen', 'belly', 'liver', 'ruq'],
  },
  {
    id: 'stomach',
    name: 'Left upper abdomen (LUQ)',
    bodyRegion: 'upper_body',
    internal: ['Stomach'],
    side: 'left',
    view: 'front',
    x: [0.49, 0.72],
    y: [0.46, 0.58],
    anchors: {
      Female: { x: 0.565, y: 0.555, view: 'front' },
      Male: { x: 0.570, y: 0.610, view: 'front' },
    },
    boxes: {
      Female: { x: [0.505, 0.64], y: [0.50, 0.585] },
      Male: { x: [0.505, 0.65], y: [0.55, 0.64] },
    },
    examinations: ['Abdominal examination'],
    description: 'Left upper abdominal surface quadrant overlying the stomach and spleen.',
    aliases: ['abdomen', 'belly', 'stomach', 'luq'],
  },
  {
    id: 'rlq-abdomen',
    name: 'Right lower abdomen (RLQ)',
    bodyRegion: 'upper_body',
    internal: ['Vermiform appendix'],
    side: 'right',
    view: 'front',
    x: [0.28, 0.49],
    y: [0.40, 0.50],
    anchors: {
      Female: { x: 0.435, y: 0.475, view: 'front' },
      Male: { x: 0.430, y: 0.525, view: 'front' },
    },
    boxes: {
      Female: { x: [0.36, 0.495], y: [0.42, 0.50] },
      Male: { x: [0.35, 0.495], y: [0.48, 0.55] },
    },
    examinations: ['Abdominal examination', 'McBurney point palpation'],
    description: 'Right iliac fossa surface region commonly assessed in appendicitis.',
    aliases: ['abdomen', 'appendix', 'rlq'],
  },
  {
    id: 'left-kidney',
    name: 'Left posterior flank',
    bodyRegion: 'upper_body',
    internal: ['Left kidney'],
    side: 'left',
    view: 'back',
    x: [0.52, 0.72],
    y: [0.42, 0.56],
    anchors: {
      Female: { x: 0.565, y: 0.535, view: 'back' },
      Male: { x: 0.570, y: 0.585, view: 'back' },
    },
    boxes: {
      Female: { x: [0.51, 0.68], y: [0.46, 0.60] },
      Male: { x: [0.51, 0.68], y: [0.50, 0.64] },
    },
    examinations: ['Kidney / CVA examination'],
    description: 'Left posterior lumbar / costovertebral flank surface.',
    aliases: ['back', 'flank', 'kidney'],
  },
  {
    id: 'right-kidney',
    name: 'Right posterior flank',
    bodyRegion: 'upper_body',
    internal: ['Right kidney'],
    side: 'right',
    view: 'back',
    x: [0.28, 0.48],
    y: [0.42, 0.56],
    anchors: {
      Female: { x: 0.435, y: 0.535, view: 'back' },
      Male: { x: 0.430, y: 0.585, view: 'back' },
    },
    boxes: {
      Female: { x: [0.32, 0.49], y: [0.46, 0.60] },
      Male: { x: [0.32, 0.49], y: [0.50, 0.64] },
    },
    examinations: ['Kidney / CVA examination'],
    description: 'Right posterior lumbar / costovertebral flank surface.',
    aliases: ['back', 'flank', 'kidney'],
  },
  {
    id: 'right-hand',
    name: 'Right hand',
    bodyRegion: 'upper_body',
    internal: ['Right radius', 'Right ulna'],
    side: 'right',
    view: 'front',
    x: [0.0, 0.22],
    y: [0.08, 0.22],
    anchors: {
      Female: { x: 0.085, y: 0.145, view: 'front' },
      Male: { x: 0.075, y: 0.445, view: 'front' },
    },
    boxes: {
      Female: { x: [0.0, 0.20], y: [0.06, 0.25] },
      Male: { x: [0.0, 0.22], y: [0.39, 0.50] },
    },
    examinations: ['Radial pulse', 'Peripheral perfusion'],
    description: 'Patient right wrist, palm, and digits.',
    aliases: ['hand', 'wrist', 'fingers'],
  },
  {
    id: 'left-hand',
    name: 'Left hand',
    bodyRegion: 'upper_body',
    internal: ['Left radius', 'Left ulna'],
    side: 'left',
    view: 'front',
    x: [0.78, 1.0],
    y: [0.08, 0.22],
    anchors: {
      Female: { x: 0.915, y: 0.145, view: 'front' },
      Male: { x: 0.925, y: 0.445, view: 'front' },
    },
    boxes: {
      Female: { x: [0.80, 1.0], y: [0.06, 0.25] },
      Male: { x: [0.78, 1.0], y: [0.39, 0.50] },
    },
    examinations: ['Radial pulse', 'Peripheral perfusion'],
    description: 'Patient left wrist, palm, and digits.',
    aliases: ['hand', 'wrist', 'fingers'],
  },

  // LOWER BODY — PELVIS, KNEES, CALVES, FEET
  {
    id: 'bladder',
    name: 'Lower central abdomen / pelvis',
    bodyRegion: 'lower_body',
    internal: ['Urinary bladder', 'Bladder'],
    side: 'midline',
    view: 'front',
    x: [0.39, 0.61],
    y: [0.38, 0.48],
    anchors: {
      Female: { x: 0.500, y: 0.445, view: 'front' },
      Male: { x: 0.500, y: 0.495, view: 'front' },
    },
    boxes: {
      Female: { x: [0.41, 0.59], y: [0.40, 0.49] },
      Male: { x: [0.41, 0.59], y: [0.45, 0.54] },
    },
    examinations: ['Suprapubic abdominal examination'],
    description: 'Suprapubic pelvic surface region.',
    aliases: ['pelvis', 'hip', 'bladder', 'lower abdomen'],
  },
  {
    id: 'right-knee',
    name: 'Right knee',
    bodyRegion: 'lower_body',
    internal: ['Right femur', 'Right patella'],
    side: 'right',
    view: 'front',
    x: [0.28, 0.48],
    y: [0.24, 0.34],
    anchors: {
      Female: { x: 0.395, y: 0.285, view: 'front' },
      Male: { x: 0.365, y: 0.285, view: 'front' },
    },
    boxes: {
      Female: { x: [0.28, 0.49], y: [0.23, 0.36] },
      Male: { x: [0.25, 0.49], y: [0.24, 0.35] },
    },
    examinations: ['Knee & leg examination'],
    description: 'Patient right anterior knee surface region.',
    aliases: ['knee', 'patella', 'thigh'],
  },
  {
    id: 'left-knee',
    name: 'Left knee',
    bodyRegion: 'lower_body',
    internal: ['Left femur', 'Left patella'],
    side: 'left',
    view: 'front',
    x: [0.52, 0.72],
    y: [0.24, 0.34],
    anchors: {
      Female: { x: 0.605, y: 0.285, view: 'front' },
      Male: { x: 0.635, y: 0.285, view: 'front' },
    },
    boxes: {
      Female: { x: [0.51, 0.72], y: [0.23, 0.36] },
      Male: { x: [0.51, 0.75], y: [0.24, 0.35] },
    },
    examinations: ['Knee & leg examination'],
    description: 'Patient left anterior knee surface region.',
    aliases: ['knee', 'patella', 'thigh'],
  },
  {
    id: 'right-calf',
    name: 'Right calf / shin',
    bodyRegion: 'lower_body',
    internal: ['Right tibia', 'Right fibula'],
    side: 'right',
    view: 'front',
    x: [0.28, 0.48],
    y: [0.10, 0.23],
    anchors: {
      Female: { x: 0.415, y: 0.165, view: 'back' },
      Male: { x: 0.345, y: 0.165, view: 'back' },
    },
    boxes: {
      Female: { x: [0.28, 0.49], y: [0.09, 0.23] },
      Male: { x: [0.25, 0.49], y: [0.09, 0.24] },
    },
    examinations: ['Calf tenderness & DVT check'],
    description: 'Patient right lower leg (calf / shin).',
    aliases: ['calf', 'shin', 'lower leg'],
  },
  {
    id: 'left-calf',
    name: 'Left calf / shin',
    bodyRegion: 'lower_body',
    internal: ['Left tibia', 'Left fibula'],
    side: 'left',
    view: 'front',
    x: [0.52, 0.72],
    y: [0.10, 0.23],
    anchors: {
      Female: { x: 0.585, y: 0.165, view: 'back' },
      Male: { x: 0.655, y: 0.165, view: 'back' },
    },
    boxes: {
      Female: { x: [0.51, 0.72], y: [0.09, 0.23] },
      Male: { x: [0.51, 0.75], y: [0.09, 0.24] },
    },
    examinations: ['Calf tenderness & DVT check'],
    description: 'Patient left lower leg (calf / shin).',
    aliases: ['calf', 'shin', 'lower leg'],
  },
  {
    id: 'right-foot',
    name: 'Right ankle & foot',
    bodyRegion: 'lower_body',
    internal: ['Right talus', 'Right calcaneus'],
    side: 'right',
    view: 'front',
    x: [0.26, 0.48],
    y: [0.0, 0.09],
    anchors: {
      Female: { x: 0.410, y: 0.040, view: 'front' },
      Male: { x: 0.335, y: 0.035, view: 'front' },
    },
    boxes: {
      Female: { x: [0.26, 0.49], y: [0.0, 0.09] },
      Male: { x: [0.22, 0.49], y: [0.0, 0.09] },
    },
    examinations: ['Diabetic foot check', 'Pedal pulses'],
    description: 'Patient right ankle, heel, and foot surface.',
    aliases: ['foot', 'ankle', 'toe', 'heel'],
  },
  {
    id: 'left-foot',
    name: 'Left ankle & foot',
    bodyRegion: 'lower_body',
    internal: ['Left talus', 'Left calcaneus'],
    side: 'left',
    view: 'front',
    x: [0.52, 0.74],
    y: [0.0, 0.09],
    anchors: {
      Female: { x: 0.590, y: 0.040, view: 'front' },
      Male: { x: 0.665, y: 0.035, view: 'front' },
    },
    boxes: {
      Female: { x: [0.51, 0.74], y: [0.0, 0.09] },
      Male: { x: [0.51, 0.78], y: [0.0, 0.09] },
    },
    examinations: ['Diabetic foot check', 'Pedal pulses'],
    description: 'Patient left ankle, heel, and foot surface.',
    aliases: ['foot', 'ankle', 'toe', 'heel'],
  },
];

export function surfaceCandidates(
  x: number,
  y: number,
  view: 'front' | 'back',
  sex?: ModelSex
) {
  return SURFACE_REGIONS.filter((region) => {
    const box = sex ? region.boxes[sex] : { x: region.x, y: region.y };
    const viewMatch =
      region.view === view ||
      (sex && region.anchors[sex].view === view) ||
      (region.id.includes('calf') && view === 'back');
    return viewMatch && x >= box.x[0] && x <= box.x[1] && y >= box.y[0] && y <= box.y[1];
  });
}

export function regionForInternal(name: string) {
  return SURFACE_REGIONS.find((region) =>
    region.internal.some((candidate) => candidate.toLowerCase() === name.toLowerCase())
  );
}
