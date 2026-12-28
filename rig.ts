import { sheet } from "./wind";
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
    lumbar = joint(root, "lumbar", 0, 0, 0.07),
    thorax = joint(root, "thoracic", 0, 0, -0.07),
    hips = joint(lumbar, "pelvis", 0, 0, 0.115),
    chest = joint(thorax, "chest", 0, 0, -0.115);
  part(root, fur, 0.025, 0, 0.27, 0.245, 0.59);
  part(hips, fur, 0.01, 0, 0.29, 0.27, 0.28);
  part(chest, fur, 0.015, 0, 0.29, 0.27, 0.29);
  const neck = joint(chest, "neck", 0, 0.05, -0.06),
    head = joint(neck, "head", 0, 0.1, -0.105);
  part(neck, cream, 0.03, -0.04, 0.21, 0.22, 0.2);
  part(head, fur, 0, 0, 0.345, 0.29, 0.294);
  part(head, cream, -0.045, -0.115, 0.18, 0.105, 0.09);
  part(head, dark, -0.022, -0.159, 0.048, 0.033, 0.028);
  const jaw = joint(head, "jaw", 0, -0.075, -0.07),
    ears: T.Bone[] = [],
    eyes: T.Bone[] = [];
  part(jaw, cream, -0.011, -0.045, 0.122, 0.053, 0.086);
  for (const side of [-1, 1]) {
    const ear = joint(head, "ear", side * 0.102, 0.085),
      eye = joint(head, "eye", side * 0.076, 0.02, -0.104);
    ears.push(ear);
    eyes.push(eye);
    part(
      ear,
      fur,
      0.055,
      0,
      0.134,
      0.17,
      0.11,
      0,
      new T.ConeGeometry(0.5, 1, 4),
    );
    part(eye, 0x212535, 0, -0.022, 0.04, 0.063, 0.027);
  }
  const feelers: T.Bone[] = [];
  for (const side of [-1, 1])
    for (let row = -1; row <= 1; row++) {
      const whisker = joint(
        head,
        "whisker" + side + "_" + row,
        side * 0.071,
        -0.04 + row * 0.013,
        -0.135,
      );
      part(whisker, cream, 0, 0, 0.17, 0.007, 0.007, 0.078 * side);
      feelers.push(whisker);
    }
  const tail: T.Bone[] = [];
  for (let i = 0; i < 10; i++) {
    const b = joint(
      tail.at(-1) ?? hips,
      "tail" + i,
      0,
      i ? 0 : 0.045,
      i ? 0.053 : 0.095,
    );
    part(
      b,
      i === 9 ? cream : i === 8 ? dark : fur,
      0,
      0.036,
      0.071,
      0.071,
      0.112,
    );
    tail.push(b);
  }
  const legs = Array.from({ length: 4 }, (_, i) => {
    const front = i % 2 === 0,
      side = i < 2 ? -1 : 1;
    const a = front ? 0.175 : 0.17,
      b = front ? 0.19 : 0.16,
      c = front ? 0.035 : 0.105;
    const blade = front ? joint(chest, "scapula", side * 0.121, 0.084) : null;
    const upper = joint(
      blade ?? hips,
      front ? "shoulder" : "hip",
      front ? 0 : side * 0.121,
      front ? -0.084 : 0,
    );
    const lower = joint(upper, front ? "elbow" : "knee", 0, -a);
    const ankle = joint(lower, front ? "wrist" : "hock", 0, -b);
    const foot = joint(ankle, "paw", 0, -c);
    part(upper, fur, -a / 2, 0, 0.108, a + 0.06, 0.116);
    part(lower, dark, -b / 2, 0, 0.075, b + 0.05, 0.078);
    part(ankle, fur, -c / 2, 0, 0.071, c + 0.042, 0.069);
    part(foot, cream, 0, -0.006, 0.091, 0.066, 0.098);
    const digits = joint(foot, "digits", 0, 0, -0.037);
    part(digits, cream, 0, -0.022, 0.084, 0.053, 0.062);
    return {
      blade,
      digits,
      upper,
      lower,
      ankle,
      foot,
      a,
      b,
      c,
      front,
      side,
      anchor: new T.Vector3(),
      planted: false,
      supported: false,
      floor: 0,
    };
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
    balance = 0,
    roll = 0;
  const point = new T.Vector3(),
    down = new T.Vector3(0, -1, 0);
  let gait = 0,
    grade = 0,
    lastYaw = 0;
  const offsets = [0.06, -0.12, -0.37, 0.31];
  const previousPosition = new T.Vector3();
  const inward = new T.Vector3();
  function reset() {
    previousPosition.copy(cat.position);
    gait =
      grade =
      lastYaw =
      controls.sit =
      controls.loaf =
      controls.sleep =
      controls.pet = controls.lap =
        0;
    for (const l of legs) l.supported = false;
    clock = probe = balance = roll = 0;
    for (const l of legs) {
      l.floor = 0;
      l.planted = false;
    }
    helper.bones.forEach((b) => b.rotation.set(0, 0, 0));
    controls.gazeYaw =
      controls.turn =
      controls.charge =
      controls.lean =
      controls.brace =
        0;
  }
  const controls = {
    low: 0,
    curl: 0,
    lab: false,
    sit: 0,
    loaf: 0,
    sleep: 0,
    pet: 0,
    lap: 0,
    look: 0,
    alarm: 0,
    stalk: 0,
    sniff: 0,
    tap: 0,
    lick: 0,
    stretch: 0,
    drink: 0,
    knead: 0,
    rub: 0,
    bite: 0,
    sun: 0,
    wash: 0,
    scratch: 0,
    reach: 0.43,
    relax: 1,
    tuck: 0,
    gazeYaw: 0,
    charge: 0,
    catchPose: 0,
    tapSide: 1,
    side: 1,
    brace: 0,
    swim: 0,
    chase: 0,
    shake: 0,
    recoil: 0,
    lean: 0,
    turn: 0,
    fabric: undefined as undefined | ((p:T.Vector3,dir:T.Vector3,load:number)=>void),
    gripHandle: null as number | null,
    support: [0.5, 0.5],
  };
  const basePose = new T.Quaternion();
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
    if (!clock) basePose.identity();
    root.quaternion.copy(basePose);
    clock += dt;
    helper.visible = debug;
    const grip = climb || hang,
      move = Math.min(1, speed * 2),
      push = air < 0.12 && !ground && !grip;
    const lab = controls.lab,
      { sit, loaf, sleep } = controls;
    const turnStep = Math.sin(cat.rotation.y - lastYaw);
    lastYaw = cat.rotation.y;
    gait +=
      (T.MathUtils.smoothstep(speed, 2.5, 4.7) - gait) *
      (1 - Math.exp(-9 * dt));
    const lap = controls.lap;
    const wipe = controls.wash * (0.5 - 0.5 * Math.cos(clock * 5));
    const crouch =
      0.075 * sit +
      0.104 * loaf -
      0.024 * controls.alarm +
      (controls.low === 2 ? 0.154 * controls.relax : controls.low ? 0.116 : 0) +
      controls.stalk * 0.095 +
      controls.sniff * 0.062 +
      controls.drink * 0.093 +
      controls.knead * 0.035 +
      controls.charge * 0.086 +
      land * (lab ? 0.53 : 0.46) +
      (push ? 0.062 * Math.max(0, 1 - air / 0.075) : 0);
    const damp = 1 - Math.exp(-20 * dt);
    root.position.y =
      0.337 -
      crouch +
      (ground
        ? 0.008 * Math.sin(clock * 3) +
          (lab ? 0.007 : 0.012) * move * Math.sin(phase * 2)
        : 0);
    root.rotation.x +=
      ((grip
        ? 1.22
        : ground
          ? controls.brace
            ? 0.49
            : clamp(
                pitch + (lab ? grade * 0.45 : 0) - controls.lean,
                -0.32,
                0.32,
              ) -
              0.53 * controls.stretch -
              controls.drink * 0.39 +
              0.58 * controls.scratch +
              0.46 * sit
          : clamp(vy * 0.049, -0.32, 0.36)) -
        root.rotation.x) *
      damp;
    root.rotation.z +=
      (ground
        ? roll +
          controls.rub * 0.19 +
          controls.knead * 0.045 * Math.sin(clock * 8) +
          controls.sun * 0.96 -
          controls.turn * 0.038 -
          root.rotation.z
        : -root.rotation.z) * damp;
    const arch = clamp(
      Math.max(0,-controls.pet)*.20 + 0.14 * controls.recoil + 0.31 * controls.alarm +
        0.11 * sleep +
        controls.stretch * 0.19 +
        crouch * 2.2 +
        (hang ? 0.18 : climb ? 0.08 : 0) +
        controls.lean * 0.5,
      -0.13,
      0.24,
    );
    lumbar.rotation.x += (arch - lumbar.rotation.x) * damp;
    thorax.rotation.x += (-arch * 0.78 - thorax.rotation.x) * damp;
    chest.rotation.y =
      (lab && controls.low ? 0.112 : 0.065) * move * Math.sin(phase);
    hips.rotation.y = -chest.rotation.y + 0.75 * sleep;
    thorax.rotation.y = -0.8 * sleep;
    lumbar.rotation.y = 0.55 * sleep;
    chest.rotation.y -= 0.54 * sleep;
    neck.rotation.y = -0.73 * sleep + 0.22 * wipe;

    const curlSide = controls.chase * (0.83 + 0.17 * Math.sin(clock * 7));
    hips.rotation.y += 0.58 * curlSide;
    lumbar.rotation.y += 0.34 * curlSide - controls.shake * 0.26;
    thorax.rotation.y += -0.55 * curlSide + controls.shake * 0.35;
    neck.rotation.y += -0.29 * curlSide + controls.shake * 0.42;
    neck.rotation.x = -root.rotation.x * (lab ? 0.66 : 0.53);
    if (lab) {
      neck.rotation.y -= chest.rotation.y * 0.42;
      lumbar.rotation.x += gait * 0.065 * Math.sin(phase);
      hips.rotation.x = controls.low ? 0.045 * move * Math.sin(phase) : 0;
    }
    // Fold the neck away from nearby geometry while the capsule slides.
    neck.rotation.x += Math.min(1.48, controls.tuck * 7);
    head.rotation.y +=
      (controls.look * 0.72 +
        controls.turn * 0.05 -
        chest.rotation.y -
        head.rotation.y) *
      damp;
    eyes.forEach((eye, i) => {
      const calm =
        ground && speed < 0.04 && !paw && !controls.curl && !controls.brace;
      const blink = calm
        ? Math.max(0, 1 - Math.abs((clock % 4.8) - 1.5) / 0.44)
        : 0;
      eye.scale.y =
        1 -
        0.94 *
          Math.max(
            blink * blink,
            controls.knead * Math.max(0, Math.sin(clock * 4)) ** 6,
          );
      eye.scale.y *= Math.max(.03, 1 - Math.max(.97*sleep,.68*Math.abs(controls.pet)) - .4*loaf);
      eye.rotation.y +=
        (controls.look * 0.42 + controls.turn * 0.015 - eye.rotation.y) * damp;
      const ear = ears[i];
      ear.rotation.y +=
        ((i ? 0.68 : 1.12) * controls.look +
          (i ? 1 : -1) * controls.alarm * 0.52 -
          ear.rotation.y) *
        damp;
      ear.rotation.x += ((grip ? 0.22 : -crouch * 3 + Math.max(0,controls.pet)*.37*Math.sin(clock*13)) - ear.rotation.x) * damp;
      ear.rotation.z +=
        ((i ? -0.2 : 0.2) + controls.turn * 0.16 - ear.rotation.z) * damp;
    });
    controls.gazeYaw = head.rotation.y + eyes[0].rotation.y + chest.rotation.y;
    jaw.rotation.x += ((speed > 3 || grip ? -0.24 : 0) - jaw.rotation.x) * damp;
    head.rotation.x =
      0.03 * Math.sin(clock * 2) - Math.min(1.48, controls.tuck * 7);
    for (let i = 0; i < tail.length; i++) {
      const t = tail[i],
        k = 1 - Math.exp(-dt * ((lab ? 15 : 18) - i * (lab ? 1.14 : 1.5)));
      const wrap = Math.min(1, sit + sleep + 0.5 * loaf + curlSide);
      const base =
        controls.low === 2
          ? -0.04
          : ground
            ? -0.54 - 0.46 * move + 0.57 * controls.stalk
            : 0.34;
      t.rotation.x +=
        ((i
          ? (-0.055 + 0.07 * controls.stalk) * (1 - wrap)
          : base * (1 - wrap) + 0.22 * wrap - 0.62 * controls.alarm) -
          t.rotation.x) *
        k;
      t.rotation.y +=
        (wrap * (i === 0 ? 1.25 : i < 5 ? 0.39 : 0.18) +
          (1 - wrap) *
            (i
              ? tail[i - 1].rotation.y * 0.83 -
                (ground ? 0 : controls.turn * 0.018) +
                (i >= 7
                  ? (0.17 * controls.stalk +
                      0.14 * controls.catchPose +
                      0.19 * controls.tap) *
                    Math.sin(clock * 13)
                  : 0)
              : 0.048 * Math.sin(clock * 1.1) +
                controls.alarm * 0.34 * Math.sin(clock * 19) -
                controls.turn * 0.14) -
          t.rotation.y) *
        k;
    }
    const washWave = Math.sin(clock * 8);
    head.rotation.x -=
      controls.sniff * (0.52 + 0.11 * Math.sin(clock * 11)) +
      0.16 * controls.stalk -
      0.14 * controls.alarm;
    neck.rotation.x -= 0.45 * controls.sniff + 0.1 * controls.stalk;
    jaw.rotation.x -=
      controls.lick * (0.31 + 0.28 * Math.sin(clock * 17)) * damp;

    feelers.forEach((w, i) => {
      const sign = i < 3 ? -1 : 1;
      w.rotation.y =
        sign *
        (0.25 +
          0.38 * controls.sniff +
          0.32 * controls.stalk +
          0.18 * controls.wash +
          0.12 * Math.sin(clock * 3 + i));
      w.rotation.z = sign * (((i % 3) - 1) * 0.21 + 0.09 * controls.scratch);
    });
    head.rotation.z = Math.max(0,controls.pet)*.33 + controls.rub * (0.34 + 0.18 * Math.sin(clock * 5));
    head.rotation.y -=
      controls.rub * (0.44 + 0.13 * Math.cos(clock * 5)) * damp;
    neck.rotation.x += controls.rub * 0.12 * Math.sin(clock * 5);
    jaw.rotation.x -= controls.bite * 0.38 * damp;
    head.rotation.x -= controls.drink * (0.68 + 0.12 * washWave);
    jaw.rotation.x -= controls.drink * 0.36 * (1 + washWave) * damp;

    head.rotation.x -= controls.wash * (0.49 + 0.17 * washWave);
    head.rotation.y += controls.wash * 0.045 * damp;
    jaw.rotation.x -= controls.wash * 0.16 * (1 + washWave) * damp;
    ears[0].rotation.z += controls.wash * 0.28 * damp;
    if (controls.low) {
      neck.rotation.x = -0.67;
      head.rotation.x = 0.58;
      tail[0].rotation.x = 0.08;
    }
    if (controls.curl) {
      neck.rotation.x = -1.38 * controls.curl;
      tail[0].rotation.x = -2.1 * controls.curl;
    }
    head.rotation.x -= controls.catchPose * 0.34 + controls.tap * 0.13;
    head.rotation.x -= 0.23 * wipe + 0.55 * sleep + 0.075 * lap;
    jaw.rotation.x -= lap * 0.37 * damp;
    basePose.copy(root.quaternion);
    root.updateWorldMatrix(true, true);
    const moving =
      previousPosition.distanceToSquared(cat.position) > 1e-10 ||
      Math.abs(turnStep) > 1e-5;
    previousPosition.copy(cat.position);
    const sample = ground && clock >= probe;
    if (sample) probe = clock + 0.032;
    let bank = 0,
      frontY = 0,
      rearY = 0,
      nFront = 0,
      nRear = 0;
    legs.forEach((l, i) => {
      const { a, b, c, front, upper, lower, ankle, foot } = l;
      const cycle =
        (100 +
          phase / (2 * Math.PI) +
          (lab ? gait * offsets[i] : 0) +
          (i === 0 || i === 3 ? 0 : 0.5)) %
        1;
      const stance = lab
        ? 0.5 - 0.13 * gait + 0.08 * (controls.low ? 1 : 0)
        : 0.5;
      const swing =
        cycle > stance
          ? Math.sin(((cycle - stance) * Math.PI) / (1 - stance))
          : 0;
      const stride =
        move * (lab ? 0.12 + 0.022 * gait : speed > 3 ? 0.144 : 0.114);
      let z =
        (front ? -0.028 : 0.025) +
        stride *
          (cycle < stance
            ? (2 * cycle) / stance - 1
            : 1 - (2 * (cycle - stance)) / (1 - stance));
      let y = -root.position.y + 0.026 + swing * move * 0.092;
      if (l.blade)
        l.blade.rotation.x = controls.brace
          ? 0.38
          : grip
            ? 0.32 * Math.sin(phase * 2 - l.side * 1.57)
            : move * 0.31 * Math.sin(phase) * l.side;
      l.digits.rotation.x +=
        ((grip ||
        (front && (controls.brace || (paw > 0 && controls.side === l.side)))
          ? -0.64
          : swing * move * 0.28) -
          l.digits.rotation.x) *
        damp;
      const plant = !!controls.low || (lab && moving && speed < 3.2);
      if (!ground || !plant || speed < 0.04 || swing > 0 || controls.curl)
        l.planted = false;
      if (ground) {
        const parent = upper.parent!;
        point.copy(upper.position);
        point.z += z;
        parent.localToWorld(point);
        // Keep slow stance targets in world coordinates until lift or overreach.
        if (plant && speed > 0.04 && !swing && !controls.curl) {
          if (
            !l.planted ||
            point.distanceToSquared(l.anchor) >
              (lab && Math.abs(turnStep) > 0.025 ? 0.105 : 0.24) ** 2
          )
            l.anchor.copy(point);
          l.planted = true;
          point.copy(l.anchor);
        }
        const targetY =
          cat.position.y +
          0.026 +
          swing * move * (controls.low ? 0.046 : 0.092);
        if (sample) {
          point.y = cat.position.y + 0.39;
          let hit = world.castRay(
            new R.Ray(point, down),
            0.66,
            true,
            undefined,
            undefined,
            col,
          );
          if (lab && (!hit || hit.toi > 0.55)) {
            inward.copy(point).lerp(cat.position, 0.48);
            inward.y = point.y;
            const inside = world.castRay(
              new R.Ray(inward, down),
              0.56,
              true,
              undefined,
              undefined,
              col,
            );
            if (inside) {
              hit = inside;
              point.copy(inward);
              if (l.planted) l.anchor.copy(point);
            }
          }
          l.supported = !!hit && (!lab || hit.toi <= .55);
          l.floor = hit ? clamp(0.39 - hit.toi, -0.11, 0.16) : 0;
        }
        if (l.supported && (!swing || speed < 0.04)) {
          if (front) {
            frontY += l.floor;
            nFront++;
          } else {
            rearY += l.floor;
            nRear++;
          }
        }
        bank += l.side * l.floor;
        point.y = targetY + l.floor;
        parent.worldToLocal(point).sub(upper.position);
        y = point.y;
        z = point.z;
      } else if (grip) {
        const step = climb
          ? 0.093 * Math.sin(phase * 2 + i * Math.PI + (i > 1 ? Math.PI : 0))
          : 0;
        z = front ? -0.143 + step : 0.08 + step;
        y = front ? -0.245 : -0.345;
        if (lab) {
          y += step * (front ? 0.52 : -0.47);
          if (l.blade) l.blade.rotation.x += step * 1.3;
          if (controls.gripHandle !== null) {
            // Project the stance phase onto the contacted face, then solve in shoulder space.
            point.set(l.side * 0.115, front ? 0.55 - step : 0.15 - step, 0);
            cat.localToWorld(point);
            if(controls.fabric) point.y=clamp(point.y,sheet.top-sheet.height+.025,sheet.top-.035);
            const inward = new T.Vector3(0, 0, -1).applyQuaternion(
              cat.quaternion,
            );
            const hit = world.castRay(
              new R.Ray(point, inward),
              0.57,
              true,
              undefined,
              undefined,
              col,
            );
            if (hit?.collider.handle === controls.gripHandle) {
              point.addScaledVector(
                inward,
                Math.max(0, hit.toi - 0.028 - Math.max(0, step) * 0.62),
              );
              if (controls.fabric) {
                controls.fabric(point,inward,Math.min(1,dt*60)*clamp(.5-step*6,0,1));
                point.addScaledVector(inward,-Math.max(0,step)*.55);
              }
              upper.parent!.worldToLocal(point).sub(upper.position);
              y = point.y;
              z = point.z;
            }
          }
        }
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
      if (controls.low === 2 && speed < 0.04) z = front ? 0.065 : -0.055;
      if (front) {
        if (controls.catchPose) {
          z -= controls.catchPose * 0.205;
          y += controls.catchPose * 0.068;
        }
        if (l.side === controls.tapSide) {
          y += controls.tap * 0.13;
          z -= controls.tap * 0.19;
        }
        if (l.side > 0) {
          const scoop = controls.chase * Math.max(0, Math.sin(clock * 7 - 0.8));
          y += 0.14 * scoop;
          z += 0.19 * scoop;
        }
        z -= 0.2 * controls.stretch;
        if (controls.knead) {
          const lift = 0.5 + 0.5 * l.side * Math.sin(clock * 8);
          y += controls.knead * (0.04 + 0.095 * lift);
          z -= controls.knead * (0.05 + 0.04 * lift);
          l.digits.rotation.x -= controls.knead * 0.32 * lift * damp;
        }
        if (lab && controls.wash && l.side < 0) {
          point.set(-0.11, 0.49 + 0.15 * wipe, -0.36 + 0.085 * wipe);
          cat.localToWorld(point);
          upper.parent!.worldToLocal(point).sub(upper.position);
          y += (point.y - y) * controls.wash;
          z += (point.z - z) * controls.wash;
          l.digits.rotation.x -= wipe * 0.55 * damp;
        } else if (l.side < 0 && controls.wash) {
          y += (0.11 + 0.085 * washWave - y) * controls.wash;
          z += (-0.225 - z) * controls.wash;
        }
        if (controls.scratch) {
          point.set(
            l.side * 0.12,
            0.52 + l.side * 0.075 * Math.sin(clock * 12),
            -controls.reach,
          );
          cat.localToWorld(point);
          upper.parent!.worldToLocal(point).sub(upper.position);
          y += (point.y - y) * controls.scratch;
          z += (point.z - z) * controls.scratch;
          l.digits.rotation.x -= controls.scratch * 0.42 * damp;
        }
      }
      if (controls.curl) {
        y += (-0.14 - y) * controls.curl;
        z += ((front ? 0.1 : -0.1) - z) * controls.curl;
      }
      z +=
        (front ? 0.115 : -0.094) * (loaf + sleep) +
        (!front ? -0.093 : 0.01) * sit;
      y += 0.032 * loaf;
      if (controls.swim) {
        const stroke = clock * 8 + (front ? 0 : Math.PI) + (l.side > 0 ? Math.PI : 0);
        y += controls.swim * (-0.23 + 0.064*Math.cos(stroke) - y);
        z += controls.swim * (0.13*Math.sin(stroke) - z);
      }
      // Solve in the sagittal plane, keeping elbows caudal and knees cranial.
      const toe = (front ? 0.04 : 0.53) + controls.recoil * (front ? 0.22 : -0.18);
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
      foot.rotation.x =
        -toe -
        root.rotation.x -
        (front ? thorax.rotation.x : lumbar.rotation.x) -
        (l.blade?.rotation.x ?? 0);
    });
    grade +=
      ((nFront && nRear
        ? clamp(
            Math.atan2(frontY / nFront - rearY / nRear, 0.37) - pitch,
            -0.23,
            0.23,
          )
        : 0) -
        grade) *
      (1 - Math.exp(-10 * dt));
    // Counterbalance unsupported feet without changing steering or velocity.
    let missing=0;
    if(lab && ground && !grip) for(const leg of legs)
      if(!leg.supported) missing+=leg.side;
    balance += (missing*.085-balance)*(1-Math.exp(-dt*(missing?13:7)));
    roll = clamp(bank / .484 + balance, -.24, .24);
    if(lab && ground && !grip) {
      tail[0].rotation.y += balance*1.4*damp;
      root.position.x += (balance*.24-root.position.x)*damp;
    } else root.position.x *= 1-damp;
  }
  return Object.assign(controls, { pose, reset, legs, root, jaw });
}
