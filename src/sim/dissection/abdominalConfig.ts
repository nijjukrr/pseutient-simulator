import type { SimStageDef, SimToolMeta } from '../shared/types';

export type DissectionLayerId =
  | 'skin'
  | 'subcutaneous'
  | 'fascia'
  | 'muscles'
  | 'vessels'
  | 'nerves'
  | 'organs'
  | 'skeletal';

export interface DissectionLayerDef {
  id: DissectionLayerId;
  label: string;
  description: string;
  source: 'procedural_cutaway' | 'z_anatomy_glb';
  colorHex: number;
}

export const ABDOMINAL_LAYERS: readonly DissectionLayerDef[] = [
  {
    id: 'skin',
    label: 'Skin (Epidermis & Dermis)',
    description: 'Curved anterior abdominal wall surface shell (procedural cutaway; not included in Z-Anatomy).',
    source: 'procedural_cutaway',
    colorHex: 0xdcb394,
  },
  {
    id: 'subcutaneous',
    label: 'Subcutaneous Tissue (Fat)',
    description: 'Adipose tissue plane between dermis and fascia (procedural cutaway).',
    source: 'procedural_cutaway',
    colorHex: 0xe6c77a,
  },
  {
    id: 'fascia',
    label: 'Fascia & Investing Sheath',
    description: 'Superficial cutaway sheath plus real Z-Anatomy Investing abdominal fascia meshes.',
    source: 'z_anatomy_glb',
    colorHex: 0xdad5cc,
  },
  {
    id: 'muscles',
    label: 'Abdominal Wall Muscles',
    description: 'Real Z-Anatomy Rectus abdominis, External/Internal oblique, Transversus abdominis, Pyramidalis, and Linea alba.',
    source: 'z_anatomy_glb',
    colorHex: 0xa64d47,
  },
  {
    id: 'vessels',
    label: 'Arteries & Veins',
    description: 'Real Z-Anatomy epigastric and iliac arteries/veins, abdominal aorta, and IVC.',
    source: 'z_anatomy_glb',
    colorHex: 0xb9383c,
  },
  {
    id: 'nerves',
    label: 'Nerves',
    description: 'Real Z-Anatomy iliohypogastric and genitofemoral nerve branches.',
    source: 'z_anatomy_glb',
    colorHex: 0xd4a84f,
  },
  {
    id: 'organs',
    label: 'Abdominal Organs',
    description: 'Real Z-Anatomy liver, gallbladder, stomach, pancreas, colon, and vermiform appendix.',
    source: 'z_anatomy_glb',
    colorHex: 0x9c5a52,
  },
  {
    id: 'skeletal',
    label: 'Lower Ribs & Pelvis',
    description: 'Real Z-Anatomy rib cage margins and hip bones providing anatomical frame.',
    source: 'z_anatomy_glb',
    colorHex: 0xe5d8c5,
  },
];

/** Exact verified mesh names present in public/models/atlas/*.glb */
export const ABDOMINAL_ATLAS_MESHES: Record<
  'muscular' | 'cardiovascular' | 'nervous' | 'visceral' | 'skeletal',
  { layer: DissectionLayerId; names: readonly string[] }
> = {
  muscular: {
    layer: 'muscles',
    names: [
      'Investing abdominal fascia.l',
      'Investing abdominal fascia.r',
      'External abdominal oblique muscle.l',
      'External abdominal oblique muscle.r',
      'Internal abdominal oblique muscle.l',
      'Internal abdominal oblique muscle.r',
      'Rectus abdominis muscle.l',
      'Rectus abdominis muscle.r',
      'Transversus abdominis muscle.l',
      'Transversus abdominis muscle.r',
      'Pyramidalis muscle.l',
      'Pyramidalis muscle.r',
      'Linea alba',
    ],
  },
  cardiovascular: {
    layer: 'vessels',
    names: [
      'Abdominal aorta',
      'Inferior vena cava (abdominal part)',
      'Superior epigastric artery.l',
      'Superior epigastric artery.r',
      'Inferior epigastric artery.l',
      'Inferior epigastric artery.r',
      'Superficial epigastric artery.l',
      'Superficial epigastric artery.r',
      'Inferior epigastric vein.l',
      'Inferior epigastric vein.r',
      'Superficial epigastric vein.l',
      'Superficial epigastric vein.r',
      'Common iliac artery.l',
      'Common iliac artery.r',
      'External iliac artery.l',
      'External iliac artery.r',
      'Internal iliac artery.l',
      'Internal iliac artery.r',
      'Common iliac vein.l',
      'Common iliac vein.r',
      'External iliac vein.l',
      'External iliac vein.r',
      'Internal iliac vein.l',
      'Internal iliac vein.r',
    ],
  },
  nervous: {
    layer: 'nerves',
    names: [
      'Iliohypogastric nerve.l',
      'Iliohypogastric nerve.r',
      'Genitofemoral nerve.l',
      'Genitofemoral nerve.r',
      'Femoral branch of genitofemoral nerve.l',
      'Genital branch of genitofemoral nerve.l',
      'Femoral branch of genitofemoral nerve.r',
      'Genital branch of genitofemoral nerve.r',
    ],
  },
  visceral: {
    layer: 'organs',
    names: [
      'Liver',
      'Gallbladder',
      'Stomach',
      'Pancreas',
      'Ascending colon',
      'Transverse colon',
      'Descending colon',
      'Sigmoid colon',
      'Vermiform appendix',
      'Meso-appendix',
    ],
  },
  skeletal: {
    layer: 'skeletal',
    names: [
      'Eighth rib.l',
      'Eighth rib.r',
      'Ninth rib.l',
      'Ninth rib.r',
      'Tenth rib.l',
      'Tenth rib.r',
      'Eleventh rib.l',
      'Eleventh rib.r',
      'Twelfth rib.l',
      'Twelfth rib.r',
      'Hip bone.l',
      'Hip bone.r',
    ],
  },
};

export type DissectionToolId = 'scalpel' | 'scissors' | 'retractor' | 'forceps' | 'probe';

export const DISSECTION_TOOLS: readonly (SimToolMeta & { id: DissectionToolId })[] = [
  {
    id: 'scalpel',
    label: 'Scalpel',
    shortcut: '1',
    purpose: 'Drag a controlled incision on skin, then open fascia after the scissors task.',
  },
  {
    id: 'scissors',
    label: 'Scissors',
    shortcut: '2',
    purpose: 'Drag along the exposed subcutaneous practice plane after the skin opening.',
  },
  {
    id: 'retractor',
    label: 'Retractor',
    shortcut: '3',
    purpose: 'Widen the incised abdominal wall window to expose deeper muscles and organs.',
  },
  {
    id: 'forceps',
    label: 'Forceps',
    shortcut: '4',
    purpose: 'Safely inspect and select exposed anatomical structures.',
  },
  {
    id: 'probe',
    label: 'Probe',
    shortcut: '5',
    purpose: 'Identify exposed muscles, vessels, nerves, and organs without cutting.',
  },
];

export const DISSECTION_STAGES: readonly SimStageDef[] = [
  {
    id: 'stage-skin',
    order: 1,
    title: 'Incise anterior abdominal skin',
    goal: 'Drag the Scalpel along the practice skin surface to create a visible opening.',
    teachingNote: 'A controlled midline incision minimizes transection of major abdominal wall muscles.',
    subTasks: [
      { id: 'cut-skin', label: 'Trace a skin opening with Scalpel', hint: 'Select Scalpel (1). Press and drag a line down the centre of the skin plane.' },
    ],
  },
  {
    id: 'stage-subcut',
    order: 2,
    title: 'Dissect subcutaneous fat & fascia',
    goal: 'Use Scissors on the exposed subcutaneous plane, then Scalpel on the fascia plane.',
    teachingNote: 'Deep to subcutaneous fat lies the investing fascia and anterior rectus sheath.',
    subTasks: [
      { id: 'cut-fat', label: 'Open subcutaneous practice plane with Scissors', hint: 'Select Scissors (2) and drag along the exposed yellow plane.' },
      { id: 'cut-fascia', label: 'Open fascia practice plane with Scalpel', hint: 'Select Scalpel (1) and trace the exposed fascia plane.' },
    ],
  },
  {
    id: 'stage-retract',
    order: 3,
    title: 'Retract incision margins',
    goal: 'Use the Retractor to widen the cutaway window and view lateral muscles.',
    teachingNote: 'Gentle retraction improves exposure of the rectus abdominis and oblique muscles.',
    subTasks: [
      { id: 'widen-window', label: 'Widen incision window with Retractor', hint: 'Select Retractor (3) and click the incision opening.' },
    ],
  },
  {
    id: 'stage-identify',
    order: 4,
    title: 'Identify muscles, vessels & nerves',
    goal: 'Use Forceps or Probe to select at least 2 real Z-Anatomy abdominal structures.',
    teachingNote: 'Recognizing the epigastric vessels and rectus abdominis helps prevent vascular injury.',
    subTasks: [
      { id: 'identify-muscle', label: 'Identify an abdominal wall muscle', hint: 'Click Rectus abdominis, Oblique, or Linea alba with Probe/Forceps.' },
      { id: 'identify-deep', label: 'Identify a vessel, nerve, or organ', hint: 'Hide outer muscle layer or widen window, then click an organ/vessel.' },
    ],
  },
];
