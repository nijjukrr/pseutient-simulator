export type UvPoint = { u: number; v: number };

export function strokeDistance(points: readonly UvPoint[]): number {
  let distance = 0;
  for (let i = 1; i < points.length; i++) {
    distance += Math.hypot(points[i].u - points[i - 1].u, points[i].v - points[i - 1].v);
  }
  return distance;
}

export function distanceToStroke(point: UvPoint, points: readonly UvPoint[]): number {
  if (points.length < 2) return Infinity;
  let closest = Infinity;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const dx = b.u - a.u, dy = b.v - a.v;
    const lengthSq = dx * dx + dy * dy;
    const t = lengthSq === 0 ? 0 : Math.max(0, Math.min(1, ((point.u - a.u) * dx + (point.v - a.v) * dy) / lengthSq));
    closest = Math.min(closest, Math.hypot(point.u - a.u - t * dx, point.v - a.v - t * dy));
  }
  return closest;
}

export function isValidTrainingStroke(points: readonly UvPoint[]): boolean {
  if (points.length < 3) return false;
  if (points.some((point) => !Number.isFinite(point.u + point.v) || point.u < 0.18 || point.u > 0.82 || point.v < 0.08 || point.v > 0.92)) return false;
  const extent = Math.max(...points.map((point) => point.v)) - Math.min(...points.map((point) => point.v));
  const drift = Math.max(...points.map((point) => point.u)) - Math.min(...points.map((point) => point.u));
  return extent >= 0.2 && strokeDistance(points) >= 0.23 && drift <= 0.3;
}
