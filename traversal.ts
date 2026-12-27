import R from "@dimforge/rapier3d-compat";
import { Vector3 as V } from "three";

export const tuning = {
  reach: 2.25,
  height: 1.85,
  hangTicks: 14,
  climb: 1.7,
  kick: 4.8,
};
export function ledge(
  world: R.World,
  start: V,
  gaze: V,
  shelf: R.Collider,
  clear: (a: V, b: V) => boolean,
) {
  const face = world.castRayAndGetNormal(
    new R.Ray(start.clone().setY(start.y + 0.32), gaze),
    tuning.reach,
    true,
    undefined,
    undefined,
    undefined,
    undefined,
    (c) => !!c.parent()?.isFixed(),
  );
  if (
    face?.collider.handle !== shelf.handle ||
    face.normal.z < 0.95 ||
    gaze.z > -0.85
  )
    return [];
  const lip = start.clone().addScaledVector(gaze, face.toi);
  if (Math.abs(lip.x - shelf.translation().x) > 0.77) return [];
  const above = lip.clone().add(new V(0, tuning.height + 0.1, -0.45));
  const top = world.castRayAndGetNormal(
    new R.Ray(above, new V(0, -1, 0)),
    tuning.height,
    true,
    undefined,
    undefined,
    undefined,
    undefined,
    (c) => !!c.parent()?.isFixed(),
  );
  if (top?.collider.handle !== shelf.handle || top.normal.y < 0.99) return [];
  lip.y = above.y - top.toi;
  const rise = lip.y + 0.34 - start.y;
  if (rise > tuning.height || rise < 0.65) return [];
  const grip = lip.clone().add(new V(0, -0.12, 0.35));
  const path: V[] = [];
  let last = start;
  // Raise the capsule clear of the lip before crossing it.
  for (const [goal, count] of [
    [grip, 22],
    [grip, tuning.hangTicks],
    [lip.clone().add(new V(0, 0.42, 0.35)), 15],
    [lip.clone().add(new V(0, 0.36, -0.48)), 16],
  ] as const) {
    const from = last;
    for (let i = 1; i <= count; i++) {
      const t = i / count,
        next = from.clone().lerp(goal, t * t * (3 - 2 * t));
      if (!last.equals(next) && !clear(last, next)) return [];
      path.push(next);
      last = next;
    }
  }
  return path;
}
