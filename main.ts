import { landingPlanner } from "./landing";
import * as T from "three";
import R from "@dimforge/rapier3d-compat";
const ui = (id: string) => document.getElementById(id) as HTMLInputElement;
async function boot() {
  await R.init();
  const world = new R.World({ x: 0, y: -14, z: 0 }),
    dt = 1 / 60;
  world.timestep = dt;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(56, 1, 0.04, 80),
    renderer = new T.WebGLRenderer();
  document.body.append(renderer.domElement);
  scene.background = new T.Color(0xc8e1eb);
  const sun = new T.DirectionalLight(0xfff4dc, 2);
  sun.position.set(5, 9, 4);
  scene.add(sun, new T.HemisphereLight(0xffffff, 0x829bad, 1.8));
  const custom = () => !!document.querySelector("select")!.selectedIndex;
  function resize() {
    const k = Math.min(
      custom() ? 1.5 : 1,
      devicePixelRatio,
      (custom() ? 1920 : 1280) / innerWidth,
      (custom() ? 1080 : 720) / innerHeight,
    );
    renderer.setSize(innerWidth * k, innerHeight * k, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    ui("custom").hidden = !custom();
  }
  onresize = resize;
  ui("mode").onchange = resize;
  resize();
  const V = T.Vector3,
    box = new T.BoxGeometry(),
    ball = new T.SphereGeometry(0.5, 16, 10);
  function shape(
    parent: T.Object3D,
    color: number,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    g: T.BufferGeometry = box,
  ) {
    const m = new T.Mesh(g, new T.MeshStandardMaterial({ color }));
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    parent.add(m);
    return m;
  }
  const slate = 0x61798b,
    mint = 0x45c8ae;
  function block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color = slate,
    a = 0,
  ) {
    const m = shape(scene, color, x, y, z, w, h, d);
    m.rotation.x = a;
    world.createCollider(
      R.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
        .setTranslation(x, y, z)
        .setRotation(m.quaternion),
      world.createRigidBody(R.RigidBodyDesc.fixed()),
    );
  }
  block(0, -0.2, 0, 20, 0.4, 20, 0xaabdc6);
  const grid = new T.GridHelper(20, 40, slate, 0x92a8b5);
  grid.position.y = 0.003;
  scene.add(grid);
  for (const s of [-1, 1]) {
    block(10 * s, 0.75, 0, 0.2, 1.5, 20);
    block(0, 0.75, 10 * s, 20, 1.5, 0.2);
  }
  for (let i = 1; i <= 6; i++)
    block(
      0,
      0.08 * i,
      1.3 - 0.6 * i,
      2,
      0.16 * i,
      0.6,
      i % 2 ? mint : 0x70ddcc,
    );
  block(0, 0.48, -3.5, 2, 0.96, 1.8);
  block(3, 0.4, -1, 2, 0.16, 4, mint, 0.25);
  block(3, 0.486, -4, 2, 0.972, 2.2);
  block(1.5, 0.88, -3.6, 1, 0.16, 0.48, 0xffba56);
  block(-3, 1, -2, 2, 2, 0.4);
  block(-5, 0.3, -4, 1, 0.6, 1);
  block(-5, 0.6, -6, 1, 1.2, 1);
  const cat = new T.Group();
  scene.add(cat);
  const fur = 0xe87930,
    ink = 0x342a30;
  shape(cat, fur, 0, 0.34, 0, 0.39, 0.32, 0.68, ball);
  shape(cat, fur, 0, 0.51, -0.29, 0.39, 0.33, 0.32);
  const legs: T.Mesh[] = [];
  for (const x of [-0.115, 0.115]) {
    shape(
      cat,
      fur,
      x,
      0.72,
      -0.29,
      0.145,
      0.19,
      0.135,
      new T.ConeGeometry(0.5, 1, 4),
    );
    shape(cat, ink, x, 0.54, -0.455, 0.04, 0.075, 0.02);
    for (const z of [-0.2, 0.2])
      legs.push(shape(cat, 0xffedcc, x, 0.135, z, 0.105, 0.26, 0.12));
  }
  const tail = shape(cat, fur, 0, 0.49, 0.43, 0.07, 0.5, 0.08);
  tail.rotation.x = 0.65;
  const body = world.createRigidBody(
    R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0.36, 5),
  );
  const col = world.createCollider(R.ColliderDesc.capsule(0.04, 0.3), body);
  const ctrl = world.createCharacterController(0.012);
  ctrl.enableAutostep(0.21, 0.14, false);
  ctrl.enableSnapToGround(0.19);
  ctrl.setApplyImpulsesToDynamicBodies(false);
  const props = [
    [-1, 4, 0.5],
    [1, 4, 3],
    [-3, 3, 0.4],
    [3, 3, 2],
  ]
    .slice(0, 40)
    .map(([x, z, m], i) => {
      const sphere = i > 1,
        start = new V(x, 1, z);
      const b = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(x, 1, z)
          .setCanSleep(true)
          .setCcdEnabled(m < 1),
      );
      world.createCollider(
        (sphere
          ? R.ColliderDesc.ball(0.2)
          : R.ColliderDesc.cuboid(0.2, 0.2, 0.2)
        )
          .setMass(m)
          .setRestitution(sphere ? 0.72 : 0.1)
          .setFriction(0.55),
        b,
      );
      return {
        b,
        start,
        prev: start.clone(),
        q: new T.Quaternion(),
        mesh: shape(
          scene,
          m < 1 ? 0xffbc43 : 0x4956ac,
          x,
          1,
          z,
          0.4,
          0.4,
          0.4,
          sphere ? ball : box,
        ),
      };
    });
  world.step();
  const keys = new Set<string>(),
    prev = new V(0, 0.36, 5),
    dir = new V(),
    forward = new V(0, 0, -1);
  let yaw = 0,
    vy = 0,
    ground = false,
    jump = false,
    hit = false,
    paw = 0,
    time = 0,
    acc = 0;

  block(-2, 0.42, 1.8, 1.5, 0.84, 1.5, mint);
  const planner = landingPlanner(world, col);
  const ring = new T.Mesh(
    new T.RingGeometry(0.225, 0.29, 32),
    new T.MeshBasicMaterial({ color: 0xffff66, side: T.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;
  scene.add(ring);
  let route: T.Vector3[] = [],
    requested = false,
    scan = 0;
  function reset() {
    followY = 0;
    route = [];
    requested = ring.visible = false;
    scan = 0;

    keys.clear();
    ground = jump = hit = false;
    vy = yaw = paw = time = acc = 0;
    forward.set(0, 0, -1);
    body.setTranslation(prev.set(0, 0.36, 5), true);
    body.setNextKinematicTranslation(prev);
    for (const { b, start, prev, q } of props) {
      b.setTranslation(prev.copy(start), true);
      b.setRotation(q.identity(), true);
      b.setLinvel(new V(), true);
      b.setAngvel(new V(), true);
    }
    world.step();
  }
  ui("reset").onclick = reset;
  onkeydown = (e) => {
    if (e.code === "Space") e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === "KeyR") reset();
    if (e.code === "Space") jump = true;
    if (e.code === "KeyE") requested = true;
    if (e.code === "KeyF") hit = true;
  };
  onkeyup = (e) => keys.delete(e.code);
  onblur = () => {
    keys.clear();
    jump = hit = false;
  };
  renderer.domElement.onpointermove = (e) => {
    if (e.buttons) yaw -= e.movementX * 0.006;
  };
  const key = (k: string) => Number(keys.has(k));
  function step() {
    prev.copy(body.translation());
    for (const p of props) {
      p.prev.copy(p.b.translation());
      p.q.copy(p.b.rotation());
    }

    if (!route.length && ground && !jump && (requested || scan-- <= 0)) {
      const path = planner.plan(prev, forward);
      scan = 4;
      ring.visible = !!path.length;
      if (path.length) ring.position.copy(path[path.length - 1]).y -= 0.336;
      if (requested) route = path;
    }
    requested = false;
    if (!ground || route.length || jump) ring.visible = false;
    const next = route.shift();
    if (next) {
      jump = hit = ground = false;
      vy = 0;
      // A moving prop can enter an already validated arc.
      if (planner.clear(prev, next)) {
        body.setNextKinematicTranslation(next);
        world.step();
        return;
      }
      route = [];
    }
    dir
      .set(key("KeyD") - key("KeyA"), 0, key("KeyS") - key("KeyW"))
      .normalize()
      .applyAxisAngle(new V(0, 1, 0), yaw);
    if (dir.lengthSq()) forward.copy(dir);
    dir.multiplyScalar(
      keys.has("ShiftLeft") || keys.has("ShiftRight") ? 5 : 2.5,
    );
    if (jump && ground) vy = custom() ? +ui("jump").value : 5;
    vy -= 14 * dt;
    paw = Math.max(0, paw - dt);
    if (hit && !paw) {
      paw = 0.22;
      for (const p of props) {
        const delta = p.prev.clone().sub(prev);
        if (delta.length() < 1.12 && delta.normalize().dot(forward) > 0.55) {
          p.b.applyImpulse(
            forward
              .clone()
              .setY(0.22)
              .multiplyScalar(custom() ? +ui("hit").value : 3),
            true,
          );
          break;
        }
      }
    }
    jump = hit = false;
    ctrl.computeColliderMovement(col, {
      x: dir.x * dt,
      y: vy * dt,
      z: dir.z * dt,
    });
    const move = ctrl.computedMovement();
    ground = ctrl.computedGrounded();
    if ((ground && vy < 0) || (vy > 0 && move.y < vy * dt - 0.001)) vy = 0;
    body.setNextKinematicTranslation(prev.clone().add(move));
    world.step();
    time += dt * dir.length() * 5;
  }
  const lines = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ color: 0xff2266, depthTest: false }),
  );
  lines.frustumCulled = false;
  lines.renderOrder = 10;
  scene.add(lines);
  function advance(seconds: number) {
    acc = Math.min(acc + seconds, 4 * dt);
    while (acc >= dt) {
      step();
      acc -= dt;
    }
  }
  let last = performance.now(),
    elapsed = 0,
    frames = 0,
    cost = 0,
    steps = 0;
  let followY = 0;
  function frame(now: number) {
    const seconds = (now - last) / 1000;
    last = now;
    const t = performance.now();
    steps += Math.min(4, Math.floor((acc + seconds) / dt));
    advance(seconds);
    cost += performance.now() - t;
    const f = acc / dt;
    cat.position.copy(prev).lerp(body.translation(), f);
    cat.position.y -= 0.34;
    cat.rotation.y = Math.atan2(-forward.x, -forward.z);
    legs.forEach(
      (l, i) =>
        (l.rotation.x =
          i === 2 && paw
            ? 1.4
            : ground
              ? Math.sin(time) * (i % 3 ? 1 : -1) * 0.48
              : 0),
    );
    tail.rotation.z = 0.24 * Math.sin(now * 0.004);
    for (const p of props) {
      p.mesh.position.copy(p.prev).lerp(p.b.translation(), f);
      p.mesh.quaternion
        .copy(p.q)
        .slerp(new T.Quaternion().copy(p.b.rotation()), f);
    }
    const target = cat.position.clone();
    followY += (target.y - followY) * (1 - Math.exp(-12 * seconds));
    target.y = followY + 0.48;
    ui("hint").hidden = !ring.visible;
    const back = new V(Math.sin(yaw), 0.57, Math.cos(yaw)).normalize();
    const wall = world.castRay(
      new R.Ray(target, back),
      4.4,
      true,
      R.QueryFilterFlags.ONLY_FIXED,
    );
    camera.position
      .copy(target)
      .addScaledVector(back, wall ? Math.max(0.1, wall.toi - 0.1) : 4.4);
    camera.lookAt(target);
    lines.visible = ui("debug").checked;
    if (lines.visible) {
      lines.geometry.dispose();
      lines.geometry = new T.BufferGeometry().setAttribute(
        "position",
        new T.BufferAttribute(world.debugRender().vertices, 3),
      );
    }
    renderer.render(scene, camera);
    elapsed += seconds;
    frames++;
    if (elapsed > 0.5) {
      ui("stats").textContent =
        Math.round(frames / elapsed) +
        " FPS   " +
        ((elapsed * 1000) / frames).toFixed(1) +
        " ms/frame\n" +
        (cost / Math.max(steps, 1)).toFixed(2) +
        " ms/step   " +
        renderer.info.render.calls +
        " calls\nТела " +
        props.filter((p) => !p.b.isSleeping()).length +
        "/4   " +
        (ground
          ? dir.length()
            ? "ход"
            : "опора"
          : vy > 0
            ? "взлёт"
            : "падение") +
        "\nXYZ " +
        cat.position
          .toArray()
          .map((n) => n.toFixed(1))
          .join(" ");
      frames = elapsed = cost = steps = 0;
    }
    requestAnimationFrame(frame);
  }
  if (location.search === "?test")
    Object.assign(window, {
      lab: {
        available: () => ring.visible,
        flying: () => !!route.length,
        advance,
        reset,
        body,
        props,
        state: () => ground,
      },
    });
  requestAnimationFrame(frame);
}
boot().catch((e) => (ui("stats").textContent = String(e)));
