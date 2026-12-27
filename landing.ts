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
  function plan(start: Vector3, forward: Vector3, grip = false) {
    const support = world.castRay(
      new R.Ray(start, down),
      0.4,
      true,
      undefined,
      undefined,
      cat,
    )?.collider.handle;
    for (const angle of grip ? [0] : [0, 0.16, -0.16]) {
      const dir = forward.clone().applyAxisAngle(down, angle);
      for (const distance of grip
        ? [0.69, 0.82]
        : [1.5, 1.25, 1.8, 1, 2.05, 0.78, 2.3]) {
        const origin = start.clone().addScaledVector(dir, distance);
        origin.y += grip ? 0.56 : 1.12;
        const top = world.castRayAndGetNormal(
          new R.Ray(origin, down),
          2.2,
          true,
          undefined,
        );
        if (
          !top ||
          top.collider.handle === support ||
          !top.collider.parent()?.isFixed() ||
          top.normal.y < 0.99
        )
          continue;
        const end = origin.clone().addScaledVector(down, top.toi - 0.355);
        if (
          end.y - start.y > 1.35 ||
          end.y - start.y < (grip ? 0.32 : -0.98) ||
          (end.y < 0.4 && start.y < 0.5)
        )
          continue;
        // Reject overhangs and narrow ledges before sweeping the full capsule.
        if (
          [
            [0.17, 0],
            [-0.17, 0],
            [0, 0.17],
            [0, -0.17],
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
        const count = grip ? 20 : 36;
        for (let i = 1; i <= count; i++) {
          const t = i / count;
          // Lift clear of a close vertical face before pulling across.
          const u = grip ? Math.max(0, (t - 0.42) / 0.58) : t;
          const next = start.clone().lerp(end, u * u * (3 - 2 * u));
          next.y =
            start.y + (end.y - start.y) * t + (grip ? 2.9 : 3.6) * t * (1 - t);
          if (!clear(last, next)) break;
          path.push(next);
          last = next;
        }
        if (path.length === count) return path;
      }
    }
    return [];
  }
  return { plan, clear };
}
