import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
import type { Point } from '../../sim/practice/cases';

export const PINCH_ON_THRESHOLD = 0.062;
export const PINCH_OFF_THRESHOLD = 0.085;

/**
 * Hysteresis-smoothed pinch detector using MediaPipe hand landmarks:
 * thumb tip (index 4) and index fingertip (index 8).
 */
export function computePinchState(
  thumbTip: Pick<NormalizedLandmark, 'x' | 'y'> | undefined,
  indexTip: Pick<NormalizedLandmark, 'x' | 'y'> | undefined,
  wasPinching: boolean
): { pinching: boolean; distance: number } {
  if (!thumbTip || !indexTip) return { pinching: false, distance: Infinity };
  const distance = Math.hypot(thumbTip.x - indexTip.x, thumbTip.y - indexTip.y);
  const pinching = wasPinching ? distance < PINCH_OFF_THRESHOLD : distance < PINCH_ON_THRESHOLD;
  return { pinching, distance };
}

/**
 * Returns the centered square viewport inside the webcam canvas where the
 * canonical 600x600 surgical coordinate frame from `src/sim/practice/cases.ts` lives.
 */
export function getSurgerySquare(width: number, height: number): {
  ox: number;
  oy: number;
  size: number;
} {
  const size = Math.min(width, height) * 0.86;
  return {
    ox: (width - size) / 2,
    oy: (height - size) / 2,
    size: Math.max(1, size),
  };
}

/** Convert webcam canvas pixel coordinate into canonical [0..600] surgical space. */
export function mapCanvasToSurgery(px: number, py: number, width: number, height: number): Point {
  const { ox, oy, size } = getSurgerySquare(width, height);
  return [((px - ox) / size) * 600, ((py - oy) / size) * 600];
}

/** Convert canonical [0..600] surgical coordinate into webcam canvas pixels. */
export function mapSurgeryToCanvas(sx: number, sy: number, width: number, height: number): {
  x: number;
  y: number;
} {
  const { ox, oy, size } = getSurgerySquare(width, height);
  return {
    x: ox + (sx / 600) * size,
    y: oy + (sy / 600) * size,
  };
}
