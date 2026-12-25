import { describe, expect, it } from 'vitest';
import { distanceToStroke, isValidTrainingStroke, strokeDistance } from '../sim/dissection/strokeGeometry';

describe('training cut stroke', () => {
  it('requires a deliberate surface drag', () => {
    expect(isValidTrainingStroke([{ u: 0.5, v: 0.3 }])).toBe(false);
    expect(isValidTrainingStroke([{ u: 0.5, v: 0.3 }, { u: 0.5, v: 0.32 }, { u: 0.5, v: 0.34 }])).toBe(false);
    expect(isValidTrainingStroke([{ u: 0.48, v: 0.25 }, { u: 0.5, v: 0.45 }, { u: 0.52, v: 0.7 }])).toBe(true);
  });

  it('rejects drags outside the practice surface and excessive sideways drift', () => {
    expect(isValidTrainingStroke([{ u: 0.5, v: 0.2 }, { u: 0.9, v: 0.4 }, { u: 0.5, v: 0.7 }])).toBe(false);
    expect(isValidTrainingStroke([{ u: 0.2, v: 0.25 }, { u: 0.5, v: 0.45 }, { u: 0.8, v: 0.7 }])).toBe(false);
    expect(strokeDistance([{ u: 0, v: 0 }, { u: 0.3, v: 0.4 }])).toBeCloseTo(0.5);
  });

  it('keeps retractor placement near the incision path', () => {
    const cut = [{ u: 0.5, v: 0.2 }, { u: 0.5, v: 0.8 }];
    expect(distanceToStroke({ u: 0.52, v: 0.5 }, cut)).toBeCloseTo(0.02);
    expect(distanceToStroke({ u: 0.9, v: 0.5 }, cut)).toBeGreaterThan(0.16);
    expect(distanceToStroke({ u: 0.5, v: 0.5 }, [])).toBe(Infinity);
  });
});
