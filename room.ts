import type { progress } from "./progress";
import * as T from "three";
import R from "@dimforge/rapier3d-compat";
type Block = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: number,
) => R.Collider;
type Prop = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  m: number,
  color: number,
) => R.RigidBody;

export function furnish(scene: T.Scene, block: Block, prop: Prop, game: ReturnType<typeof progress>) {
  const walnut = 0x754337,
    oak = 0xd79059,
    cream = 0xffe4b2,
    teal = 0x307c79,
    red = 0xe83951;
  const box = new T.BoxGeometry(),
    ball = new T.SphereGeometry(0.5, 16, 10);
  function trim(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    g: T.BufferGeometry = box,
    parent: T.Object3D = scene,
  ) {
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ color: c }));
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    parent.add(m);
    return m;
  }
  scene.background = new T.Color(0xffe5c8);
  block(0, -0.16, 0, 14, 0.32, 16, 0xc88756);
  for (let i = -7; i < 8; i++) trim(0, 0.001, i, 14, 0.003, 0.014, 0x905939);
  for (const side of [-1, 1]) {
    block(side * 7, 2.6, 0, 0.18, 5.2, 16, 0xe7b98f);
    block(0, 2.6, side * 8, 14, 5.2, 0.18, 0xeac99c);
    trim(side * 6.88, 0.14, 0, 0.08, 0.28, 16, cream);
    trim(0, 0.14, side * 7.87, 13.8, 0.28, 0.09, cream);
  }
  // Window with a layered sunset and curtain panels.
  trim(-2, 2.84, -7.84, 5.5, 3.6, 0.13, walnut);
  trim(-2, 2.84, -7.75, 5.2, 3.35, 0.09, 0x78c8d8);
  trim(-3.1, 3.56, -7.67, 0.9, 0.9, 0.06, 0xffdc77, ball);
  for (let i = 0; i < 10; i++)
    trim(
      -4.3 + i * 0.51,
      1.58,
      -7.66,
      0.51,
      0.64 + 0.65 * Math.sin(i * 2) ** 2,
      0.08,
      0x48828c,
    );
  for (const x of [-4.6, -2, 0.6]) trim(x, 2.84, -7.56, 0.1, 3.45, 0.1, cream);
  trim(-2, 2.85, -7.56, 5.3, 0.1, 0.1, cream);
  block(-2, 1.08, -7.6, 5.9, 0.14, 0.59, oak);
  for (const x of [-5.1, 1.1])
    for (let i = 0; i < 3; i++)
      trim(x + i * 0.15, 2.77, -7.4, 0.24, 4.1, 0.19, i % 2 ? teal : 0x469890);
  // Reading nook, rug and bookcase.
  for (const [d, c] of [
    [5.8, teal],
    [5.51, cream],
    [5.34, 0x47948b],
  ])
    trim(0, 0.006 + (6 - d) * 0.01, 1.8, d, 0.01, d * 1.38, c);
  block(-5.59, 0.39, 0.35, 1.94, 0.78, 3.7, 0x93434a);
  block(-6.39, 1.12, 0.35, 0.4, 1.1, 3.8, 0xc25752);
  for (const z of [-1.38, 2.08])
    block(-5.57, 0.82, z, 1.96, 0.66, 0.33, 0xd25d52);
  for (const z of [-0.44, 1.09])
    trim(-5.88, 1.02, z, 0.61, 0.59, 1.1, 0xffbd62, ball);
  block(6.3, 1.47, -0.1, 1, 2.94, 4.25, walnut);
  for (let i = 0; i < 3; i++) {
    trim(5.75, 0.28 + i * 0.86, -0.1, 0.15, 0.09, 4.2, oak);
    for (let j = 0; j < 10; j++)
      trim(
        5.74,
        0.65 + i * 0.86,
        -1.91 + j * 0.4,
        0.19,
        0.52 + 0.14 * Math.cos(i + j),
        0.31,
        [teal, cream, red, oak][(i + j) % 4],
      );
  }
  // The three teal steps are spaced for consecutive assisted jumps.
  for (let i = 0; i < 3; i++) {
    const h = (i + 1) * 0.68,
      z = 3.5 - i * 1.5;
    block(0, h / 2, z, 1.78, h, 1.12, walnut);
    trim(0, h - 0.09, z, 1.81, 0.18, 1.15, 0x55cfc0);
    for (let j = 0; j <= i; j++)
      trim(
        (j - i / 2) * 0.23,
        h - 0.36,
        z + 0.575,
        0.12,
        0.12,
        0.04,
        cream,
        ball,
      );
  }
  const mouse = new T.Group();
  mouse.position.set(0, 2.25, 0.5);
  scene.add(mouse);
  trim(0, 0, 0, 0.51, 0.4, 0.61, 0xffbc21, ball, mouse);
  for (const s of [-1, 1]) {
    trim(0.19 * s, 0.15, 0.13, 0.23, 0.26, 0.13, 0xff9054, ball, mouse);
    trim(0.11 * s, 0.04, 0.26, 0.055, 0.065, 0.06, walnut, ball, mouse);
  }
  trim(0, -0.03, 0.3, 0.1, 0.08, 0.075, red, ball, mouse);
  const halo = new T.Mesh(
    new T.TorusGeometry(0.37, 0.021, 6, 32),
    new T.MeshBasicMaterial({ color: 0xffed79 }),
  );
  halo.rotation.x = Math.PI / 2;
  mouse.add(halo);
  const targets = new Map<number, R.RigidBody>();
  for (const [x, z, mass] of [
    [-3.4, 2.6, 0.23],
    [3.4, 2.6, 0.34],
    [0, -3.5, 0.45],
  ]) {
    block(x, 0.23, z, 1.68, 0.14, 0.68, oak);
    for (const s of [-1, 1])
      block(x + s * 0.63, 0.08, z, 0.18, 0.16, 0.56, walnut);
    const gift = prop(x, 0.495, z, 0.34, 0.37, 0.32, mass, red);
    targets.set(gift.handle, gift);
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 5; i++)
      prop(
        side * (4.5 + i * 0.41),
        0.18,
        5.6,
        0.29,
        0.33,
        0.29,
        0.2 + 0.12 * i,
        [teal, oak, cream][i % 3],
      );
  prop(-4.9, 0.99, -0.3, 0.29, 0.38, 0.29, 0.24, cream);
  const crate = prop(-3.8, 0.36, -4.5, 1.25, 0.7, 0.95, 4, 0xb67842);
  const post = block(2.35, 0.43, 3.85, 0.62, 0.86, 0.32, oak);
  for (let i = 0; i < 6; i++)
    trim(2.35, 0.17 + i * 0.11, 4.014, 0.62, 0.028, 0.01, cream);
  const door = block(4.4, 1.55, -7.57, 2.12, 3.1, 0.24, teal);
  for (const x of [3.25, 5.55]) trim(x, 1.59, -7.55, 0.17, 3.26, 0.35, walnut);
  trim(4.4, 3.21, -7.55, 2.5, 0.18, 0.35, walnut);
  trim(5.06, 1.32, -7.38, 0.17, 0.17, 0.15, cream, ball);
  const lamp = trim(4.4, 2.24, -7.42, 0.62, 0.62, 0.07, red, ball);
  const hud = document.getElementById("tasks")!,
    end = document.getElementById("ending")!;
  const touched = new Set<number>(),
    fallen = new Set<number>();
  let found = false,
    won = false;
  const unlocked = () => found && fallen.size === 3;
  const ids = [...targets.keys()];
  function status() {
    game.objectives(ids.reduce((mask,id,i) => fallen.has(id) ? mask | (1 << i) : mask, 0), found);
    const score = fallen.size * 10 + (found ? 20 : 0);
    lamp.material.color.setHex(unlocked() ? 0x84ff98 : red);
    hud.textContent = unlocked()
      ? "50 очков · К зелёной двери справа от окна"
      : score +
        " очков · Сбрось красные кубики " +
        fallen.size +
        "/3 · " +
        (found ? "Мышка найдена" : "Найди мышку наверху");
  }
  function reset() {
    touched.clear();
    fallen.clear();
    found = won = false;
    end.hidden = true;
    mouse.visible = true;
    status();
  }
  function atDoor(p: R.Vector) {
    return (
      Math.abs(p.x - door.translation().x) < 1.08 && p.z < -6.33 && p.y < 0.85
    );
  }
  function exit(p: R.Vector) {
    if (!atDoor(p)) return false;
    if (unlocked()) {
      won = true;
      game.finish();
      end.hidden = false;
      document.exitPointerLock?.();
    }
    return true;
  }
  function tick(p: R.Vector, ground: boolean) {
    if (won) return;
    for (const id of touched)
      if (!fallen.has(id) && targets.get(id)!.translation().y < 0.25) {
        fallen.add(id);
        status();
      }
    if (!found && ground && p.y > 2.2 && Math.hypot(p.x, p.z - 0.5) < 0.62) {
      found = true;
      mouse.visible = false;
      status();
    }
  }
  function hint(p: R.Vector) {
    if (p.y > 3.18 && p.x > 5.7) return "Высоко · спускайся без заряженного прыжка";
    if (atDoor(p))
      return unlocked()
        ? "E — выйти"
        : "Дверь закрыта · нужны три кубика и мышка";
    if (!found && Math.abs(p.x) < 1.2 && p.z > 0 && p.z < 5.6)
      return "E — на бирюзовую ступень · ещё раз на следующую";
    for (const [id, t] of targets)
      if (
        !fallen.has(id) &&
        Math.hypot(p.x - t.translation().x, p.z - t.translation().z) < 1.55
      )
        return "Посмотри на кубик · F / G — удар лапой";
    return "";
  }
  found = game.run.toy;
  mouse.visible = !found;
  ids.forEach((id,i) => {
    if (!(game.run.cubes & (1 << i))) return;
    fallen.add(id);
    const cube = targets.get(id)!;
    const {x,z} = cube.translation();
    cube.setTranslation({x,y:.19,z:z+.65},true);
  });
  status();
  return {
    crate,
    post,
    reset,
    exit,
    tick,
    hint,
    done: () => won,
    touch: (id: number) => {
      if (targets.has(id)) touched.add(id);
    },
  };
}
