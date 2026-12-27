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
  const head = new R.Ball(0.12);
  function headClear(p: Vector3, dir: Vector3) {
    return !world.castShape(
      p.clone().setY(p.y + 0.095),
      rotation,
      dir,
      head,
      0.42,
      true,
      undefined,
      undefined,
      cat,
      undefined,
      (c) => !!c.parent()?.isFixed(),
    );
  }
  function plan(
    start: Vector3,
    forward: Vector3,
    grip = false,
    view?: { eye: Vector3; pitch: number; last?: Vector3 },
  ) {
    const support = world.castRay(
      new R.Ray(start, down),
      0.4,
      true,
      undefined,
      undefined,
      cat,
    )?.collider.handle;
    const candidates: { end: Vector3; score: number }[] = [];
    for (const angle of view
      ? [0, 0.15, -0.15, 0.31, -0.31]
      : grip
        ? [0]
        : [0, 0.16, -0.16]) {
      const dir = forward.clone().applyAxisAngle(down, angle);
      for (const distance of view
        ? [0.8, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.2, 2.4]
        : grip
          ? [0.69, 0.82]
          : [1.5, 1.25, 1.8, 1, 2.05, 0.78, 2.3]) {
        const origin = start.clone().addScaledVector(dir, distance);
        origin.y += grip ? 0.56 : 1.12;
        const top = world.castRayAndGetNormal(
          new R.Ray(origin, down),
          view ? 3.6 : 2.2,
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
          end.y - start.y < (grip ? 0.32 : view ? -2.05 : -0.98) ||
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
        if (!view) {
          const path = arc(end);
          if (path.length) return path;
          continue;
        }
        const sight = end
          .clone()
          .setY(end.y - 0.31)
          .sub(view.eye);
        if (
          world.castRay(
            new R.Ray(view.eye, sight),
            0.997,
            true,
            undefined,
            undefined,
            cat,
          )
        )
          continue;
        const dy = end.y - start.y;
        const sticky =
          view.last && end.distanceToSquared(view.last) < 0.07 ? 0.27 : 0;
        const score =
          Math.abs(angle) * 2 +
          Math.abs(distance - 1.5) * 0.38 +
          Math.abs(dy + (view.pitch - 0.5) * 2.6) * 0.32 -
          sticky;
        candidates.push({ end, score });
      }
    }
    candidates.sort((a, b) => a.score - b.score);
    for (const { end } of candidates.slice(0, 8)) {
      const path = arc(end);
      if (path.length) return path;
    }
    return [];
    function arc(end: Vector3) {
      const path: Vector3[] = [];
      const facing = end.clone().sub(start).setY(0).normalize();
      let last = start;
      const count = grip ? 20 : view ? 29 : 36;
      for (let i = 1; i <= count; i++) {
        const t = i / count;
        // Lift clear of a close vertical face before pulling across.
        const u = grip
          ? Math.max(0, (t - 0.42) / 0.58)
          : view && end.y < start.y - 0.25
            ? Math.min(1, t * 1.32)
            : t;
        const next = start.clone().lerp(end, u * u * (3 - 2 * u));
        next.y =
          start.y +
          (end.y - start.y) * t +
          (grip ? 2.9 : view ? 2.6 + Math.abs(end.y - start.y) * 1.65 : 3.6) *
            t *
            (1 - t);
        if (!clear(last, next) || (view && !headClear(next, facing))) break;
        path.push(next);
        last = next;
      }
      return path.length === count ? path : [];
    }
  }
  return { plan, clear, headClear };
}
