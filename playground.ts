import * as T from "three";
import R from "@dimforge/rapier3d-compat";
const V = T.Vector3;
type Block = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  c: number,
) => R.Collider;
export function playground(
  scene: T.Scene,
  world: R.World,
  col: R.Collider,
  block: Block,
  prop: (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: number,
    c: number,
  ) => R.RigidBody,
  props: { mesh: T.Object3D }[],
) {
  const sphere = new T.SphereGeometry(0.5, 12, 8);
  function piece(
    parent: T.Object3D,
    c: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    g: T.BufferGeometry = sphere,
  ) {
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: c }));
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  const ochre = 0xcb874a,
    blue = 0x396b90;
  block(8.4, 0.035, 7.5, 2.1, 0.07, 2.1, ochre);
  for (const s of [-1, 1]) {
    block(8.4 + s, 0.36, 7.5, 0.1, 0.72, 2.1, ochre);
    block(8.4, 0.36, 7.5 + s, 1.9, 0.72, 0.1, ochre);
    block(-5 + s * 0.63, 0.3, 6.9, 0.12, 0.6, 3, blue);
  }
  // Translucent barrel with a low rectangular clearance and open ends.
  block(-5, 0.63, 6.9, 1.38, 0.12, 3, blue);
  const tube = piece(
    scene,
    0x78e1ef,
    -5,
    0,
    6.9,
    1,
    1,
    1,
    new T.CylinderGeometry(0.84, 0.84, 3, 20, 1, true, 0, Math.PI),
  );
  tube.rotation.x = Math.PI / 2;
  tube.rotation.y = Math.PI / 2;
  tube.material.side = T.DoubleSide;
  tube.material.transparent = true;
  tube.material.opacity = 0.32;
  for (const z of [5.4, 8.4])
    piece(
      scene,
      blue,
      -5,
      0.01,
      z,
      1,
      1,
      1,
      new T.TorusGeometry(0.84, 0.04, 6, 20, Math.PI),
    );
  const near = (p: R.Vector, x: number, z: number, r: number) =>
    p.y < 0.46 && Math.hypot(p.x - x, p.z - z) < r;
  const warm = (p: R.Vector) => near(p, -2, 4.75, 0.81);
  piece(scene, 0xff953a, -2, 0.016, 4.75, 2, 0.042, 2);
  piece(
    scene,
    0xffdb67,
    -2,
    0.04,
    4.75,
    1,
    1,
    1,
    new T.TorusGeometry(0.84, 0.04, 6, 28),
  ).rotation.x = Math.PI / 2;
  piece(scene, 0x389cd6, 2, 0.015, 2, 2, 0.025, 2);
  const ripple = piece(
    scene,
    0xb4ffff,
    2,
    0.033,
    2,
    1,
    1,
    1,
    new T.TorusGeometry(1, 0.024, 5, 24),
  );
  ripple.rotation.x = Math.PI / 2;
  const drops = Array.from({ length: 6 }, () =>
    piece(scene, 0x68eaff, 2, 0, 2, 0.04, 0.08, 0.04),
  );
  const mouse = new T.Group();
  scene.add(mouse);
  piece(mouse, 0x805970, 0, 0, 0, 0.23, 0.19, 0.38);
  for (const s of [-1, 1]) {
    piece(mouse, 0xffab98, s * 0.084, 0.08, -0.1, 0.11, 0.12, 0.04);
    piece(mouse, 0x15162b, s * 0.06, 0.02, -0.153, 0.036, 0.04, 0.035);
    for (const z of [-0.08, 0.08])
      piece(mouse, 0xf9bd99, s * 0.08, -0.074, z, 0.065, 0.06, 0.1);
  }
  const tail = piece(mouse, 0xec94ab, 0, 0, 0.27, 0.028, 0.03, 0.29);
  const dir = new V(),
    q = new T.Quaternion(),
    mouseShape = new R.Ball(0.092);
  let held = false,
    t = 0,
    turn = 0,
    splash = 1,
    drink = 0,
    wet = false;
  function clear(p: T.Vector3, v: T.Vector3, d: number) {
    return !world.castShape(
      p,
      q,
      v,
      mouseShape,
      d,
      true,
      undefined,
      undefined,
      col,
    );
  }
  function catchable(p: T.Vector3) {
    if (!near(p, mouse.position.x, mouse.position.z, 0.78)) return false;
    dir.subVectors(mouse.position, p);
    return clear(p, dir.normalize(), p.distanceTo(mouse.position));
  }
  function interact(p: T.Vector3) {
    if (held) {
      held = false;
      turn = 0;
      return true;
    }
    if (catchable(p)) {
      held = true;
      return true;
    }
    if (near(p, 2, 2, 0.73)) {
      drink = 2;
      return true;
    }
    return false;
  }
  function chase(p: T.Vector3, dt: number) {
    const a = mouse.position;
    if (held) {
      mouse.scale.setScalar(0.78);
      tail.rotation.y = 0.5 * Math.sin(14 * t);
      if (p.distanceTo(a) > 1.06) held = false;
      return;
    }
    mouse.scale.setScalar(1);
    const flee = a.distanceTo(p) < 2.4;
    if (flee) turn = Math.atan2(p.x - a.x, p.z - a.z);
    else turn += dt * 1.5 * Math.sin(2 * t);
    const step = dt * (flee ? 1.63 : 0.62);
    for (const angle of [turn, turn + 1.3, turn - 1.3, turn + Math.PI]) {
      dir.set(-Math.sin(angle), 0, -Math.cos(angle));
      if (
        Math.abs(a.x + dir.x * step) > 4.3 ||
        Math.abs(a.z + dir.z * step + 7.3) > 1.55 ||
        !clear(a, dir, 0.14 + step)
      )
        continue;
      a.addScaledVector(dir, step);
      mouse.rotation.y = turn = angle;
      break;
    }
    tail.rotation.y = 0.35 * Math.sin(18 * t);
  }
  // Measure normal impulses at real contacts, independent of sliding speed.
  block(5.45, 0.16, 7.65, 2.2, 0.32, 0.65, ochre);
  const cup = prop(5, 0.53, 7.65, 0.3, 0.41, 0.3, 0.32, 0xfdf1d9),
    ceramic = props.at(-1)!.mesh;
  piece(
    ceramic,
    0xe47252,
    0,
    0.47,
    0,
    3.33,
    2.44,
    3.33,
    new T.TorusGeometry(0.17, 0.028, 6, 16),
  ).rotation.x = Math.PI / 2;
  piece(
    ceramic,
    0xffefd2,
    0.6,
    0.05,
    0,
    3.33,
    2.44,
    3.33,
    new T.TorusGeometry(0.1, 0.027, 6, 14),
  );
  const carton = prop(5.94, 0.54, 7.65, 0.42, 0.43, 0.43, 0.48, ochre),
    card = props.at(-1)!.mesh;
  const original = card.scale.clone();
  const crease = piece(
    card,
    0x583225,
    0,
    0,
    0.51,
    0.08,
    0.94,
    0.04,
    new T.BoxGeometry(),
  );
  crease.rotation.z = 0.42;
  const bits = Array.from({ length: 6 }, () =>
    piece(
      scene,
      0xffedce,
      0,
      0,
      0,
      0.11,
      0.09,
      0.13,
      new T.TetrahedronGeometry(0.66),
    ),
  );
  let life = 0;
  const origin = new V();
  function impact(b: R.RigidBody) {
    let peak = 0;
    const c = b.collider(0);
    world.contactPairsWith(c, (other) =>
      world.contactPair(c, other, (m) => {
        let sum = 0;
        for (let i = 0; i < m.numContacts(); i++)
          sum += Math.abs(m.contactImpulse(i));
        peak = Math.max(peak, sum);
      }),
    );
    return peak / b.mass();
  }
  function reset() {
    held = wet = false;
    t = turn = life = drink = 0;
    splash = 1;
    mouse.position.set(0, 0.116, -6.5);
    mouse.scale.setScalar(1);
    cup.setEnabled(true);
    ceramic.visible = true;
    card.scale.copy(original);
    crease.visible = false;
    for (const m of [...bits, ...drops, ripple]) m.visible = false;
  }
  reset();
  function tick(p: T.Vector3, dt: number) {
    t += dt;
    chase(p, dt);
    drink = Math.max(0, drink - dt);
    const water = near(p, 2, 2, 0.98);
    if (water && (!wet || (drink && splash > 0.65))) {
      splash = 0;
      ripple.position.set(p.x, 0.04, p.z);
    }
    wet = water;
    splash += dt;
    ripple.visible = splash < 0.7;
    ripple.scale.setScalar(splash);
    drops.forEach((m, i) => {
      m.visible = splash < 0.44;
      if (m.visible)
        m.position.set(
          ripple.position.x + splash * Math.cos(i),
          0.035 + 5 * splash * (0.44 - splash),
          ripple.position.z + splash * Math.sin(i),
        );
    });
    if (ceramic.visible && !cup.isSleeping() && impact(cup) > 2.08) {
      origin.copy(cup.translation());
      cup.setEnabled(false);
      ceramic.visible = false;
      life = 3;
    }
    if (!crease.visible && !carton.isSleeping() && impact(carton) > 1.9) {
      crease.visible = true;
      card.scale.set(0.45, 0.34, 0.43);
      crease.rotation.z = 0.56;
    }
    if (life > 0) {
      life = Math.max(0, life - dt);
      bits.forEach((m, i) => {
        m.visible = life > 0;
        const u = Math.min(0.63, 3 - life),
          a = (i * Math.PI) / 3;
        m.position.set(
          origin.x + u * Math.cos(a),
          Math.max(0.04, origin.y + u * (1.6 + i * 0.14) - 8 * u * u),
          origin.z + u * Math.sin(a),
        );
        m.rotation.set(i, u * 11, u * 7);
      });
    }
  }
  return {
    reset,
    tick,
    warm,
    interact,
    cancel: () => {
      drink = 0;
    },
    drinking: () => drink > 0,
    hint(p: T.Vector3) {
      if (held) return "Мышка поймана · E отпустить";
      if (catchable(p)) return "E поймать мышку";
      if (near(p, 2, 2, 0.73)) return drink ? "Пьёт воду" : "E пить";
      if (warm(p)) return "Тепло · остановись на 3 секунды";
      if (Math.abs(p.x + 5) < 1.15 && Math.abs(p.z - 6.9) < 2.6)
        return "Труба · X и WASD";
      if (Math.hypot(p.x - 8.4, p.z - 7.5) < 2)
        return "Коробка · прыжок с зажатием пробела · X лечь";
      if (Math.hypot(p.x - 5.45, p.z - 7.65) < 2)
        return "F / G · сбей чашку и коробку с полки";
      return "";
    },
  };
}
