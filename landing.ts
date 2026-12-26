import R from "@dimforge/rapier3d-compat";
import { Vector3, Quaternion } from "three";

export function landingPlanner(world: R.World, cat: R.Collider) {
  const rotation = new Quaternion(),
    down = new Vector3(0, -1, 0);
  const clear = (from: Vector3, to: Vector3) =>
    !world.castShape(
      from,
      rotation,
      to.clone().sub(from),
      cat.shape,
      1,
      true,
      undefined,
      undefined,
      cat,
    );
  function plan(start: Vector3, forward: Vector3) {
    for (const distance of [1.8, 1.55, 2.05, 1.3, 2.3, 1.05]) {
      const origin = start.clone().addScaledVector(forward, distance);
      origin.y += 1.12;
      const top = world.castRayAndGetNormal(
        new R.Ray(origin, down),
        1.2,
        true,
        undefined,
      );
      if (!top || !top.collider.parent()?.isFixed() || top.normal.y < 0.99)
        continue;
      const end = origin.clone().addScaledVector(down, top.toi - 0.355);
      if (end.y - start.y > 1.35 || end.y - start.y < 0.31) continue;
      // Reject overhangs and narrow ledges before sweeping the full capsule.
      if (
        [
          [0.23, 0],
          [-0.23, 0],
          [0, 0.23],
          [0, -0.23],
        ].some(
          ([x, z]) =>
            world.castRay(
              new R.Ray(end.clone().add(new Vector3(x, 0, z)), down),
              0.39,
              true,
              undefined,
            )?.collider.handle !== top.collider.handle,
        )
      )
        continue;
      if (
        world.intersectionWithShape(
          end,
          rotation,
          cat.shape,
          undefined,
          undefined,
          cat,
        )
      )
        continue;
      const path: Vector3[] = [];
      let last = start;
      for (let i = 1; i <= 36; i++) {
        const t = i / 36;
        const next = start.clone().lerp(end, t * t * (3 - 2 * t));
        next.y = start.y + (end.y - start.y) * t + 3.6 * t * (1 - t);
        if (!clear(last, next)) break;
        path.push(next);
        last = next;
      }
      if (path.length === 36) return path;
    }
    return [];
  }
  return { plan, clear };
}
