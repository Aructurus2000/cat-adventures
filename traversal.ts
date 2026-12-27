import R from "@dimforge/rapier3d-compat";
import { Quaternion, Vector3 as V } from "three";

export const tuning = {
  reach: 2.25,
  height: 1.85,
  hangTicks: 14,
  climb: 1.7,
  kick: 4.8,
};
export type ClimbableSurface = {
  collider: R.Collider;
  label: string;
  mode: "climb" | "lip";
  normal?: V;
  sideways?: boolean;
  exit?: V;
};

export function contact(
  world: R.World,
  cat: R.Collider,
  surfaces: Map<number, ClimbableSurface>,
  start: V,
  dir: V,
  range: number,
) {
  const hit = world.castRayAndGetNormal(
    new R.Ray(start, dir),
    range,
    true,
    undefined,
    undefined,
    cat,
  );
  if (!hit || Math.abs(hit.normal.y) > 0.12) return;
  const surface = surfaces.get(hit.collider.handle);
  const normal = new V().copy(hit.normal).setY(0).normalize();
  if (
    !surface ||
    normal.dot(dir) > -0.83 ||
    (surface.normal && surface.normal.dot(normal) < 0.92)
  )
    return;
  return {
    surface,
    normal,
    point: start.clone().addScaledVector(dir, hit.toi),
    distance: hit.toi,
  };
}
export type Grip = NonNullable<ReturnType<typeof contact>>;

export function ledge(
  world: R.World,
  start: V,
  face: Grip,
  clear: (a: V, b: V) => boolean,
) {
  const {
    normal,
    surface: { collider: shelf },
  } = face;
  const lip = face.point.clone();
  const above = lip.clone().addScaledVector(normal, -0.45);
  above.y = start.y + tuning.height + 0.12;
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
  const tangent = new V(normal.z, 0, -normal.x);
  for (const side of [-0.18, 0.18]) {
    const foot = above
      .clone()
      .addScaledVector(tangent, side)
      .setY(lip.y + 0.12);
    if (
      world.castRay(new R.Ray(foot, new V(0, -1, 0)), 0.16, true)?.collider
        .handle !== shelf.handle
    )
      return [];
  }
  const grip = lip
    .clone()
    .addScaledVector(normal, 0.35)
    .setY(lip.y - 0.12);
  const path: V[] = [];
  let last = start;
  // Raise the capsule clear of the lip before crossing it.
  for (const [goal, count] of [
    [grip, 22],
    [grip, tuning.hangTicks],
    [
      lip
        .clone()
        .addScaledVector(normal, 0.35)
        .setY(lip.y + 0.42),
      15,
    ],
    [
      lip
        .clone()
        .addScaledVector(normal, -0.48)
        .setY(lip.y + 0.36),
      16,
    ],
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

// Horizontal kinematic supports contribute their displacement once per fixed tick.
export class DynamicSupport {
  private phase = 0;
  private down = new V(0, -1, 0);
  private origin: V;
  velocity = new V();
  constructor(
    private body: R.RigidBody,
    private position: V,
    private rotation: Quaternion,
  ) {
    this.origin = position.clone();
  }
  reset() {
    this.phase = 0;
    this.rotation.identity();
    this.body.setRotation(this.rotation, true);
    this.body.setNextKinematicRotation(this.rotation);
    this.position.copy(this.origin);
    this.velocity.setScalar(0);
    this.body.setTranslation(this.origin, true);
    this.body.setNextKinematicTranslation(this.origin);
  }
  step(world: R.World, cat: R.Collider, p: V, ground: boolean, dt: number) {
    const riding =
      ground &&
      Math.abs(p.x - this.position.x) < 1.4 &&
      Math.abs(p.z - this.position.z) < 1.4 &&
      world
        .castRay(new R.Ray(p, this.down), 0.39, true, undefined, undefined, cat)
        ?.collider.parent()?.handle === this.body.handle;
    this.phase += dt * 0.85;
    const x = this.origin.x + 1.35 * Math.sin(this.phase);
    // Point velocity = centre velocity + angular velocity cross radius.
    const omega = 0.42;
    const half = this.phase / 0.85 * omega * 0.5;
    this.rotation.set(0, Math.sin(half), 0, Math.cos(half));
    this.body.setNextKinematicRotation(this.rotation);
    this.velocity.x = (x - this.position.x) / dt + omega * (p.z - this.position.z);
    this.velocity.z = -omega * (p.x - this.position.x);
    this.position.x = x;
    this.body.setNextKinematicTranslation(this.position);
    return riding ? this.velocity : undefined;
  }
}
