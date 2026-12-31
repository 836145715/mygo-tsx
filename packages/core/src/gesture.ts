// Pure gesture/drag math matching MyGo's native helpers (ui.Project and
// ui.Rubberband). Useful with Draggable velocity events to choose snap
// targets or compute rubber-banded drag offsets in JS without a frame loop.

/** Where a value moving at velocity (units/s) comes to rest (rate 0.998/ms). */
export function projectVelocity(value: number, velocity: number): number {
  const v = Number.isFinite(value) ? value : 0;
  const vel = Number.isFinite(velocity) ? velocity : 0;
  const rate = 0.998;
  return v + ((vel / 1000) * rate) / (1 - rate);
}

/**
 * Rubber-band value within [lo, hi]; beyond the bounds it yields less and less,
 * matching MyGo's ui.Rubberband(value, lo, hi, dimension).
 */
export function rubberBand(value: number, lo: number, hi: number, dimension: number): number {
  const v = Number.isFinite(value) ? value : lo;
  const a = Number.isFinite(lo) ? lo : 0;
  const b = Number.isFinite(hi) ? Math.max(a, hi) : a;
  const dim = Number.isFinite(dimension) ? dimension : 0;
  const band = (over: number): number => {
    if (dim <= 0) return 0;
    const c = 0.55;
    return (1 - 1 / ((over * c) / dim + 1)) * dim;
  };
  if (v < a) return a - band(a - v);
  if (v > b) return b + band(v - b);
  return v;
}

/** Nearest of x/y points to target (for snap lists). */
export function nearestPoint<T extends { x: number; y: number }>(target: { x: number; y: number }, points: readonly T[]): T | null {
  if (!points || points.length === 0) return null;
  let best: T | null = null;
  let far = Infinity;
  for (const p of points) {
    const dx = p.x - target.x;
    const dy = p.y - target.y;
    const d = dx * dx + dy * dy;
    if (d < far) {
      far = d;
      best = p;
    }
  }
  return best;
}
