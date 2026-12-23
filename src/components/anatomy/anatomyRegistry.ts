export type AtlasFileId =
  | 'visceral'
  | 'cardiovascular'
  | 'nervous'
  | 'skeletal'
  | 'muscular'
  | 'joints'
  | 'lymphatic';

export type InternalSystemId =
  | 'respiratory'
  | 'cardiovascular'
  | 'digestive'
  | 'nervous'
  | 'skeletal'
  | 'muscular'
  | 'joints'
  | 'urinary'
  | 'reproductive'
  | 'lymphatic';

export type BodyRegionId =
  | 'head_face'
  | 'neck_throat'
  | 'upper_body'
  | 'lower_body';

export type AnatomicalSide = 'left' | 'right' | 'midline';

export interface AnatomyStructureMeta {
  id: string;
  name: string;
  displayName: string;
  system: InternalSystemId;
  sourceFile: AtlasFileId;
  viewType: 'internal';
  bodyRegion: BodyRegionId;
  side: AnatomicalSide;
  meshNames: string[];
  parentId?: string;
  description?: string;
  function?: string;
  anatomicalLocation?: string;
  aliases: string[];
  selectable: boolean;
  visible: boolean;
}

export const INTERNAL_SYSTEMS: {
  id: InternalSystemId;
  label: string;
  color: number;
  defaultVisible: boolean;
  sourceFiles: AtlasFileId[];
  note?: string;
}[] = [
  { id: 'respiratory', label: 'Respiratory', color: 0xc27b78, defaultVisible: true, sourceFiles: ['visceral'] },
  { id: 'cardiovascular', label: 'Cardiovascular', color: 0xb8444a, defaultVisible: true, sourceFiles: ['cardiovascular'] },
  { id: 'digestive', label: 'Digestive', color: 0xb86b58, defaultVisible: true, sourceFiles: ['visceral'] },
  { id: 'urinary', label: 'Urinary', color: 0x9c5a5a, defaultVisible: true, sourceFiles: ['visceral'] },
  { id: 'nervous', label: 'Nervous', color: 0xc69b69, defaultVisible: false, sourceFiles: ['nervous'] },
  { id: 'skeletal', label: 'Skeletal', color: 0xe5d8c5, defaultVisible: true, sourceFiles: ['skeletal'] },
  { id: 'muscular', label: 'Muscular', color: 0xa75f55, defaultVisible: false, sourceFiles: ['muscular'] },
  { id: 'joints', label: 'Joints & Ligaments', color: 0xd5baa0, defaultVisible: false, sourceFiles: ['joints'] },
  { id: 'lymphatic', label: 'Lymphatic', color: 0x7ea086, defaultVisible: false, sourceFiles: ['lymphatic'] },
  {
    id: 'reproductive',
    label: 'Reproductive',
    color: 0xb08090,
    defaultVisible: false,
    sourceFiles: ['visceral'],
    note: 'Adult male reference atlas (female reproductive meshes are not included in the bundled GLB).',
  },
];

export const ATLAS_SOURCE_FILES: { id: AtlasFileId; color: number }[] = [
  { id: 'visceral', color: 0xb86b63 },
  { id: 'cardiovascular', color: 0xb8444a },
  { id: 'nervous', color: 0xc69b69 },
  { id: 'skeletal', color: 0xe5d8c5 },
  { id: 'muscular', color: 0xa75f55 },
  { id: 'joints', color: 0xd5baa0 },
  { id: 'lymphatic', color: 0x8fae96 },
];

export const COMMON_NAME_ALIASES: Record<string, string[]> = {
  trachea: ['windpipe', 'airway'],
  oesophagus: ['esophagus', 'gullet', 'food pipe'],
  larynx: ['voice box', 'throat'],
  pharynx: ['throat'],
  liver: ['hepatic', 'ruq'],
  stomach: ['gastric', 'tummy'],
  'vermiform appendix': ['appendix', 'rlq'],
  'urinary bladder': ['bladder'],
  kidney: ['renal', 'flank'],
  heart: ['cardiac', 'myocardium'],
  lung: ['pulmonary', 'respiratory'],
  cerebrum: ['brain'],
  cerebellum: ['brain'],
  'medulla oblongata': ['brainstem', 'brain'],
  pons: ['brainstem', 'brain'],
  midbrain: ['brainstem', 'brain'],
  spleen: ['splenic', 'lymphatic'],
  thymus: ['lymphatic'],
  mandible: ['jaw', 'lower jaw', 'skull'],
  femur: ['thigh bone'],
  tibia: ['shin bone'],
  humerus: ['upper arm bone'],
  sternum: ['breastbone'],
  clavicle: ['collarbone'],
  scapula: ['shoulder blade'],
};

export function inferSide(rawName: string): AnatomicalSide {
  const lower = rawName.toLowerCase();
  if (lower.endsWith('.l') || lower.includes('left ')) return 'left';
  if (lower.endsWith('.r') || lower.includes('right ')) return 'right';
  return 'midline';
}

export function formatDisplayName(rawName: string): string {
  if (rawName.endsWith('.l')) return `Left ${rawName.slice(0, -2)}`;
  if (rawName.endsWith('.r')) return `Right ${rawName.slice(0, -2)}`;
  return rawName;
}

/**
 * Splits the combined Z-Anatomy `visceral.glb` into proper educational systems
 * without modifying the source GLB assets.
 */
export function classifyAtlasSystem(sourceFile: AtlasFileId, rawName: string): InternalSystemId {
  if (sourceFile !== 'visceral') return sourceFile;
  const n = rawName.toLowerCase();

  if (
    /\b(lung|bronch|trachea|laryn|pharyn|nasal|diaphragm|pleura|carina|alveol|epiglott)\b/.test(n)
  ) {
    return 'respiratory';
  }
  if (/\b(kidney|ureter|bladder|urethra|renal|nephro|calyx)\b/.test(n)) {
    return 'urinary';
  }
  if (
    /\b(prostate|testis|testicle|penis|scrot|epididym|ductus deferens|seminal|uterus|ovary|vagina|bulbourethral|spermatic)\b/.test(
      n
    )
  ) {
    return 'reproductive';
  }
  return 'digestive';
}

export function inferBodyRegion(rawName: string, system: InternalSystemId): BodyRegionId {
  const n = rawName.toLowerCase();
  if (
    /\b(brain|cerebr|cerebell|pons|medulla|midbrain|optic|skull|frontal|parietal|temporal|occipital|mandible|maxilla|nasal|tongue|palat|tonsil|eye|ear|orbit|facial|jaw|teeth|tooth|zygomat|sphenoid|ethmoid)\b/.test(
      n
    )
  ) {
    return 'head_face';
  }
  if (/\b(neck|cervic|laryn|pharyn|trachea|thyroid|hyoid|carotid|jugular|sternocleido|scalene)\b/.test(n)) {
    return 'neck_throat';
  }
  if (
    /\b(femur|tibia|fibula|patella|foot|toe|heel|ankle|tarsal|metatarsal|calf|soleus|gastrocnemius|quadricep|hamstring|glute|hip|pelv|bladder|urethra|prostate|testis|penis|rectum|sigmoid|appendix|iliac|sciatic|popliteal)\b/.test(
      n
    )
  ) {
    return 'lower_body';
  }
  if (system === 'cardiovascular' || system === 'respiratory') return 'upper_body';
  return 'upper_body';
}

export function getAliasesForName(displayName: string): string[] {
  const lower = displayName.toLowerCase();
  const out = new Set<string>();
  for (const [key, list] of Object.entries(COMMON_NAME_ALIASES)) {
    if (lower.includes(key)) {
      for (const alias of list) out.add(alias);
    }
  }
  return Array.from(out);
}

export function matchesAnatomyQuery(
  item: { name: string; displayName?: string; aliases?: string[]; system?: string },
  query: string
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (item.name.toLowerCase().includes(q)) return true;
  if (item.displayName && item.displayName.toLowerCase().includes(q)) return true;
  if (item.system && item.system.toLowerCase().includes(q)) return true;
  if (item.aliases?.some((a) => a.toLowerCase().includes(q))) return true;
  return false;
}

export const BODY_REGION_LABELS: Record<BodyRegionId, string> = {
  head_face: 'Head & Face',
  neck_throat: 'Neck & Throat',
  upper_body: 'Upper Body',
  lower_body: 'Lower Body',
};
