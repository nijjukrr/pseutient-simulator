import { describe, expect, it } from 'vitest';
import { regionForInternal, surfaceCandidates, SURFACE_REGIONS } from '../components/anatomy/surfaceMapping';

describe('surface anatomy projections', () => {
  it('keeps patient left and right distinct on both views', () => {
    expect(surfaceCandidates(0.63, 0.7, 'front').some((item) => item.id === 'left-lung')).toBe(true);
    expect(surfaceCandidates(0.37, 0.7, 'front').some((item) => item.id === 'right-lung')).toBe(true);
    expect(surfaceCandidates(0.62, 0.48, 'back').some((item) => item.id === 'left-kidney')).toBe(true);
    expect(surfaceCandidates(0.38, 0.48, 'back').some((item) => item.id === 'right-kidney')).toBe(true);
  });
  it('maps named internal structures to one surface region', () => {
    for (const region of SURFACE_REGIONS) for (const name of region.internal) expect(regionForInternal(name)?.id).toBe(region.id);
  });
});
