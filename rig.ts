import * as T from "three";
import R from "@dimforge/rapier3d-compat";
const clamp = T.MathUtils.clamp;
const sphere = new T.SphereGeometry(0.5, 12, 8);
const fur = 0xe37a37,
  cream = 0xffebc7,
  dark = 0x75372c;
function joint(parent: T.Object3D, name: string, x = 0, y = 0, z = 0) {
  const b = new T.Bone();
  b.name = name;
  b.position.set(x, y, z);
  parent.add(b);
  return b;
}
function part(
  b: T.Object3D,
  color: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  x = 0,
  g: T.BufferGeometry = sphere,
) {
  const mesh = new T.Mesh(g, new T.MeshStandardMaterial({ color }));
  mesh.position.set(x, y, z);
  mesh.scale.set(w, h, d);
  b.add(mesh);
  return mesh;
}
export function createRig(cat: T.Group, world: R.World, col: R.Collider) {
  const root = joint(cat, "spine"),
    hips = joint(root, "pelvis", 0, 0, 0.185),
    chest = joint(root, "chest", 0, 0, -0.185);
  part(root, fur, 0.025, 0, 0.27, 0.245, 0.59);
  part(hips, fur, 0.01, 0, 0.29, 0.27, 0.28);
  part(chest, fur, 0.015, 0, 0.29, 0.27, 0.29);
  const neck = joint(chest, "neck", 0, 0.05, -0.06),
    head = joint(neck, "head", 0, 0.1, -0.105);
  part(neck, cream, 0.03, -0.04, 0.21, 0.22, 0.2);
  part(head, fur, 0, 0, 0.345, 0.29, 0.294);
  part(head, cream, -0.045, -0.115, 0.18, 0.105, 0.09);
  part(head, dark, -0.022, -0.159, 0.048, 0.033, 0.028);
  for (const side of [-1, 1]) {
    part(
      head,
      fur,
      0.14,
      0,
      0.134,
      0.17,
      0.11,
      side * 0.102,
      new T.ConeGeometry(0.5, 1, 4),
    );
    part(head, 0x212535, 0.02, -0.126, 0.04, 0.063, 0.027, side * 0.076);
  }
  const tail: T.Bone[] = [];
  for (let i = 0; i < 4; i++) {
    const b = joint(
      tail.at(-1) ?? hips,
      "tail" + i,
      0,
      i ? 0 : 0.045,
      i ? 0.125 : 0.095,
    );
    part(
      b,
      i === 3 ? cream : i === 2 ? dark : fur,
      0,
      0.065,
      0.071,
      0.071,
      0.17,
    );
    tail.push(b);
  }
  const legs = Array.from({ length: 4 }, (_, i) => {
    const front = i % 2 === 0,
      side = i < 2 ? -1 : 1;
    const a = front ? 0.175 : 0.17,
      b = front ? 0.19 : 0.16,
      c = front ? 0.035 : 0.105;
    const upper = joint(
      front ? chest : hips,
      front ? "shoulder" : "hip",
      side * 0.121,
    );
    const lower = joint(upper, front ? "elbow" : "knee", 0, -a);
    const ankle = joint(lower, front ? "wrist" : "hock", 0, -b);
    const foot = joint(ankle, "paw", 0, -c);
    part(upper, fur, -a / 2, 0, 0.108, a + 0.06, 0.116);
    part(lower, dark, -b / 2, 0, 0.075, b + 0.05, 0.078);
    part(ankle, fur, -c / 2, 0, 0.071, c + 0.042, 0.069);
    part(foot, cream, 0, -0.018, 0.091, 0.066, 0.128);
    return { upper, lower, ankle, foot, a, b, c, front, side, floor: 0 };
  });
  const helper = new T.SkeletonHelper(root);
  helper.renderOrder = 12;
  Object.assign(helper.material, {
    depthTest: false,
    depthWrite: false,
    transparent: true,
  });
  cat.parent!.add(helper);
  let clock = 0,
    probe = 0,
    roll = 0;
  const point = new T.Vector3(),
    down = new T.Vector3(0, -1, 0);
  function reset() {
    clock = probe = roll = 0;
    for (const l of legs) l.floor = 0;
    tail.forEach((b) => b.rotation.set(0, 0, 0));
  }
  const controls = {
    charge: 0,
    side: 1,
    brace: 0,
    lean: 0,
    turn: 0,
    support: [0.5, 0.5],
  };
  function pose(
    dt: number,
    phase: number,
    speed: number,
    ground: boolean,
    climb: boolean,
    hang: boolean,
    vy: number,
    air: number,
    land: number,
    paw: number,
    pitch: number,
    debug: boolean,
  ) {
    clock += dt;
    helper.visible = debug;
    const grip = climb || hang,
      move = Math.min(1, speed * 2),
      push = air < 0.12 && !ground && !grip;
    const crouch =
      controls.charge * 0.086 +
      land * 0.46 +
      (push ? 0.062 * Math.max(0, 1 - air / 0.075) : 0);
    const damp = 1 - Math.exp(-20 * dt);
    root.position.y =
      0.337 -
      crouch +
      (ground
        ? 0.008 * Math.sin(clock * 3) + 0.012 * move * Math.sin(phase * 2)
        : 0);
    root.rotation.x +=
      ((grip
        ? 1.22
        : ground
          ? controls.brace
            ? 0.49
            : clamp(pitch - controls.lean, -0.32, 0.32)
          : clamp(vy * 0.049, -0.32, 0.36)) -
        root.rotation.x) *
      damp;
    root.rotation.z +=
      (ground
        ? roll - controls.turn * 0.038 - root.rotation.z
        : -root.rotation.z) * damp;
    chest.rotation.y = 0.065 * move * Math.sin(phase);
    hips.rotation.y = -chest.rotation.y;
    neck.rotation.x = -root.rotation.x * 0.53;
    head.rotation.y = controls.turn * 0.065;
    head.rotation.x = 0.03 * Math.sin(clock * 2);
    for (let i = 0; i < 4; i++) {
      const t = tail[i],
        k = 1 - Math.exp(-dt * (14 - i * 2));
      t.rotation.x += ((i ? -0.11 : ground ? -0.54 : 0.34) - t.rotation.x) * k;
      t.rotation.y +=
        ((i ? tail[i - 1].rotation.y * 0.83 : 0.29 * Math.sin(clock * 2.7)) -
          t.rotation.y) *
        k;
    }
    root.updateWorldMatrix(true, true);
    const sample = ground && clock >= probe;
    if (sample) probe = clock + 0.032;
    let bank = 0;
    legs.forEach((l, i) => {
      const { a, b, c, front, upper, lower, ankle, foot } = l;
      const cycle =
        (100 + phase / (2 * Math.PI) + (i === 0 || i === 3 ? 0 : 0.5)) % 1;
      const swing = cycle > 0.5 ? Math.sin((cycle - 0.5) * 2 * Math.PI) : 0;
      const stride = move * (speed > 3 ? 0.144 : 0.114);
      let z =
        (front ? -0.028 : 0.025) + stride * (1 - 4 * Math.abs(cycle - 0.5));
      let y = -root.position.y + 0.026 + swing * move * 0.092;
      if (ground) {
        if (sample) {
          point.set(0, 0, z);
          upper.localToWorld(point);
          point.y = cat.position.y + 0.39;
          const hit = world.castRay(
            new R.Ray(point, down),
            0.66,
            true,
            undefined,
            undefined,
            col,
          );
          l.floor = hit ? clamp(0.39 - hit.toi, -0.11, 0.16) : 0;
        }
        bank += l.side * l.floor;
        y +=
          l.floor +
          Math.sin(root.rotation.x) * (upper.parent!.position.z + z) -
          l.side * 0.121 * root.rotation.z;
      } else if (grip) {
        const step = climb
          ? 0.093 * Math.sin(phase * 2 + i * Math.PI + (i > 1 ? Math.PI : 0))
          : 0;
        z = front ? -0.143 + step : 0.08 + step;
        y = front ? -0.245 : -0.345;
      } else {
        z = front ? -0.16 : 0.155;
        y = push && !front ? -0.38 : front && vy < 0 ? -0.32 : -0.185;
      }
      if (front && l.side === controls.side && paw > 0) {
        const reach = clamp(1 - Math.abs(0.155 - paw) / 0.09, 0, 1);
        z = 0.04 - 0.43 * reach;
        y = -0.16 + 0.25 * reach;
      }
      if (front && controls.brace) {
        const contact = new T.Vector3(
          l.side * 0.12,
          0.45,
          -controls.support[i / 2],
        );
        cat.localToWorld(contact);
        upper.parent!.worldToLocal(contact).sub(upper.position);
        y = contact.y;
        z = contact.z;
      }
      // Solve in the sagittal plane, keeping elbows caudal and knees cranial.
      const toe = front ? 0.04 : 0.53;
      const dy = y + c * Math.cos(toe),
        dz = z + c * Math.sin(toe);
      const d = clamp(Math.hypot(dy, dz), 0.112, a + b - 0.002);
      const pole = front ? -1 : 1;
      upper.rotation.x =
        Math.atan2(-dz, -dy) +
        pole * Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1));
      lower.rotation.x =
        -pole * Math.acos(clamp((d * d - a * a - b * b) / (2 * a * b), -1, 1));
      ankle.rotation.x = toe - upper.rotation.x - lower.rotation.x;
      foot.rotation.x = -toe - root.rotation.x;
    });
    roll = clamp(bank / 0.484, -0.16, 0.16);
  }
  return Object.assign(controls, { pose, reset, legs, root });
}
