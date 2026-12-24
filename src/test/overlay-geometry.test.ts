import { describe, expect, it } from 'vitest';
import { isUsablePoint, projectPoint } from '../components/xr/overlayGeometry';

describe('camera overlay geometry', () => {
  it('aligns mirrored landmarks with a contained camera frame', () => {
    const frame = { width: 400, height: 400, videoWidth: 800, videoHeight: 400, mirrored: true };
    expect(projectPoint({ x: 0, y: 0 }, frame)).toEqual({ x: 400, y: 100 });
    expect(projectPoint({ x: 1, y: 1 }, frame)).toEqual({ x: 0, y: 300 });
    expect(projectPoint({ x: 0.25, y: 0.5 }, frame)).toEqual({ x: 300, y: 200 });
  });

  it('rejects missing, off-frame, and low-visibility joints', () => {
    expect(isUsablePoint(undefined)).toBe(false);
    expect(isUsablePoint({ x: -0.1, y: 0.4 })).toBe(false);
    expect(isUsablePoint({ x: 0.5, y: 0.4, visibility: 0.2 }, 0.55)).toBe(false);
    expect(isUsablePoint({ x: 0.5, y: 0.4, visibility: 0.9 }, 0.55)).toBe(true);
  });
});
