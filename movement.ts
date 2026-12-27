import { Vector3 as V } from "three";
import R from "@dimforge/rapier3d-compat";

export const clamp = (n: number, limit: number) =>
  Math.max(-limit, Math.min(limit, n));
export function traverse(
  world: R.World,
  start: V,
  end: V,
  clear: (a: V, b: V) => boolean,
) {
  if (start.distanceTo(end) > 2.05) return [];
  const hit = world.castRay(new R.Ray(end, new V(0, -1, 0)), 0.38, true);
  if (!hit?.collider.parent()?.isFixed() || hit.toi < 0.32) return [];
  let last = start;
  const path: V[] = [];
  for (let i = 1; i <= 28; i++) {
    const t = i / 28;
    const p = start.clone().lerp(end, t * t * (3 - 2 * t));
    p.y += 2.1 * t * (1 - t);
    if (!clear(last, p)) return [];
    path.push(p);
    last = p;
  }
  return path;
}

export class Motor {
  heading = 0;
  turn = 0;
  velocity = new V();
  lean = 0;
  update(
    dt: number,
    axis: number,
    drive: number,
    run: boolean,
    ice: boolean,
    ground: boolean,
  ) {
    this.turn += clamp(axis * 2.55 - this.turn, dt * 15);
    this.heading += this.turn * dt;
    const target = new V(
      -Math.sin(this.heading),
      0,
      -Math.cos(this.heading),
    ).multiplyScalar(drive * (run ? 5 : 2.5));
    const delta = target.sub(this.velocity);
    const rate = ground ? (ice ? (drive ? 9 : 6) : drive ? 24 : 29) : 12;
    delta.clampLength(0, rate * dt);
    this.lean = clamp(delta.dot(this.velocity) * 0.16, 0.14);
    this.velocity.add(delta);
  }
}
