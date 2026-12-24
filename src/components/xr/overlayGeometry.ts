export type Point = { x: number; y: number; visibility?: number };
export type Frame = { width: number; height: number; videoWidth: number; videoHeight: number; mirrored: boolean };

export function projectPoint(point: Point, frame: Frame) {
  const scale = Math.min(frame.width / frame.videoWidth, frame.height / frame.videoHeight);
  const imageWidth = frame.videoWidth * scale;
  const imageHeight = frame.videoHeight * scale;
  const left = (frame.width - imageWidth) / 2;
  const top = (frame.height - imageHeight) / 2;
  return { x: left + (frame.mirrored ? 1 - point.x : point.x) * imageWidth, y: top + point.y * imageHeight };
}

export function isUsablePoint(point: Point | undefined, minVisibility = 0) {
  return !!point && Number.isFinite(point.x) && Number.isFinite(point.y) && point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1 && (point.visibility === undefined || point.visibility >= minVisibility);
}
