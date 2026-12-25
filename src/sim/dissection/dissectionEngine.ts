/**
 * Pure, DOM-free, Three.js-free state engine for the M2 abdominal wall dissection prototype.
 */

import {
  ABDOMINAL_LAYERS,
  type DissectionLayerId,
  type DissectionToolId,
} from './abdominalConfig';

export interface DissectionState {
  activeTool: DissectionToolId;
  /** 0 = intact skin, 1 = skin incised, 2 = fat opened, 3 = superficial fascia opened */
  incisionDepth: 0 | 1 | 2 | 3;
  /** Aperture width multiplier [0.0..1.0] driven by Retractor or Reveal controls */
  aperture: number;
  layerVisible: Record<DissectionLayerId, boolean>;
  outerFadeOpacity: number; // 0.15..1.0 for skin/fat/fascia cutaway planes
  selectedMeshName: string | null;
  selectedLayer: DissectionLayerId | null;
  identifiedMuscles: string[];
  identifiedDeep: string[];
  lastFeedback: { level: 'info' | 'ok' | 'warn'; text: string } | null;
}

export function createInitialDissectionState(): DissectionState {
  const layerVisible = ABDOMINAL_LAYERS.reduce(
    (acc, layer) => ({ ...acc, [layer.id]: true }),
    {} as Record<DissectionLayerId, boolean>
  );
  return {
    activeTool: 'scalpel',
    incisionDepth: 0,
    aperture: 0,
    layerVisible,
    outerFadeOpacity: 1,
    selectedMeshName: null,
    selectedLayer: null,
    identifiedMuscles: [],
    identifiedDeep: [],
    lastFeedback: {
      level: 'info',
      text: 'Select Scalpel (1), then drag a deliberate line down the practice skin surface.',
    },
  };
}

export function applyToolToTissuePlane(
  state: DissectionState,
  targetLayer: DissectionLayerId
): DissectionState {
  const tool = state.activeTool;

  // Non-cutting tools cannot incise intact tissue
  if (tool === 'forceps' || tool === 'probe') {
    return {
      ...state,
      selectedLayer: targetLayer,
      lastFeedback: {
        level: 'info',
        text: `Inspecting ${targetLayer} layer. Use Scalpel or Scissors to open tissue planes.`,
      },
    };
  }

  // Retractor widens an existing incision; cannot cut intact skin
  if (tool === 'retractor') {
    if (state.incisionDepth === 0) {
      return {
        ...state,
        lastFeedback: {
          level: 'warn',
          text: 'Cannot retract intact skin. Make an incision with the Scalpel first.',
        },
      };
    }
    const nextAperture = Math.min(1, Number((state.aperture + 0.25).toFixed(2)));
    return {
      ...state,
      aperture: nextAperture,
      lastFeedback: {
        level: 'ok',
        text: `Retracted incision margins (opening ${Math.round(nextAperture * 100)}%).`,
      },
    };
  }

  // Scissors require an initial skin incision first
  if (tool === 'scissors' && state.incisionDepth === 0) {
    return {
      ...state,
      lastFeedback: {
        level: 'warn',
        text: 'Use the Scalpel to incise intact skin before dissecting with Scissors.',
      },
    };
  }

  // Prevent accidentally cutting deep viscera directly with scalpel/scissors
  if (targetLayer === 'organs' || targetLayer === 'vessels' || targetLayer === 'nerves') {
    return {
      ...state,
      lastFeedback: {
        level: 'warn',
        text: `Safety guard: cutting tool blocked on ${targetLayer}. Switch to Probe or Forceps to inspect.`,
      },
    };
  }

  const expectedLayer: DissectionLayerId[] = ['skin', 'subcutaneous', 'fascia'];
  const expectedTool: DissectionToolId[] = ['scalpel', 'scissors', 'scalpel'];
  if (state.incisionDepth < 3 && (targetLayer !== expectedLayer[state.incisionDepth] || tool !== expectedTool[state.incisionDepth])) {
    return {
      ...state,
      lastFeedback: {
        level: 'warn',
        text: `This stage needs ${expectedTool[state.incisionDepth]} on ${expectedLayer[state.incisionDepth]}.`,
      },
    };
  }

  if (state.incisionDepth === 0) {
    return {
      ...state,
      incisionDepth: 1,
      aperture: Math.max(state.aperture, 0.3),
      lastFeedback: {
        level: 'ok',
        text: 'Skin incised — subcutaneous adipose tissue exposed.',
      },
    };
  }
  if (state.incisionDepth === 1) {
    return {
      ...state,
      incisionDepth: 2,
      aperture: Math.max(state.aperture, 0.45),
      lastFeedback: {
        level: 'ok',
        text: 'Subcutaneous tissue opened — superficial fascia exposed.',
      },
    };
  }
  if (state.incisionDepth === 2) {
    return {
      ...state,
      incisionDepth: 3,
      aperture: Math.max(state.aperture, 0.65),
      lastFeedback: {
        level: 'ok',
        text: 'Superficial fascia opened — real Z-Anatomy abdominal wall muscles exposed.',
      },
    };
  }

  return {
    ...state,
    lastFeedback: {
      level: 'info',
      text: 'All superficial cutaway layers are already open. Use Retractor to widen or Probe to identify structures.',
    },
  };
}

export function revealNextLayer(state: DissectionState): DissectionState {
  if (state.incisionDepth < 3) {
    const nextDepth = (state.incisionDepth + 1) as 0 | 1 | 2 | 3;
    const nextAperture = Math.max(state.aperture, nextDepth === 1 ? 0.35 : nextDepth === 2 ? 0.55 : 0.75);
    const names = ['Skin', 'Subcutaneous fat', 'Superficial fascia', 'Abdominal wall muscles'];
    return {
      ...state,
      incisionDepth: nextDepth,
      aperture: nextAperture,
      lastFeedback: {
        level: 'ok',
        text: `Opened next layer — ${names[nextDepth]} exposed.`,
      },
    };
  }
  if (state.layerVisible.muscles) {
    return {
      ...state,
      layerVisible: { ...state.layerVisible, muscles: false },
      lastFeedback: {
        level: 'ok',
        text: 'Muscle layer hidden — deep vessels, nerves, and abdominal organs exposed.',
      },
    };
  }
  return {
    ...state,
    lastFeedback: {
      level: 'info',
      text: 'Deepest abdominal layer is already visible. Use Restore Original Anatomy to reset.',
    },
  };
}

export function recordStructureSelection(
  state: DissectionState,
  meshName: string,
  layer: DissectionLayerId
): DissectionState {
  const isMuscle = layer === 'muscles';
  const isDeep = layer === 'vessels' || layer === 'nerves' || layer === 'organs' || layer === 'skeletal';

  const identifiedMuscles =
    isMuscle && !state.identifiedMuscles.includes(meshName)
      ? [...state.identifiedMuscles, meshName]
      : state.identifiedMuscles;

  const identifiedDeep =
    isDeep && !state.identifiedDeep.includes(meshName)
      ? [...state.identifiedDeep, meshName]
      : state.identifiedDeep;

  return {
    ...state,
    selectedMeshName: meshName,
    selectedLayer: layer,
    identifiedMuscles,
    identifiedDeep,
    lastFeedback: {
      level: 'info',
      text: `Selected ${meshName} (${layer}).`,
    },
  };
}

export function toggleLayerVisibility(
  state: DissectionState,
  layer: DissectionLayerId
): DissectionState {
  return {
    ...state,
    layerVisible: {
      ...state.layerVisible,
      [layer]: !state.layerVisible[layer],
    },
  };
}

export function setOuterFadeOpacity(state: DissectionState, opacity: number): DissectionState {
  const clamped = Math.max(0.15, Math.min(1, opacity));
  return { ...state, outerFadeOpacity: clamped };
}
