import type { Vec } from "./types";

export interface Path {
  points: Vec[];
  /** Distance from the start to each point. */
  cum: number[];
  length: number;
}

/** Replaces sharp corners with short curves so enemies turn smoothly. */
export function roundCorners(pts: readonly Vec[], radius = 36, steps = 6): Vec[] {
  if (pts.length < 3) return pts.map((p) => ({ ...p }));
  const out: Vec[] = [];
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (first) out.push({ ...first });
  for (let i = 1; i < pts.length - 1; i++) {
    const p0 = pts[i - 1];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    if (!p0 || !p1 || !p2) continue;
    const d1 = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    const d2 = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const r = Math.min(radius, d1 / 2, d2 / 2);
    if (r < 1) {
      out.push({ ...p1 });
      continue;
    }
    const a = { x: p1.x + ((p0.x - p1.x) * r) / d1, y: p1.y + ((p0.y - p1.y) * r) / d1 };
    const b = { x: p1.x + ((p2.x - p1.x) * r) / d2, y: p1.y + ((p2.y - p1.y) * r) / d2 };
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const u = 1 - t;
      out.push({
        x: u * u * a.x + 2 * u * t * p1.x + t * t * b.x,
        y: u * u * a.y + 2 * u * t * p1.y + t * t * b.y,
      });
    }
  }
  if (last) out.push({ ...last });
  return out;
}

export function buildPath(raw: readonly Vec[], rounded = true): Path {
  const points = rounded ? roundCorners(raw) : raw.map((p) => ({ ...p }));
  const cum: number[] = [0];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (!a || !b) continue;
    total += Math.hypot(b.x - a.x, b.y - a.y);
    cum.push(total);
  }
  return { points, cum, length: total };
}

/** Position at a distance along the path (clamped to its ends). */
export function pointAt(path: Path, dist: number): Vec {
  const pts = path.points;
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (!first || !last) return { x: 0, y: 0 };
  if (dist <= 0) return { x: first.x, y: first.y };
  if (dist >= path.length) return { x: last.x, y: last.y };
  let lo = 0;
  let hi = path.cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if ((path.cum[mid] ?? 0) <= dist) lo = mid;
    else hi = mid;
  }
  const a = pts[lo];
  const b = pts[hi];
  const ca = path.cum[lo] ?? 0;
  const cb = path.cum[hi] ?? 0;
  if (!a || !b) return { x: first.x, y: first.y };
  const t = cb > ca ? (dist - ca) / (cb - ca) : 0;
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

export function distToSegment(p: Vec, a: Vec, b: Vec): { dist: number; t: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
  return { dist: Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t)), t };
}

export function distToPolyline(p: Vec, pts: readonly Vec[]): number {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    if (!a || !b) continue;
    best = Math.min(best, distToSegment(p, a, b).dist);
  }
  return best;
}

/** Closest spot on the path to a point, as a distance along the path. */
export function nearestOnPath(path: Path, p: Vec): { along: number; dist: number } {
  let best = Infinity;
  let along = 0;
  for (let i = 1; i < path.points.length; i++) {
    const a = path.points[i - 1];
    const b = path.points[i];
    if (!a || !b) continue;
    const r = distToSegment(p, a, b);
    if (r.dist < best) {
      best = r.dist;
      const ca = path.cum[i - 1] ?? 0;
      const cb = path.cum[i] ?? 0;
      along = ca + (cb - ca) * r.t;
    }
  }
  return { along, dist: best };
}
