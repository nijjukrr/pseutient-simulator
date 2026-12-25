import { describe, expect, it } from 'vitest';
import {
  computePinchState,
  mapCanvasToSurgery,
  mapSurgeryToCanvas,
  PINCH_OFF_THRESHOLD,
  PINCH_ON_THRESHOLD,
} from '../components/xr/arSurgeryEngine';

describe('arSurgeryEngine', () => {
  it('applies hysteresis to thumb-index pinch detection to avoid jitter', () => {
    const thumb = { x: 0.5, y: 0.5 };
    // Clearly open
    expect(computePinchState(thumb, { x: 0.62, y: 0.5 }, false).pinching).toBe(false);
    // Just below ON threshold -> engages
    expect(
      computePinchState(thumb, { x: 0.5 + PINCH_ON_THRESHOLD - 0.01, y: 0.5 }, false).pinching
    ).toBe(true);
    // Inside hysteresis band while already pinching -> stays engaged
    const mid = (PINCH_ON_THRESHOLD + PINCH_OFF_THRESHOLD) / 2;
    expect(computePinchState(thumb, { x: 0.5 + mid, y: 0.5 }, true).pinching).toBe(true);
    // Inside hysteresis band while open -> stays open
    expect(computePinchState(thumb, { x: 0.5 + mid, y: 0.5 }, false).pinching).toBe(false);
    // Beyond OFF threshold -> releases
    expect(
      computePinchState(thumb, { x: 0.5 + PINCH_OFF_THRESHOLD + 0.01, y: 0.5 }, true).pinching
    ).toBe(false);
  });

  it('round-trips canonical 600x600 surgical coordinates cleanly', () => {
    const w = 1280;
    const h = 720;
    const pt = mapSurgeryToCanvas(300, 300, w, h);
    expect(pt.x).toBeCloseTo(640, 1);
    expect(pt.y).toBeCloseTo(360, 1);

    const back = mapCanvasToSurgery(pt.x, pt.y, w, h);
    expect(back[0]).toBeCloseTo(300, 1);
    expect(back[1]).toBeCloseTo(300, 1);
  });
});
