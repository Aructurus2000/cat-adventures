import { cleaner } from "./cleaner";
import { feed, supplies, levels, nutrition, sprint } from "./supplies";
import { updateCondition, describe } from "./condition";
import { progress } from "./progress";
import { sheet, windLab } from "./wind";
import { pool } from "./pool";
import { instincts } from "./instincts";
import { playground } from "./playground";
import { furnish } from "./room";
import { Motor, traverse, clamp } from "./movement";
import { createRig } from "./rig";
import {
  contact,
  type Grip,
  type ClimbableSurface,
  DynamicSupport,
  ledge,
  tuning,
} from "./traversal";
import { landingPlanner } from "./landing";
import * as T from "three";
import R from "@dimforge/rapier3d-compat";
const ui = (id: string) => document.getElementById(id) as HTMLInputElement;
async function boot() {
  await R.init();
  const params = new URLSearchParams(location.search);
  const roomMode =
    !params.has("lab") && (!params.has("test") || params.has("room"));
  const guided = !roomMode && params.has("lab") && !params.has("free");
  if (!roomMode) {
    const link = document.createElement("a");
    link.href = guided ? "?lab&free" : "?lab";
    link.textContent = guided ? "Свободные прыжки" : "Прыжки по метке";
    ui("place").after(" · ", link);
    if (guided) {
      ui("keysHelp").textContent =
        "Space прыжок · удержать для заряда · Shift бег · E предметы · S+E спуск с ветки, забора и сетки";
      ui("jumpHelp").textContent =
        "Space — на метку или обычный прыжок · удержать и отпустить — свободный с зарядом · E — предметы";
    }
  }
  let tap = false;
  const tapLimit = 0.2 / 0.78;
  ui("tasks").hidden = !roomMode;
  ui("place").textContent = roomMode ? "Комната" : "Полигон";
  const world = new R.World({ x: 0, y: -14, z: 0 }),
    dt = 1 / 60;
  world.timestep = dt;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(roomMode ? 65 : 56, 1, 0.04, 80),
    renderer = new T.WebGLRenderer();
  document.body.append(renderer.domElement);
  scene.background = new T.Color(0xc8e1eb);
  const sun = new T.DirectionalLight(0xfff4dc, 2);
  sun.position.set(5, 9, 4);
  const skyLight=new T.HemisphereLight(0xffffff, 0x829bad, 1.8);
  scene.add(sun,skyLight);
  const daySky=new T.Color(0xc8e1eb),nightSky=new T.Color(0x32446a);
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
    return world.createCollider(
      R.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
        .setTranslation(x, y, z)
        .setRotation(m.quaternion),
      world.createRigidBody(R.RigidBodyDesc.fixed()),
    );
  }
  const pond = roomMode ? null : pool(scene);
  let diving=false, breath=7;
  let swimming = false, wading = false;
  let wind: ReturnType<typeof windLab> | undefined;
  let bin: R.RigidBody | undefined, board: R.RigidBody | undefined, spring: R.Collider | undefined;
  let pad: T.Mesh | undefined, compression = 0, bounce = 0;
  let wall: R.Collider,
    shelf: R.Collider,
    trunk: R.Collider,
    post: R.Collider,
    crate: R.RigidBody;
  if (!roomMode) {
    block(0, -0.2, 0, 20, 0.4, 20, 0xaabdc6);
    const grid = new T.GridHelper(20, 40, slate, 0x92a8b5);
    grid.position.y = 0.003;
    scene.add(grid);
    for (const s of [-1, 1]) {
      block(10 * s, 0.75, 0, 0.2, 1.5, 20);
      block(6.5*s, 0.75, 10, 7, 1.5, 0.2);
      block(3.1*s, 0, 13, 0.2, 3, 6, slate);
    }
    block(0, 0.75, -10, 20, 1.5, 0.2);
    block(0, 0, 16, 6, 3, 0.2);
    block(0, -1.3, 14.5, 6, 0.2, 3, 0x52869a);
    const slopeAngle = Math.atan(0.4);
    block(0, -0.6 - 0.1*Math.cos(slopeAngle), 11.5 - 0.1*Math.sin(slopeAngle),
      6, 0.2, Math.hypot(3,1.2), 0xe2c694, slopeAngle);
    for (const s of [-1,1]) {
      block(2.8*s, 0.012, 9.6, 0.24, 0.024, 0.7, mint);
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
    wall = block(-3, 1, -2, 2, 2, 0.4, 0xc76b59);
    block(-5, 0.3, -4, 1, 0.6, 1);
    block(-5, 0.6, -6, 1, 1.2, 1);
    // East practice lane: hurdle, roll-out, low bench.
    block(8.75, 0.16, 2, 2, 0.32, 0.38, 0xffba56);
    block(8.75, 0.61, -4.5, 2.4, 0.12, 1.2, mint);
    for (const x of [7.7, 9.8]) block(x, 0.275, -4.5, 0.16, 0.55, 1.2);
    block(-8, 1.1, -5, 0.48, 0.2, 4, mint);
    block(-8, 0.55, -2.5, 1.2, 1.1, 1);
    post = block(1.4, 0.43, 6.5, 0.62, 0.86, 0.32, 0xb57946);
    for (let i = 0; i < 6; i++)
      shape(scene, 0xf7cf89, 1.4, 0.17 + i * 0.11, 6.664, 0.62, 0.028, 0.009);
  }
  const cat = new T.Group();
  scene.add(cat);
  const body = world.createRigidBody(
    R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 0.36, 5),
  );
  const col = world.createCollider(R.ColliderDesc.capsule(0.04, 0.3), body);
  const rig = createRig(cat, world, col);
  rig.lab = !roomMode;
  let air = 0,
    animationCost = 0,
    speed = 0;
  const ctrl = world.createCharacterController(0.012);
  ctrl.enableAutostep(0.21, 0.14, false);
  ctrl.enableSnapToGround(0.19);
  ctrl.setApplyImpulsesToDynamicBodies(false);
  if (!roomMode) block(5, 0.15, 5, 2, 0.3, 0.65, 0x83674d);
  const props = [
    [-1, 4, 0.5],
    [1, 4, 3],
    [-3, 3, 0.4],
    [3, 3, 2],
    [5, 5, 0.35, 0.51],
    [4.4, 5, 0.45, 0.51],
    [5.6, 5, 0.55, 0.51],
    [7, 3, 0.8, 0.21],
    [7, 3, 0.6, 0.62],
    [7, 3, 0.4, 1.03],
    [7.6, 3, 4, 0.21],
    [6.3, 3, 0.5, 0.21],
    [6.8, 5, 0.32, 0.22],
  ]
    .slice(0, roomMode ? 0 : 40)
    .map(([x, z, m, y = 1], i) => {
      const sphere = i === 2 || i === 3 || i === 12,
        start = new V(x, y, z);
      const b = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(x, y, z)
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
          .setFriction(sphere ? 0.32 : 0.52),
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
          y,
          z,
          0.4,
          0.4,
          0.4,
          sphere ? ball : box,
        ),
      };
    });

  if (!roomMode) {
    // A rigid pendulum with a single ball joint and a visual stem.
    const rest = new V(2.4, 0.44, 5.6);
    const pin = world.createRigidBody(
      R.RigidBodyDesc.fixed().setTranslation(2.4, 1.64, 5.6),
    );
    const toy = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(rest.x, rest.y, rest.z)
        .setAngularDamping(0.6)
        .setLinearDamping(0.65)
        .setCcdEnabled(true),
    );
    world.createCollider(
      R.ColliderDesc.ball(0.15).setMass(0.28).setRestitution(0.42),
      toy,
    );
    world.createImpulseJoint(
      R.JointData.spherical(new V(), new V(0, 1.2, 0)),
      pin,
      toy,
      true,
    );
    const bob = shape(
      scene,
      0xee4168,
      rest.x,
      rest.y,
      rest.z,
      0.3,
      0.3,
      0.3,
      ball,
    );
    wind = windLab(scene, toy);
    block(3.24, 0.85, 5.6, 0.09, 1.7, 0.09);
    block(2.8, 1.7, 5.6, 0.97, 0.08, 0.09);
    props.push({
      b: toy,
      start: rest,
      prev: rest.clone(),
      q: new T.Quaternion(),
      mesh: bob,
    });
  }
  function prop(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    m: number,
    color: number,
  ) {
    const start = new V(x, y, z);
    const b = world.createRigidBody(
      R.RigidBodyDesc.dynamic().setTranslation(x, y, z).setLinearDamping(0.65),
    );
    world.createCollider(
      R.ColliderDesc.cuboid(w / 2, h / 2, d / 2)
        .setMass(m)
        .setFriction(0.4),
      b,
    );
    props.push({
      b,
      start,
      prev: start.clone(),
      q: new T.Quaternion(),
      mesh: shape(scene, color, x, y, z, w, h, d),
    });
    return b;
  }
  let lab: ReturnType<typeof playground> | undefined;
  const vacuum=roomMode?null:cleaner(scene,world,col);
  const game = progress(!roomMode, params.has("test"));
  block(-2.55,.08,4.9,.56,.16,.36,0x663821);
  const finds = supplies(scene,cat,game,roomMode);
  function nearbyFind() {
    if (!ground || low || rolling || climbing || route.length || lab?.handlingPrey || lab?.station.busy) return -1;
    return finds.target(prev,point=>{
      const ray=point.clone().sub(prev);
      ray.y+=.08;
      return !world.castRay(new R.Ray(prev,ray),1,true,undefined,undefined,col);
    });
  }
  const room = roomMode ? furnish(scene, block, prop, game) : null;
  if (room) {
    crate = room.crate;
    post = room.post;
  } else {
    crate = prop(-2.5, 0.34, 6.4, 1.35, 0.66, 0.8, 5, 0xb97a51);
    prop(4.1, 0.38, 5.2, 0.13, 0.14, 0.13, 0.09, 0xeb4776);
    block(-7.5, 0.007, 4, 2, 0.014, 9, 0x8edaf5).setFriction(0.08);
    prop(-1.2, 0.16, 9.47, 0.56, 0.3, 0.4, 0.63, 0xc88746).collider(0).setFriction(0.7);
    prop(1.2, 0.16, 9.47, 0.3, 0.3, 0.3, 1.05, 0x586677);
    block(-8,0.76,9.32,1.5,1.52,0.42);
    block(sheet.x,sheet.top+sheet.rail/2,sheet.z,sheet.width+.4,sheet.rail,.14);
    for (const sign of [-1,1])
      block(sheet.x+sign*(sheet.width/2+.16),sheet.top/2,sheet.z,.07,sheet.top,.07);
    prop(-8,0.13,8.55,0.22,0.22,0.22,0.135,0xffd248);
    spring = block(-3,0.09,8.86,1.8,0.18,1.52,slate);
    spring.setRestitution(0.72);
    spring.setRestitutionCombineRule(R.CoefficientCombineRule.Max);
    pad = shape(scene,0xd9639b,-3,0.184,8.86,1.8,0.06,1.52);
    board = prop(5.6,0.14,9.15,1.44,0.28,0.86,1.5,0x39b9ac);
    board.lockRotations(true,true);
    board.setEnabledTranslations(true,true,false,true);
    board.setLinearDamping(0.46);
    board.collider(0).setFriction(0.025);
    board.collider(0).setFrictionCombineRule(R.CoefficientCombineRule.Min);
    const deck = props.at(-1)!.mesh;
    for (const x of [-0.33,0.33]) for (const z of [-0.5,0.5])
      shape(deck,slate,x,-0.19,z,0.13,0.62,0.13,ball);
    lab = playground(scene, world, col, block, prop, props);
    // One sliding crate with an open top. Child meshes inherit the floor scale.
    bin=prop(2.82,.055,7.87,1.8,.1,1.6,1.15,0x508486);
    bin.lockRotations(true,true);
    bin.collider(0).setFriction(.18);
    const floor=props.at(-1)!.mesh;
    for(const sign of [-1,1]){
      for(const [x,z,w,d] of [[.86*sign,0,.08,1.6],[0,.76*sign,1.64,.08]]){
        world.createCollider(R.ColliderDesc.cuboid(w/2,.21,d/2)
          .setTranslation(x,.26,z).setMass(.13).setFriction(.42),bin);
        shape(floor,0x68b6ad,x/1.8,2.6,z/1.6,w/1.8,4.2,d/1.6);
      }
    }
    const pivot = world.createRigidBody(
      R.RigidBodyDesc.fixed().setTranslation(6.5, 0.54, 0),
    );
    const startDoor = new V(7.25, 0.54, 0);
    const door = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(7.25, 0.54, 0)
        .setAngularDamping(2),
    );
    world.createCollider(
      R.ColliderDesc.cuboid(0.75, 0.49, 0.05).setMass(1.3),
      door,
    );
    const hinge = world.createImpulseJoint(
      R.JointData.revolute(new V(), new V(-0.75, 0, 0), new V(0, 1, 0)),
      pivot,
      door,
      true,
    ) as R.RevoluteImpulseJoint;
    hinge.setLimits(-1.45, 1.45);
    shape(scene, slate, 6.46, 0.6, 0, 0.09, 1.2, 0.12);
    props.push({
      b: door,
      start: startDoor,
      prev: startDoor.clone(),
      q: new T.Quaternion(),
      mesh: shape(scene, mint, 7.25, 0.54, 0, 1.5, 0.98, 0.1),
    });
  }
  let approach = 0,
    releaseLock = false,
    slope = 0;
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

  let fence: R.Collider,
    platform: DynamicSupport | undefined,
    grip: Grip | undefined;
  const surfaces = new Map<number, ClimbableSurface>();
  function register(surface: ClimbableSurface) {
    surfaces.set(surface.collider.handle, surface);
  }
  const frontFace = new V(0, 0, 1);
  let descending: Grip | undefined, wetTime = 0;
  let rain = false, recoil = 0, recoilSpeed = 0;
  let drops: T.Points | undefined;
  if (!roomMode) {
    const toggle = document.createElement("button");
    toggle.textContent = "Сухо";
    toggle.title = "Переключить дождь";
    ui("show").after(toggle);
    const positions = new Float32Array(720 * 3);
    for (let i = 0; i < positions.length; i++)
      positions[i] = i % 3 === 1 ? Math.random() * 8 : Math.random() * 20 - 10;
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.BufferAttribute(positions, 3));
    const shower = new T.Points(geometry, new T.PointsMaterial({
      size: 0.036, color: 0xaaddff, transparent: true, opacity: 0.76, depthWrite: false,
    }));
    shower.visible = false;
    scene.add(shower);
    drops = shower;
    toggle.onclick = () => {
      rain = !rain;
      shower.visible = rain;
      toggle.textContent = rain ? "Дождь" : "Сухо";
      toggle.blur();
    };
  }
  const drape = wind && world.createCollider(
    R.ColliderDesc.cuboid(sheet.width/2,sheet.height/2,.012)
      .setTranslation(sheet.x,sheet.top-sheet.height/2,sheet.z),
    world.createRigidBody(R.RigidBodyDesc.fixed())
  );
  if (drape) register({collider:drape,label:"Штора",mode:"climb",sideways:true});
  const onRail = (p:T.Vector3) => drape && Math.abs(p.x-sheet.x)<sheet.width/2 &&
    Math.abs(p.z-sheet.z)<.2 && Math.abs(p.y-sheet.top-sheet.rail-.35)<.06;
  let gripLabel = "", fabricGrace = 0;

  const cadence = (v: number) =>
    roomMode ? (v > 3 ? 10 : 13) : 13 - 3 * T.MathUtils.smoothstep(v, 2.3, 4.8);
  if (!roomMode) {
    fence = block(-7, 0.76, -8, 3, 1.52, 1, 0x946546);
    for (let i = -4; i <= 4; i++)
      shape(
        scene,
        i % 2 ? 0xb47e52 : 0xc99460,
        -7 + i * 0.33,
        0.74,
        -7.49,
        0.288,
        1.48,
        0.04,
      );
    shape(scene, mint, -7, 1.32, -7.46, 3, 0.08, 0.05);
    block(-7.96, 0.72, 1.18, 1.28, 1.44, 1.45, 0xab7146);
    block(-2, 0.42, 1.8, 1.5, 0.84, 1.5, mint);

    shelf = block(5, 0.825, 1, 2.2, 1.65, 1.6, 0x5489b4);
    shape(scene, 0xffd45b, 5, 1.61, 1.808, 2.2, 0.08, 0.018);
    trunk = world.createCollider(
      R.ColliderDesc.cylinder(1.25, 0.4).setTranslation(-5, 1.25, 2),
      world.createRigidBody(R.RigidBodyDesc.fixed()),
    );
    shape(
      scene,
      0x995738,
      -5,
      1.25,
      2,
      1,
      1,
      1,
      new T.CylinderGeometry(0.4, 0.4, 2.5, 16),
    );
    shape(
      scene,
      mint,
      -5,
      1,
      2,
      1,
      1,
      1,
      new T.CylinderGeometry(0.41, 0.41, 0.14, 16),
    );
    register({
      collider: block(-5, 2.38, 0.7, 1.4, 0.24, 2, 0x966040),
      label: "Ветка",
      mode: "lip",
    });
    register({ collider: shelf, label: "Полка", mode: "lip" });
    register({
      collider: fence,
      label: "Забор",
      mode: "climb",
      normal: frontFace,
      sideways: true,
    });
    const net = block(7, 1, -3.55, 0.98, 2, 2.4, 0x365464);
    register({
      collider: net,
      label: "Сетка",
      mode: "climb",
      normal: new V(-1, 0, 0),
      sideways: true,
    });
    for (let i = -4; i <= 4; i++) {
      shape(scene, mint, 6.5, 1, -3.55 + i * 0.26, 0.025, 2, 0.026);
      shape(scene, mint, 6.5, 1 + i * 0.22, -3.55, 0.025, 0.026, 2.4);
    }
    const deck = shape(scene, 0xfbb750, 5.8, 0.5, -7, 2, 0.2, 1.8);
    const carrier = world.createRigidBody(
      R.RigidBodyDesc.kinematicPositionBased().setTranslation(5.8, 0.5, -7),
    );
    world.createCollider(R.ColliderDesc.cuboid(1, 0.1, 0.9), carrier);
    platform = new DynamicSupport(carrier, deck.position, deck.quaternion);
    // Fork around the walkable centreline and join the canopy at its underside.
    const crown=shape(scene, 0x428275, -5, 4.9, -0.7, 1.9, 1.3, 1.5, ball);
    for (const sign of [-1,1]){
      const base=new V(-5+sign*.61,2.42,.52);
      const fork=new V(-5+sign*1.04,3.58,-.26);
      const tip=crown.position.clone().add(new V(sign*.48,-.32,0));
      for(const [a,b] of [[base,fork],[fork,tip]]){
        const mid=a.clone().lerp(b,.5);
        const limb=shape(scene,0x966040,mid.x,mid.y,mid.z,1,1,1,
          new T.CylinderGeometry(.085,.125,a.distanceTo(b)+.08,8));
        limb.quaternion.setFromUnitVectors(new V(0,1,0),b.clone().sub(a).normalize());
      }
    }
  }
  const branches = roomMode
    ? []
    : [
        new V(-5, 2.86, 1.18),
        new V(-6.42, 3.16, 1.18),
        new V(-3.58, 3.16, 1.18),
        new V(-5, 3.25, -0.45),
        new V(-5, 3.58, -1.92),
      ];
  if (!roomMode)
    register({
      collider: trunk,
      label: "Ствол",
      mode: "climb",
      exit: branches[0],
    });
  for (const v of branches.slice(1))
    register({
      collider: block(v.x, v.y - 0.45, v.z, 1.24, 0.18, 1.55, 0xab7146),
      mode: "lip",
      label: "Ветка",
    });
  const catches = roomMode
    ? []
    : [-1, 1].flatMap((side) => [
        new V(-3 + side * 1.85, 1.62, -0.96),
        new V(-5 + side * 1.85, 2.32, 3.24),
      ]);
  for (const v of catches)
    block(v.x, v.y - 0.45, v.z, 0.88, 0.18, 0.92, 0xc68e55);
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

  const gaze = new V(0, 0, -1),
    kick = new V(),
    focus = new V(),
    up = new V(0, 1, 0);
  let desiredYaw = 0,
    pitch = 0.5,
    desiredPitch = 0.5,
    boom = 4.4,
    climbing = false,
    grabbing = false,
    used = false,
    action = false,
    wallNormal: T.Vector3 | null = null,
    surfaceNear = false,
    land = 0;
  let kind = "jump";

  let motor = new Motor(),
    charge = -1,
    power = 0,
    side = 1,
    brace = 0,
    braceTap = false,
    blocked = 0,
    branch = -1,
    transfer = false;
  let catchPoint: T.Vector3 | undefined;
  const setHeading = (v: T.Vector3) => {
    const d = Math.atan2(-v.x, -v.z) - motor.heading;
    motor.heading += Math.atan2(Math.sin(d), Math.cos(d));
    forward.copy(v).setY(0).normalize();
  };
  function rebound(n: T.Vector3, axis: number, tree: boolean) {
    kick.copy(n).multiplyScalar(axis ? 1.68 : tuning.kick);
    if (axis) kick.addScaledVector(new V(n.z, 0, -n.x), axis * 4.9);
    catchPoint =
      axis && n.z > 0.9
        ? catches[(axis > 0 ? 2 : 0) + (tree ? 1 : 0)]
        : undefined;
    setHeading(kick);
    motor.velocity.setScalar(0);
    motor.turn = 0;
    vy = 5.5;
    used = true;
    air = 0;
    jump = false;
  }
  let heldOnly = false,
    sideRoll = 0;
  const ctrlHeld = () => keys.has("ControlLeft") || keys.has("ControlRight");
  let low = false,
    resting = false,
    spin = 0,
    rolling = false,
    flipped = false,
    fold = 0;
  const normalShape = col.shape,
    smallShape = new R.Capsule(0.01, 0.22),
    spinDir = new V(),
    spinAxis = new V();
  function posture(next: boolean) {
    if (next === low) return true;
    const center = new V().copy(body.translation());
    center.y += next ? -0.11 : 0.11;
    // Restore the controller skin after settling on a support.
    if (!next) {
      const floor = world.castRay(
        new R.Ray(center, new V(0, -1, 0)),
        0.36,
        true,
        undefined,
        undefined,
        col,
      );
      if (floor && floor.toi > 0.32) center.y += Math.max(0, 0.35 - floor.toi);
    }
    if (
      !next &&
      world.intersectionWithShape(
        center,
        new T.Quaternion(),
        normalShape,
        undefined,
        undefined,
        col,
      )
    )
      return false;
    low = next;
    col.setShape(low ? smallShape : normalShape);
    body.setTranslation(center, true);
    body.setNextKinematicTranslation(center);
    prev.copy(center);
    return true;
  }
  const mind = lab ? instincts(world, col, lab, props) : null;
  const mintAction = "Кошачья мята";
  const habits = ["потягивается", "умывается", "отдыхает", "точит когти"];
  let quiet = 0,
    habit = "",
    age = 0,
    paused = document.hidden,
    roomChoice = 0,
    choice = -1;
  const grass = new T.Group(), strokes = new T.Raycaster();
  let grassCooldown=0, pet=0, petTime=0, startled=0;
  if(lab){
    grass.position.set(0,0,2.25);
    scene.add(grass);
    const blade=new T.ConeGeometry(.034,.29,4);
    const green=new T.MeshStandardMaterial({color:0x6ab834});
    for(let i=0;i<15;i++){
      const sprout=new T.Mesh(blade,green);
      sprout.position.set(Math.sin(i*4)*.16,.125,Math.cos(i*3)*.11);
      sprout.rotation.z=.46*Math.sin(i*2);
      grass.add(sprout);
    }
  }
  const grazing="жуёт траву";
  function grassNear(){
    const p=body.translation();
    const d=Math.hypot(p.x,p.z-2.25);
    return lab && ground && !low && !lab.station.busy && !lab.ready &&
      p.y<.41 && d>.23 && d<.76;
  }
  function comfortable(){
    return lab && ground && !keys.size && speed<.04 && !lab.station.busy &&
      !climbing && !rolling && !route.length && !brace && !paw && !lab.ready &&
      !mind?.startled && (resting || habit===habits[2] || habit==="поджал лапы" ||
      (!habit && (lab.warm(prev)||lab.sheltered(prev))));
  }
  function interrupt() {
    petTime=pet=0;
    mind?.stop();
    lab?.cancel();
    if (habit === habits[2] && posture(false)) resting = false;
    quiet = age = 0;
    habit = "";
  }
  function safeFloor() {
    const p = body.translation();
    // Probe inside the paw footprint when leaning toward a nearby object.
    const offset = mind?.approaching && p.y < 0.4 ? 0.21 : 0.34;
    for (const dx of [-offset, offset])
      for (const dz of [-offset, offset]) {
        const hit = world.castRayAndGetNormal(
          new R.Ray(new V(p.x + dx, p.y, p.z + dz), new V(0, -1, 0)),
          0.4,
          true,
          undefined,
          undefined,
          col,
        );
        if (
          !hit?.collider.parent()?.isFixed() ||
          hit.normal.y < 0.98 ||
          Math.abs(hit.toi - (low ? 0.23 : 0.34)) > 0.04
        )
          return false;
      }
    return true;
  }
  function reachable() {
    const p = new V().copy(body.translation());
    if (p.distanceTo(post.translation()) > 0.74 || forward.z > -0.98)
      return false;
    for (const side of [-0.12, 0.12]) {
      const hit = world.castShape(
        p.clone().add(new V(side, 0.175, 0)),
        new T.Quaternion(),
        forward,
        new R.Ball(0.105),
        0.43,
        true,
        undefined,
        undefined,
        col,
      );
      if (hit?.collider.handle !== post.handle || hit.toi < 0.295) return false;
      rig.reach = hit.toi + 0.055;
    }
    return !world.intersectionWithShape(
      p.add(new V(0, 0.36, 0)),
      new T.Quaternion(),
      new R.Ball(0.26),
      undefined,
      undefined,
      col,
    );
  }
  const burst = "тыгыдык", centerRun = new V(), targetRun = new V();
  let nextRun = 0;
  function runSpace() {
    const p=body.translation();
    if (p.y<.33 || p.y>.37 || Math.abs(p.x)>7 || Math.abs(p.z)>7) return false;
    // The lab floor is continuous here. Reserve the full circle plus body clearance.
    for(const sign of [1,-1]) {
      centerRun.set(p.x+sign*.89,.46,p.z);
      if(!world.intersectionWithShape(centerRun,new T.Quaternion(),
        new R.Cylinder(.43,1.49),undefined,undefined,col)) return true;
    }
    return false;
  }
  function idle(seconds: number) {
    if (
      paused ||
      document.hidden ||
      (keys.size && !(habit===grazing && keys.size===1 && keys.has("KeyE"))) ||
      !ground ||
      (speed > 0.035 && habit!==burst && !mind?.approaching && !mind?.retreating) ||
      branch >= 0 ||
      route.length ||
      spin ||
      brace ||
      paw ||
      charge >= 0 ||
      climbing ||
      used ||
      land > 0 ||
      (low && habit !== habits[2])
    ) {
      if (habit || quiet) interrupt();
      return;
    }
    if (!habit) {
      quiet += seconds;
      const hot = lab?.warm(body.translation());
      const mint = lab?.curious(body.translation());
      const fed = mind?.meal;
      if (!fed && !mind?.investigating && quiet + 1e-8 < (mint ? 3 : hot ? 2.7 : 30))
        return;
      if (!safeFloor()) {
        quiet = 0;
        return;
      }
      const scratch = reachable();
      const options = scratch ? [3, 1, 0, 2] : [0, 1, 2];
      if (fed && mind) {
        mind.afterMeal();
        habit = habits[1];
      } else if (choice >= 0) {
        habit = habits[options[choice % options.length]];
        choice = -1;
      } else if (quiet >= 30 && !mind?.investigating && !hot && !mint &&
                 (game.run.condition.clean < 60 || (scratch && game.run.condition.claws < 65))) {
        habit = habits[scratch && game.run.condition.claws < 65 ? 3 : 1];
      } else if (lab && mind && game.run.condition.energy > 40 && game.run.condition.mood > 45 && !hot && !mint && !scratch && !mind.investigating &&
                 quiet>=30 && !wetTime && performance.now()>=nextRun && runSpace()) {
        habit=burst;
        mind.state.reason=burst;
        nextRun=performance.now()+90000;
      } else if (mint && lab && mind && !mind.investigating &&
        !world.intersectionWithShape(new V().copy(body.translation()), new T.Quaternion(),
          new R.Cylinder(0.26, 0.61), undefined, undefined, col)) {
        lab.smell();
        habit = mintAction;
        mind.state.reason = "Обнюхивает мяту";
      } else if (mind) {
        habit = mind.choose(
          new V().copy(body.translation()),
          forward,
          scratch,
          !!hot,
          wetTime > 4,
        );
        if (!habit) {
          quiet = 0;
          return;
        }
      } else habit = habits[options[roomChoice++ % options.length]];

      if (habit === habits[2]) {
        posture(true);
        resting = true;
      }
      age = 0;
    } else {
      age += seconds;
      if(habit===grazing){
        if(age>=2.6){grassCooldown=25;interrupt();}
        return;
      }
      if(habit===burst){
        if(age>=1.94 || !safeFloor()) interrupt();
        return;
      }
      if (!safeFloor() || (habit === habits[3] && !reachable())) interrupt();
      else if (mind && habit === mintAction) {
        if (age > 5.5) {
          habit = habits[2];
          age = 0;
          posture(true);
          resting = true;
          mind.state.reason = "Отдых после игры";
        } else if (age > 3) mind.state.reason = "Катается на спине";
        else if (age > 1.4) mind.state.reason = "Трётся щекой";
      } else if (mind && habit === habits[2] && age > 14) {
        if (posture(false)) {
          resting = false;
          habit = habits[0];
          age = 0;
          mind.state.reason = "Потягивается после сна";
        }
      } else if (
        mind &&
        habit === habits[1] &&
        age >= 4 &&
        mind.state.reason === "Умывается после еды"
      ) {
        age = 0;
        if (reachable()) {
          habit = habits[3];
          mind.state.reason = "Точит когти после еды";
        } else {
          habit = habits[2];
          posture(true);
          resting = true;
          mind.state.reason = "Отдых после еды";
        }
      } else if (
        age >= (habit === "отряхивается" ? 2.5 : mind?.playing ? 5.6 : mind?.approaching ? 3.05 : 4) &&
        habit !== habits[2]
      ) {
        interrupt();
        quiet = mind ? 0 : 23;
      }
    }
  }
  function mode() {
    if (diving) return "нырок";
    if (swimming) return "плывёт";
    if(petTime>0) return pet===1?"за ушами":"гладят спинку";
    if (wading && ground) return "мелководье";
    if (habit) return habit;
    if (spin > 0) return rolling ? "перекат" : "переворот";
    if (resting) return speed > 0.04 ? "ползёт" : "отдых";
    if (low) return "крадётся";
    if (fold > 0) return "группировка";
    if (transfer && grabbing && route.length > 28) return "хват";
    if (transfer && route.length) return "переход";
    if (brace) return "упор";
    if (charge >= 0) return "заряд " + Math.round(100 * charge) + "%";
    if (branch >= 0 && ground) return "баланс";

    if (climbing) return "лазанье";
    if (grabbing && route.length)
      return route.length > 31 + tuning.hangTicks
        ? "к краю"
        : route.length > 31
          ? "хват"
          : "подъём";
    if (route.length) return "прыжок";
    if (used && !ground) return "отскок";
    return ground
      ? dir.length()
        ? "ход"
        : "опора"
      : vy > 0
        ? "взлёт"
        : "падение";
  }
  let recovering = 0;
  function reset() {
    game.resetDemo();
    recovering = 0;
    ui("trial").disabled = false;
    respawn(true);
  }
  function respawn(resetWorld: boolean) {
    if (resetWorld) room?.reset();
    lab?.reset();
    finds.reset();
    rig.rub = rig.knead = rig.bite = rig.sun = rig.drink = 0;
    habit = "";
    mind?.reset();
    quiet = age = roomChoice = 0;
    choice = -1;
    rig.catchPose = 0;
    rig.look = rig.alarm = rig.stalk = rig.sniff = rig.tap = rig.lick = 0;
    heldOnly = false;
    sideRoll = 0;
    low = resting = rolling = flipped = false;
    spin = fold = 0;
    col.setShape(normalShape);

    motor = new Motor();
    power = brace = blocked = 0;
    charge = branch = -1;
    transfer = braceTap = false;
    catchPoint = undefined;
    side = 1;
    rig.reset();
    fabricGrace=0;
    wind?.reset();
    bounce = compression = 0;
    pond?.reset();
    diving=false; breath=7;
    swimming = wading = false;
    rig.swim = 0;
    rig.chase = rig.shake = 0;
    rig.stretch = rig.wash = rig.scratch = 0;
    air = speed = 0;
    rig.root.rotation.set(0, 0, 0);
    grip = undefined;
    grassCooldown=pet=petTime=startled=0;
    nextRun=0;
    descending = undefined;
    wetTime = 0;
    recoil = recoilSpeed = rig.recoil = 0;
    platform?.reset();
    vacuum?.reset();
    rig.gripHandle = null;
    approach = slope = 0;
    releaseLock = false;
    dir.setScalar(0);
    desiredYaw = 0;
    pitch = desiredPitch = 0.5;
    boom = 4.4;
    climbing = grabbing = used = action = surfaceNear = false;
    wallNormal = null;
    land = 0;
    kick.setScalar(0);
    focus.setScalar(0);
    cat.rotation.set(0, 0, 0);
    gaze.set(0, 0, -1);

    route = [];

    requested = ring.visible = false;
    scan = 0;

    keys.clear();
    tap = false;
    ground = jump = hit = false;
    vy = yaw = paw = time = acc = 0;
    forward.set(0, 0, -1);
    prev.set(0, 0.36, 5);
    if (!resetWorld) {
      // A pushed crate can occupy the checkpoint. Try nearby clear floor first.
      const rotation = new T.Quaternion();
      for (const z of [5, 6, 7]) {
        if ([0, -1, 1, -2, 2, -3, 3].some(x =>
          !world.intersectionWithShape(prev.set(x,.4,z), rotation, normalShape,
            undefined, undefined, col))) break;
      }
    }
    body.setTranslation(prev, true);
    body.setNextKinematicTranslation(prev);
    if (resetWorld) for (const { b, start, prev, q } of props) {
      b.setTranslation(prev.copy(start), true);
      b.setRotation(q.identity(), true);
      b.setLinvel(new V(), true);
      b.setAngvel(new V(), true);
    }
    world.step();
  }
  function loseLife() {
    if (recovering > 0) return;
    const restart = game.lose();
    respawn(restart || !roomMode);
    recovering = 1.5;
    ui("trial").disabled = true;
  }
  ui("trial").hidden = roomMode;
  if (!roomMode) ui("trial").onclick = loseLife;
  ui("reset").onclick = reset;
  ui("again").onclick = reset;
  ui("extras").hidden = !lab;
  ui("show").onclick = () => {
    interrupt();
    if (lab?.station.busy) return;
    quiet = 30;
    idle(0);
  };

  const aliases: Record<string, string> = {
    ArrowUp: "KeyW",
    ArrowDown: "KeyS",
    ArrowLeft: "KeyA",
    ArrowRight: "KeyD",
  };
  function down(code: string) {
    interrupt();
    if (keys.has(code)) return;
    keys.add(code);
    if (code === "KeyR") reset();
    if (room?.done()) return;
    if (rolling) return;
    if(code==="KeyB" || code==="KeyT") {
      if(ground && !low && !route.length && !swimming && !climbing && !lab?.station.busy &&
         !lab?.handlingPrey && speed<.15 && charge<0 && !paw && !brace)
        finds.useItem(code,amount=>lab ? lab.station.snack(amount) : feed(game.run.meals,false,amount));
      return;
    }
    if(swimming && (code.startsWith("Control") || code==="Space")){
      diving=code!=="Space" && breath>1 && prev.z>11.45;
      charge=-1;
      return;
    }
    if (pond && code==="KeyE" && pond.fish.release()) return;
    if (pond && (code==="KeyF" || code==="KeyG") && !paw && !route.length &&
        charge<0 && pond.fish.scoop(code==="KeyF"?-1:1)) {
      forward.set(0,0,1);
      side=code==="KeyF"?-1:1;
      paw=.22;
      return;
    }
    if (
      lab &&
      ground &&
      !route.length &&
      charge < 0 &&
      ["KeyF", "KeyG", "KeyH"].includes(code) &&
      lab.play(
        new V().copy(body.translation()),
        forward,
        code === "KeyH" ? 0 : code === "KeyF" ? -1 : 1,
      )
    )
      return;
    if (ground && !route.length && charge < 0) {
      if (code === "ControlLeft" || code === "ControlRight") {
        if (!low) {
          heldOnly = true;
          posture(true);
          brace = 0;
        }
        return;
      }
      if (ctrlHeld() && low && (code === "KeyA" || code === "KeyD")) {
        sideRoll = code === "KeyA" ? -1 : 1;
        action = true;
        return;
      }
    }
    if (
      ground &&
      !route.length &&
      charge < 0 &&
      (code === "KeyC" || code === "KeyX")
    ) {
      const lie = code === "KeyX" && !resting;
      heldOnly = false;
      if (!posture(lie || (code === "KeyC" && !low))) return;
      resting = lie;
      brace = 0;
      motor.velocity.setScalar(0);
      return;
    }
    if (
      code === "KeyE" &&
      ground &&
      low &&
      !route.length &&
      lab?.hunt(new V().copy(body.translation()), forward)
    )
      return;
    if ((code === "Space" || code === "KeyE") && low) {
      if (!posture(false)) return;
      heldOnly = resting = false;
    }
    if (low && code === "KeyQ" && ground) {
      action = true;
      return;
    }
    if (low) return;
    if (code === "Space") {
      brace = 0;
      braceTap = false;
      if (climbing || wallNormal) jump = true;
      else if (ground && !route.length) {
        charge = 0;
      }
    }
    if (code === "KeyQ" && charge < 0) action = true;
    if (code === "KeyE" && charge < 0) requested = true;
    if ((code === "KeyF" || code === "KeyG") && !paw && !brace) {
      side = code === "KeyF" ? -1 : 1;
      hit = true;
    }
    if (code === "KeyH" && charge < 0 && !paw) braceTap = true;
  }
  function release(code: string) {
    keys.delete(code);
    if (code === "Space" && charge >= 0) {
      power = charge;
      tap = guided && ground && charge < tapLimit;
      jump = ground && !tap;
      charge = -1;
    }
    if (code === "KeyH") {
      blocked = 0;
      if (key("KeyW")) brace = 0;
    }
  }
  onkeydown = (e) => {
    if (e.metaKey || e.altKey) return;
    if (e.ctrlKey || e.code.startsWith("Control")) {
      if (
        document.pointerLockElement !== canvas &&
        document.activeElement !== canvas
      )
        return;
      if (
        !/^(Control(Left|Right)|Key[WASDQ]|Arrow(Left|Right|Up|Down)|Space)$/.test(
          e.code,
        )
      )
        return;
      e.preventDefault();
    }
    if (e.code === "Space" || aliases[e.code]) e.preventDefault();
    if (
      !/^(Key[WASDQEFGHCRXBT]|ShiftLeft|ShiftRight|ControlLeft|ControlRight|Arrow(Left|Right|Up|Down)|Space)$/.test(
        e.code,
      )
    ) {
      interrupt();
      return;
    }
    if (!e.repeat) down(aliases[e.code] ?? e.code);
  };
  onkeyup = (e) => release(aliases[e.code] ?? e.code);
  onfocus = () => {
    paused = false;
    quiet = 0;
  };
  document.addEventListener("visibilitychange", () => {
    paused = document.hidden;
    interrupt();
  });
  document.addEventListener("pointerdown", interrupt);
  document.addEventListener("wheel", interrupt);
  function clearInput() {
    interrupt();
    keys.clear();
    tap = false;
    sideRoll = 0;
    diving=false;
    jump = hit = action = requested = braceTap = false;
    charge = -1;
    brace = blocked = 0;
  }
  onblur = () => {
    paused = true;
    clearInput();
  };
  document.addEventListener("pointerlockchange", () => {
    if (!document.pointerLockElement) clearInput();
  });
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.addEventListener("blur", () => {
    release("ControlLeft");
    release("ControlRight");
  });
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.onmousedown = (e) => {
    if(habit===burst || petTime>0) interrupt();
    canvas.focus({ preventScroll: true });
    if (document.pointerLockElement !== canvas) {
      if (e.button === 0 && !ui("bones").checked)
        canvas.requestPointerLock?.()?.catch(() => {});
      return;
    }
    if (e.button === 0 || e.button === 2) {
      const k = e.button ? "KeyG" : "KeyF";
      down(k);
      release(k);
    }
  };
  document.addEventListener("mousemove", (e) => {
    if (Math.abs(e.movementX) + Math.abs(e.movementY) < 2) return;
    if(document.pointerLockElement!==canvas && !e.buttons && comfortable()){
      if(e.target===canvas){
        const rect=canvas.getBoundingClientRect();
        strokes.setFromCamera(new T.Vector2(2*(e.clientX-rect.left)/rect.width-1,
          1-2*(e.clientY-rect.top)/rect.height),camera);
        const hit=strokes.intersectObject(cat,true).find(h=>h.object instanceof T.Mesh && h.object.visible);
        if(hit){
          const local=cat.worldToLocal(hit.point.clone());
          if(Math.hypot(e.movementX,e.movementY)>85 && petTime>0){
            interrupt();
            startled=.6;
          }else if(!startled){
            pet=local.z<-.23?1:2;
            petTime=.85;
          }
        }
      }
      return;
    }
    interrupt();
    if (
      document.pointerLockElement !== canvas &&
      !(e.buttons === 1 && e.target === canvas)
    )
      return;
    desiredYaw -= e.movementX * 0.004;
    desiredPitch = T.MathUtils.clamp(
      desiredPitch + e.movementY * 0.004,
      0.08,
      1.12,
    );
  });
  const key = (k: string) => Number(keys.has(k));
  function step() {
    air = ground ? 0 : air + dt;
    prev.copy(body.translation());
    grassCooldown=Math.max(0,grassCooldown-dt);
    startled=Math.max(0,startled-dt);
    petTime=comfortable()?Math.max(0,petTime-dt):0;
    if(lab) grass.scale.y=habit===grazing ? 1-.14*Math.sin(age*12)**2 : 1-.46*grassCooldown/25;
    // Damped response driven by closing velocity, independent of frame rate.
    recoilSpeed -= (185 * recoil + 17 * recoilSpeed) * dt;
    recoil = T.MathUtils.clamp(recoil + recoilSpeed * dt, -0.24, 1);
    rig.recoil = recoil;
    let exposed = false;
    if (rain && drops) {
      const attr = drops.geometry.getAttribute("position");
      for (let i = 0; i < attr.count; i++)
        attr.setY(i, (attr.getY(i) + 8 - 6 * dt) % 8);
      attr.needsUpdate = true;
      exposed = !world.castRay(new R.Ray(prev, new V(0,1,0)), 8, true, undefined, undefined, col);
    }
    wading = pond?.tick(prev,speed,vy,paw,dt,props) ?? false;
    swimming = wading && prev.z > 10.92;
    if (!swimming || prev.z<11.42 || paused || document.hidden) diving=false;
    if (diving) {
      breath=Math.max(0,breath-dt);
      if(!breath) diving=false;
    } else if(!swimming || prev.y>-.1) breath=Math.min(7,breath+dt*2);
    wetTime = wading || exposed || lab?.station.wetPaws ? 8 : Math.max(0, wetTime - dt);
    let onBoard = false;
    const robotRide=vacuum?.step(prev,ground,dt);
    let ride = platform?.step(world, col, prev, ground, dt) ?? robotRide;
    if (board && ground && Math.abs(prev.z-9.15)<0.55 &&
        world.castRay(new R.Ray(prev,new V(0,-1,0)),0.38,true,undefined,undefined,col)
          ?.collider.parent()?.handle === board.handle) {
      onBoard = true;
      ride = new V(board.linvel().x,0,0);
    }
    if(bin && ground && prev.distanceTo(bin.translation())<1.5 &&
      world.castRay(new R.Ray(prev,new V(0,-1,0)),.39,true,undefined,undefined,col)
        ?.collider.parent()?.handle===bin.handle){
      onBoard=true;
      ride=new V().copy(bin.linvel()).setY(0);
    }
    wind?.step(prev,dt,props,paw>0.16 && paw-dt<=0.16,forward);
    if (pad) {
      compression = Math.max(0,compression-dt*4);
      pad.scale.y = 0.06 - compression*0.046;
      pad.position.y = 0.154 + pad.scale.y/2;
    }
    for (const p of props) {
      p.prev.copy(p.b.translation());
      p.q.copy(p.b.rotation());
    }

    const axis = key("KeyD") - key("KeyA"),
      drive = key("KeyW") - key("KeyS");
    if (!ground || route.length) {
      charge = -1;
      braceTap = false;
      brace = 0;
    }
    if (charge >= 0) charge = Math.min(1, charge + dt / 0.78);
    if (!route.length) {
      transfer = false;
      branch = ground
        ? branches.findIndex((b) => b.distanceTo(prev) < 0.6)
        : -1;
    }
    gaze.set(-Math.sin(desiredYaw), 0, -Math.cos(desiredYaw));
    const intent = new V(axis, 0, -drive)
      .normalize()
      .applyAxisAngle(new V(0, 1, 0), desiredYaw);
    const pressed = tap;
    tap = false;

    const aim = intent.lengthSq() ? intent : gaze;
    if (heldOnly && !ctrlHeld() && !rolling && posture(false)) heldOnly = false;
    fold = Math.max(0, fold - dt);
    if (spin > 0) {
      spin = Math.max(0, spin - dt);
      if (!spin || (rolling && !ground) || (!rolling && ground)) {
        spin = 0;
        rolling = false;
      }
    }
    if (ground) flipped = false;
    if (
      action &&
      !climbing &&
      !route.length &&
      !used &&
      !spin &&
      (!low || ground) &&
      !jump
    ) {
      action = false;
      if (ground || !flipped) {
        rolling = ground;
        flipped = !ground;
        spinDir.copy(aim);
        if (sideRoll) spinDir.set(-gaze.z * sideRoll, 0, gaze.x * sideRoll);
        spinAxis.set(spinDir.z, 0, -spinDir.x);
        if (ground || vy > 3.5) spin = 0.44;
        else fold = 0.18;
        brace = 0;
        if (rolling) motor.velocity.setScalar(0);
      }
    }
    if (
      used &&
      catchPoint &&
      air > 0.18 &&
      prev.distanceTo(catchPoint) < 0.94 &&
      prev.y > catchPoint.y - 0.21 &&
      kick.dot(catchPoint.clone().sub(prev)) > 0
    ) {
      route = traverse(world, prev, catchPoint, planner.clear);
      if (route.length) {
        // Pause at the checked lip before the final pull across.
        route.unshift(...Array.from({ length: 7 }, () => prev.clone()));
        grabbing = true;
        transfer = true;
        used = false;
        catchPoint = undefined;
        kick.setScalar(0);
      }
    }
    if (!rolling && !used && !climbing && !route.length) {
      const ice = Math.abs(prev.x + 7.5) < 1 && Math.abs(prev.z - 4) < 4.5;
      motor.heading = desiredYaw;
      const traction = ground ? 1 - 0.32 * Math.min(1, wetTime / 4) : 1;
      motor.update(
        dt * traction * (guided && ground && !ice && !low ? 1.5 : 1),
        -axis,
        drive,
        !!(key("ShiftLeft") || key("ShiftRight")),
        ice,
        ground,
        low,
        resting,
        (lab?.station.sprintFactor ?? sprint(game.run.meals)) * (.92 + .08*Math.min(1, game.run.condition.energy/20)),
      );
    }

    // Back over a registered rim only on explicit input. Sweep each segment again in transit.
    if (descending && !route.length) {
      grip = contact(world, col, surfaces, prev, descending.normal.clone().negate(), 0.45);
      climbing = grip?.surface === descending.surface;
      if (!climbing) grip = undefined;
      descending = undefined;
    }
    if (!roomMode && requested && drive < 0 && ground && !low && !rolling &&
        !route.length && (!lab?.station.busy || lab.station.carrying)) {
      const lower = (rim: T.Vector3, end: T.Vector3, hold: Grip) => {
        for (const [a, b] of [[prev, rim], [rim, end]]) {
          const count = Math.ceil(a.distanceTo(b) / 0.055);
          for (let i = 1; i <= count; i++) route.push(a.clone().lerp(b, i / count));
        }
        descending = hold;
        requested = false;
        grabbing = true;
        forward.copy(hold.normal).negate();
      };
      const probe = prev.clone().addScaledVector(gaze, -1.12);
      probe.y -= 0.54;
      // The first branch extends over the trunk. Back across its top to the bark.
      const tree = surfaces.get(trunk.handle);
      if (tree?.exit && prev.distanceTo(tree.exit) < 0.58) {
        const center = new V().copy(trunk.translation());
        const inward = center.clone().sub(tree.exit).setY(0).normalize().negate();
        const high = center.y + trunk.halfHeight();
        const bark = center.addScaledVector(inward, -trunk.radius() - 0.35).setY(high - 0.22);
        const hold = contact(world, col, surfaces, bark, inward, 0.45);
        const rim = bark.clone().setY(high + 0.41);
        if (hold?.surface === tree && planner.clear(prev, rim) && planner.clear(rim, bark)) {
          lower(rim, bark, hold);
        }
      }
      if(requested && onRail(prev)){
        const normal=new V(0,0,gaze.z>0?-1:1);
        const end=new V(T.MathUtils.clamp(prev.x,sheet.x-.59,sheet.x+.59),
          sheet.top-.27,sheet.z+normal.z*.42);
        const rim=end.clone().setY(sheet.top+sheet.rail+.4);
        const hold=contact(world,col,surfaces,end,normal.negate(),.46);
        if(hold?.surface.collider===drape && planner.clear(prev,rim) && planner.clear(rim,end))
          lower(rim,end,hold);
      }
      const back = requested ? contact(world, col, surfaces, probe, gaze, 1.13) : undefined;
      if (back?.surface.mode === "climb" && back.surface.normal) {
        const c = back.surface.collider;
        const top = c.translation().y + c.halfExtents().y;
        const end = back.point.clone().addScaledVector(back.normal, 0.35);
        const rim = end.clone().setY(top + 0.39);
        if (Math.abs(prev.y - top - 0.35) < 0.05 &&
            planner.clear(prev, rim) && planner.clear(rim, end)) {
          lower(rim, end, back);
        }
      }
    }
    const face =
      !roomMode && !route.length && !climbing
        ? contact(world, col, surfaces, prev, gaze, 0.68)
        : undefined;
    surfaceNear = !!face;
    gripLabel = face?.surface.label ?? "";
    const straight = drive > 0 && !axis;
    if (!key("KeyW")) releaseLock = false;
    approach =
      !low &&
      !rolling &&
      straight &&
      !releaseLock &&
      !used &&
      !jump &&
      charge < 0
        ? Math.min(6, approach + 1)
        : 0;
    if (!route.length) {
      fabricGrace = grip?.surface.collider === drape && climbing ? (drive || axis ? .18 : Math.max(0,fabricGrace-dt)) : 0;
      if (climbing && grip && (jump || action || (!drive && !axis && !fabricGrace))) {
        climbing = false;
        releaseLock = true;
        approach = 0;
        vy = 0;
        if (jump) rebound(grip.normal, axis, grip.surface.collider === trunk);
        grip = undefined;
      } else if (wallNormal && jump && !used && !ground)
        rebound(wallNormal, axis, false);
      else if (
        !climbing &&
        approach === 6 &&
        face &&
        face.distance <= 0.42 &&
        !action
      ) {
        if (face.surface.mode === "climb") {
          grip = face;
          climbing = true;
          ground = false;
          vy = motor.turn = 0;
          motor.velocity.setScalar(0);
          kick.setScalar(0);
        } else {
          const path = ledge(world, prev, face, planner.clear);
          if (path.length) {
            route = path;
            grabbing = true;
            forward.copy(face.normal).negate();
            rig.gripHandle = face.surface.collider.handle;
          }
        }
      }
    }
    action = false;
    sideRoll = 0;
    wallNormal = null;
    if (climbing && grip) {
      jump = hit = requested = ring.visible = false;
      const { surface, normal, point } = grip;
      rig.gripHandle = surface.collider.handle;
      forward.copy(normal).negate();
      const dy = drive * dt * tuning.climb * (drive > 0 ? 1 - 0.24 * Math.min(1, wetTime / 4) : 1);
      const next = prev
        .clone()
        .addScaledVector(normal, ((surface.collider===drape ? .408 : lab?.station.carrying ? .42 : .35) - grip.distance) * 0.3);
      next.y += dy;
      if (surface.sideways && axis)
        next.addScaledVector(new V(normal.z, 0, -normal.x), axis * dt * 1.15);
      if(surface.collider===drape){
        const span=sheet.width/2-.2;
        next.x=T.MathUtils.clamp(next.x,sheet.x-span,sheet.x+span);
        next.y=Math.min(next.y,sheet.top-.26);
        if(dy>0 && next.y>=sheet.top-.26){
          // Clear the cap vertically before crossing onto the narrow rail.
          const rim=next.clone().setY(sheet.top+sheet.rail+.41);
          const end=rim.clone().setZ(sheet.z).setY(sheet.top+sheet.rail+.36);
          if(planner.clear(prev,rim) && planner.clear(rim,end)){
            for(const [a,b] of [[prev,rim],[rim,end]])
              for(let i=1;i<=13;i++) route.push(a.clone().lerp(b,i/13));
            grabbing=true;
          }
        }
      }
      // Keep the lower paws on this same face until the chest clears the rim.
      const probe = next.clone().setY(surface.collider===drape ? Math.max(sheet.top-sheet.height+.04,next.y-.19) : next.y-.19);
      const support = contact(world, col, surfaces, probe, forward, 0.52);
      const top =
        surface.collider.translation().y +
        (surface.exit
          ? surface.collider.halfHeight()
          : surface.collider.halfExtents().y);
      if (dy > 0 && next.y >= top + 0.12) {
        const end =
          surface.exit ??
          point
            .clone()
            .addScaledVector(normal, -0.48)
            .setY(top + 0.36);
        const path = traverse(world, prev, end, planner.clear);
        if (path.length) {
          route = path;
          grabbing = true;
        }
      } else if (
        !route.length && next.y > 0.35 &&
        support?.surface === surface &&
        planner.clear(prev, next) &&
        (drive || surface.sideways)
      ) {
        grip = support;
        body.setNextKinematicTranslation(next);
        world.step();
        time += next.distanceTo(prev)*6;
        return;
      }
      climbing = false;
      grip = undefined;
      releaseLock = true;
    }
    if (!route.length) rig.gripHandle = null;
    // Catch a nearby lip only when moving into its face in flight.
    if (
      !ground &&
      !used &&
      !route.length &&
      !jump &&
      !low &&
      intent.lengthSq() &&
      vy < 1 &&
      motor.velocity.dot(intent) > 1
    ) {
      const face = world.castRayAndGetNormal(
        new R.Ray(prev, intent),
        0.43,
        true,
        undefined,
        undefined,
        col,
      );
      if (
        face?.collider.parent()?.isFixed() &&
        new V().copy(face.normal).dot(intent) < -0.75
      ) {
        const path = planner.plan(prev, intent, true);
        if (path.length) {
          route = path;
          grabbing = true;
          rig.gripHandle = surfaces.has(face.collider.handle) ? face.collider.handle : null;
          forward.copy(intent);
        }
      }
    }
    if (
      !low &&
      !rolling &&
      !route.length &&
      ground &&
      !jump &&
      (pressed || requested || scan-- <= 0)
    ) {
      if(requested && grassNear() && !grassCooldown && speed<.1 && safeFloor()){
        requested=false;
        forward.subVectors(grass.position,prev).setY(0).normalize();
        habit=grazing;
        quiet=age=0;
        return;
      }
      if(requested && lab && !lab.station.busy && lab.offer(prev) && finds.share(true)){
        lab.offer(prev,true);requested=false;ring.visible=false;return;
      }
      if (requested && lab?.interact(prev, forward)) {
        requested = false;
        ring.visible = false;
        return;
      }
      if (requested && lab?.child.collect(prev,true)) { requested=false; return; }
      if (requested && finds.interact(nearbyFind(),true)) {
        requested = false;
        return;
      }
      if (requested && room?.exit(prev)) {
        requested = false;
        return;
      }
      const branchStep = guided && branch>=0 && requested && intent.lengthSq()>.01;
      const view = guided && !branchStep
        ? {
            eye: camera.position,
            pitch,
            last: ring.visible
              ? ring.position.clone().add(new V(0, 0.336, 0))
              : undefined,
          }
        : undefined;
      let path = planner.plan(prev, view ? gaze : aim, false, view);
      kind = "jump";
      const lip =
        !roomMode && !path.length
          ? contact(world, col, surfaces, prev, gaze, tuning.reach)
          : undefined;
      if (lip) {
        path = ledge(world, prev, lip, planner.clear);
        if (guided && path.length) {
          const sight = path[path.length - 1].clone().sub(camera.position);
          sight.y -= 0.31;
          if (
            world.castRay(
              new R.Ray(camera.position, sight),
              0.997,
              true,
              undefined,
              undefined,
              col,
            )
          )
            path = [];
        }
        kind = "ledge";
      }
      scan = 4;
      ring.visible = !!path.length;
      if (path.length) ring.position.copy(path[path.length - 1]).y -= 0.336;
      if (pressed && !path.length) jump = true;
      if ((pressed || branchStep || (!guided && requested)) && path.length) {
        power = 0;
        route = path;
        grabbing = kind === "ledge";
        if (grabbing && lip) rig.gripHandle = lip.surface.collider.handle;
        forward.copy(
          guided
            ? path[path.length - 1].clone().sub(prev).setY(0).normalize()
            : aim,
        );
      }
    }
    requested = false;
    if (
      low ||
      rolling ||
      !ground ||
      route.length ||
      jump ||
      (guided && charge >= tapLimit)
    )
      ring.visible = false;
    if (route.length || climbing || used) spin = 0;
    const next = route.shift();
    if (next) {
      jump = hit = ground = false;
      brace = 0;
      motor.velocity.setScalar(0);
      if (transfer) {
        speed = 2;
        time += dt * 18;
      }
      vy = 0;
      // A moving prop can enter an already validated arc.
      if (prev.equals(next) || planner.clear(prev, next)) {
        body.setNextKinematicTranslation(next);
        world.step();
        return;
      }
      descending = undefined;
      route = [];
    }

    dir.copy(motor.velocity);
    if(habit===burst && ground && !keys.size && !paused && !document.hidden){
      const u=Math.min(1,age/1.94);
      const turn=2*Math.PI*u;
      const radius=prev.x-centerRun.x;
      const z=prev.z-centerRun.z;
      // Follow the tangent with radial feedback. KCC still sweeps every step.
      const omega=3.24*(1-.68*Math.cos(turn));
      targetRun.set(-z,0,radius).multiplyScalar(omega);
      const correction=(.89-Math.hypot(radius,z))*5;
      targetRun.x+=radius*correction;
      targetRun.z+=z*correction;
      targetRun.multiplyScalar(Math.min(1,age*6,(1.94-age)*6));
      const chestRun=prev.clone().setY(prev.y+.04);
      if(!planner.clear(chestRun,chestRun.clone().addScaledVector(targetRun,.09))) interrupt();
      else {
        dir.copy(targetRun);
        if(dir.lengthSq()>.01) forward.copy(dir).normalize();
      }
    }
    if (ground && !rolling) lab?.pounce(prev, forward, dir, dt);
    if (
      mind?.approaching &&
      ground &&
      !keys.size &&
      !document.hidden &&
      !paused &&
      !mind.startled
    )
      mind.move(prev, forward, dir, age);
    if (
      mind?.retreating &&
      !paused &&
      !document.hidden &&
      !lab?.station.busy &&
      !habit &&
      ground &&
      !low &&
      !keys.size &&
      !jump &&
      !route.length &&
      safeFloor()
    )
      mind.evade(prev, dir);

    if (rolling)
      dir
        .copy(spinDir)
        .multiplyScalar(
          (resting ? 1.65 : low ? 3.2 : 4.9) *
            Math.sin((Math.PI * spin) / 0.44),
        );
    if (
      !rolling &&
      !used &&
      !transfer &&
      (axis || drive || hit || braceTap || key("KeyH"))
    )
      forward.copy(hit || braceTap || key("KeyH") ? gaze : aim);
    if (used) {
      dir.copy(kick);
      kick.multiplyScalar(0.975);
    }
    if (jump && ground) {
      const max = custom() ? Math.max(1, (+ui("jump").value) ** 2 / 14) : 2.05;
      const height = 0.893 + (max - 0.893) * power * power * (3 - 2 * power);
      const run = key("ShiftLeft") || key("ShiftRight");
      const launch = Math.max(
        motor.velocity.dot(intent),
        (run ? 4.65 : 2.68) + power * 1.25,
      );
      motor.velocity.copy(intent).multiplyScalar(launch);
      dir.copy(motor.velocity);

      vy = Math.sqrt(28 * height);
      power = 0;
      branch = -1;
    }
    brace = Math.max(0, brace - dt);
    const holding = !low && !rolling && key("KeyH") && drive > 0;
    if (
      (braceTap || holding || brace) &&
      ground &&
      !jump &&
      charge < 0 &&
      !blocked
    ) {
      const reach = [-0.12, 0.12].map((offset) =>
        world.castRay(
          new R.Ray(
            prev.clone().add(new V(-gaze.z * offset, 0.1, gaze.x * offset)),
            gaze,
          ),
          0.62,
          true,
          undefined,
          undefined,
          col,
        ),
      );
      if (reach.every((r) => r?.collider.parent()?.handle === crate.handle)) {
        rig.support = reach.map((r) => r!.toi);
        if (braceTap) {
          crate.applyImpulse(gaze.clone().multiplyScalar(5.6), true);
          brace = 0.16;
        }
        if (holding) {
          brace = 0.12;
          const v = new V().copy(crate.linvel()).dot(gaze);
          const force = clamp((1.85 - v) * 28, 50);
          crate.applyImpulse(
            gaze.clone().multiplyScalar(Math.max(0, force) * dt),
            true,
          );
          dir.copy(gaze).multiplyScalar(Math.min(1.8, Math.max(0.35, v + 0.3)));
          const obstruction = world.castRay(
            new R.Ray(crate.translation(), gaze),
            0.46,
            true,
            undefined,
            undefined,
            crate.collider(0),
          );
          if (obstruction) {
            blocked = 1;
            brace = 0;
          }
        }
      } else brace = 0;
    } else brace = 0;
    if (blocked && key("KeyH")) dir.setScalar(0);
    braceTap = false;
    if (swimming) {
      // Critically damped heave. The bank takes over through normal KCC contacts.
      vy += (58 * ((diving ? Math.max(-.64,.34-.4*(prev.z-10)) : .035) - prev.y) - 14 * vy) * dt;
      vy = Math.max(-1.65, vy);
      motor.velocity.lerp(intent.clone().multiplyScalar(1.65), 1 - Math.exp(-9*dt));
      dir.copy(motor.velocity).clampLength(0,1.85);
    } else vy -= 14 * dt;
    if (bounce) {
      vy = bounce;
      bounce = 0;
    }
    const oldPaw = paw;
    paw = Math.max(0, paw - dt);
    if (hit && !paw) paw = 0.22;
    if (oldPaw > 0.16 && paw <= 0.16) {
      // Stop at the first surface within the paw's swept reach.
      const swipe = world.castShape(
        prev
          .clone()
          .setY(prev.y + 0.08)
          .add(new V(-forward.z * side * 0.1, 0, forward.x * side * 0.1)),
        new T.Quaternion(),
        forward,
        new R.Ball(0.105),
        0.75,
        true,
        undefined,
        undefined,
        col,
      );
      const target = swipe?.collider.parent();
      if (target?.isDynamic()) {
        const strength = Math.min(
          custom() ? +ui("hit").value : 3,
          target.mass() * (target.mass() < 0.15 ? 1.12 : 5),
        );
        room?.touch(target.handle);
        target.applyImpulseAtPoint(
          forward.clone().setY(0.13).multiplyScalar(strength),
          swipe!.witness1,
          true,
        );
      }
    }
    jump = hit = false;
    // Remove only the unsupported component. Gravity and intentional jumps stay active.
    if (
      low && (roomMode || ctrlHeld()) && vy <= 0 &&
      ground &&
      !resting &&
      dir.lengthSq() > 0
    ) {
      const supported = (x: number, z: number) => {
        const len = Math.hypot(x, z);
        if (!len) return true;
        const dx = x / len,
          dz = z / len;
        const probe = (lead: number, side: number) =>
          !!world.castRay(
            new R.Ray(
              new V(
                prev.x + x * dt + lead * dx - side * dz,
                prev.y + 0.04,
                prev.z + z * dt + lead * dz + side * dx,
              ),
              new V(0, -1, 0),
            ),
            0.54,
            true,
            undefined,
            undefined,
            col,
          );
        return probe(0.105, 0) && (probe(0.19, 0.115) || probe(0.19, -0.115));
      };
      if (!supported(dir.x, dir.z)) {
        if (dir.z && supported(0, dir.z)) dir.x = 0;
        else if (dir.x && supported(dir.x, 0)) dir.z = 0;
        else dir.setScalar(0);
        if (!rolling) motor.velocity.copy(dir);
      }
    }
    if (
      guided &&
      ground &&
      !low &&
      !rolling &&
      dir.lengthSq() &&
      !(surfaceNear && straight) &&
      !planner.headClear(
        prev.clone().addScaledVector(dir, dt),
        dir.clone().normalize(),
      )
    ) {
      dir.setScalar(0);
      motor.velocity.setScalar(0);
    }
    // KCC carries kinematic platforms automatically, but not the dynamic cart.
    if (onBoard && ride && vy <= 0) dir.add(ride);
    if (ride && vy > 0) {
      dir.add(ride);
      motor.velocity.add(ride);
    }
    ctrl.computeColliderMovement(col, {
      x: dir.x * dt,
      y: vy * dt,
      z: dir.z * dt,
    });
    const move = ctrl.computedMovement();

    // Resolve each closing contact once, independently of the number of slide iterations.
    let onSpring = false;
    const pushed = new Set<number>();
    slope = 0;
    for (let i = 0; i < ctrl.numComputedCollisions(); i++) {
      const contact = ctrl.computedCollision(i);
      if (!contact) continue;
      const n = new V().copy(contact.normal1);
      if (spring && contact.collider?.handle === spring.handle && n.y > 0.85) onSpring = true;
      if (n.y > 0.75) slope = Math.atan2(-n.dot(forward), n.y);
      const other = contact.collider?.parent();
      if (!roomMode && Math.abs(n.y) < 0.35 && other) {
        const closingSpeed = n.dot(other.linvel()) - n.dot(dir);
        if (closingSpeed > 3 && recoil < 0.12 && Math.abs(recoilSpeed) < 0.5)
          recoilSpeed = Math.min(12, (closingSpeed - 3) * 3);
      }
      if (
        !other?.isDynamic() ||
        (other === crate && (brace || blocked)) ||
        pushed.has(other.handle) ||
        Math.abs(n.y) > 0.65
      )
        continue;
      const toward = n.setY(0).normalize().negate();
      const closing =
        dir.dot(toward) - new V().copy(other.linvel()).dot(toward);
      if (closing <= 0 || dir.dot(toward) <= 0) continue;
      room?.touch(other.handle);
      pushed.add(other.handle);
      const impulse = Math.min(0.32, closing / (1 / 3.5 + 1 / other.mass()));
      other.applyImpulseAtPoint(
        toward.multiplyScalar(impulse),
        contact.witness1,
        true,
      );
    }
    const wasGround = ground;
    // A lingering floor contact during takeoff must not enable a second jump.
    // A resized capsule can briefly sit one controller skin above the floor.
    const closeSupport =
      low &&
      vy <= 0 &&
      vy > -0.6 &&
      world.castRay(
        new R.Ray(prev, new V(0, -1, 0)),
        0.248,
        true,
        undefined,
        undefined,
        col,
      );
    ground = vy <= 0 && (ctrl.computedGrounded() || !!closeSupport);
    if (ground) {
      if (!wasGround) {
        // One descending impact only. A full jump from the toy shelf is still safe.
        if (roomMode && !recovering && vy < -Math.sqrt(2 * 14 * 4.5)) {
          loseLife();
          return;
        }
        // Bruising cannot consume a life. Lethal landings already returned above.
        if (!recovering && !onSpring && !wading && vy < -10) {
          const c = game.run.condition;
          c.health = Math.max(25, c.health - Math.min(18, (-vy-10)*10));
          c.mood = Math.max(0, c.mood - 6);
        }
        if (onSpring && vy < -4.15 && !low) {
          compression = 1;
          bounce = Math.min(5.1,-vy*0.59);
          ground = false;
        }
        const impact = roomMode ? 0 : Math.min(1, Math.max(0, (-vy - 7) / 4));
        recoilSpeed = Math.max(recoilSpeed, impact * 19);
        land = 0.14 + impact * 0.1;
        motor.velocity.multiplyScalar(1 - impact * 0.32);
      }
      used = false;
      kick.setScalar(0);
    } else if (!used) {
      for (let i = 0; i < ctrl.numComputedCollisions(); i++) {
        const c = ctrl.computedCollision(i);
        if (
          !roomMode &&
          c?.collider?.handle === wall?.handle &&
          Math.abs(c.normal1.y) < 0.1
        )
          wallNormal = new V().copy(c.normal1).setY(0).normalize();
      }
    }
    land = Math.max(0, land - dt);

    if ((ground && vy < 0) || (vy > 0 && move.y < vy * dt - 0.001)) vy = 0;
    body.setNextKinematicTranslation(prev.clone().add(move));
    world.step();
    speed = Math.hypot(move.x - (ride?.x ?? 0) * dt, move.z - (ride?.z ?? 0) * dt) / dt;
    if (!paused && !document.hidden) {
      const moving = speed > .12 || climbing || !ground;
      updateCondition(game.run.condition, dt, {
        moving, running: ground && speed > 3.3 && !rolling,
        climbing, swimming, resting: resting && !moving,
        warm: !!lab?.warm(prev), sheltered: !!lab?.sheltered(prev),
        rain: exposed, soaked: !!(wading || lab?.station.wetPaws),
        washing: habit === habits[1], shaking: habit === "отряхивается",
        scratching: habit === habits[3], nutrition: lab?.station.nutrition ?? nutrition(game.run.meals),
        pleasure: habit === mintAction || (habit === grazing && age > .85) ||
          !!lab?.station.knead || !!lab?.station.eating || petTime > 0
      });
      finds.tick(dt,!moving && !low && !paw && !brace && charge<0 && !lab?.station.busy);
      game.autosave(dt);
    }
    if (ground) time += dt * speed * cadence(speed);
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
      if (!room?.done()) {
        if (recovering > 0) {
          recovering = Math.max(0, recovering - dt);
          if (!recovering) ui("trial").disabled = false;
        }
        step();
        if (acc < dt) break; // Respawn clears the accumulator.
        room?.tick(body.translation(), ground);
        lab?.child.tick(prev,dt,low);
        lab?.tick(
          prev,
          dt,
          low && ground && speed < 0.1,
          paw > .17 || land > .12 ? 3.3 : ground && speed > 3 && !low ? 2.85 : 0,
          forward,
          ground &&
            !route.length &&
            speed < 0.1 &&
            !paused &&
            !document.hidden &&
            !keys.size,
          paw>.17,rain,
        );
        if(lab){
          const light=lab.sunshine(rain);
          sun.intensity=(rain ? 1 : 2)*light;
          sun.color.setRGB(1,.62+.29*light,.38+.34*light);
          skyLight.intensity=1.05+.75*light;
          skyLight.color.setRGB(.56+.44*light,.71+.29*light,1);
          (scene.background as T.Color).lerpColors(nightSky,daySky,light);
        }
        lab?.station.tick(
          prev,
          forward,
          dt,
          ground && !route.length && !rolling && !low && !climbing,
          paw,
        );
        if (mind && !document.hidden && !paused)
          mind.observe(prev, forward, dt, quiet);
        if (!lab?.station.busy) idle(dt);
      }
      acc -= dt;
    }
  }
  let last = performance.now(),
    elapsed = 0,
    frames = 0,
    cost = 0,
    steps = 0;

  function frame(now: number) {
    if (paused && !document.hidden) paused = false;
    const seconds = (now - last) / 1000;
    last = now;
    const t = performance.now();
    steps += Math.min(4, Math.floor((acc + seconds) / dt));
    advance(seconds);
    cost += performance.now() - t;
    const f = acc / dt;
    cat.position.copy(prev).lerp(body.translation(), f);
    cat.position.y -= low ? 0.23 : 0.34;

    const blend = 1 - Math.exp(-14 * seconds);
    const turn = Math.atan2(-forward.x, -forward.z) - cat.rotation.y;
    cat.rotation.y +=
      Math.atan2(Math.sin(turn), Math.cos(turn)) *
      (guided ? 1 - Math.exp(-24 * seconds) : blend);
    const animStart = performance.now();
    const minting = habit === mintAction;
    const rollBack = minting && age > 3 ? Math.sin(Math.PI * Math.min(1, (age - 3) / 2.5)) : 0;
    if (mind) {
      const m = mind.state;
      const ease = 1 - Math.exp(-seconds * 6);
      const nap = habit === habits[2];
      const nibble=habit===grazing && age>.85;
      rig.pet += ((petTime>0 ? (pet===1?1:-1) : 0)-rig.pet)*ease;
      rig.sit +=
        ((habit === "сидит" ? 1 : habit === habits[1] ? 0.69 : 0) - rig.sit) *
        ease;
      rig.loaf += ((habit === "поджал лапы" ? 1 : nap && lab?.sheltered(prev) ? .32 : 0) - rig.loaf) * ease;
      rig.sleep +=
        ((nap ? (lab?.warm(prev) ? .25 : 1)*T.MathUtils.smoothstep(age, 1, 3) : 0) - rig.sleep) * ease;
      rig.lap += ((nibble ? .5+.5*Math.sin(age*17):lab?.station.lap ?? 0) - rig.lap) * blend;
      if (nap && age > 3) m.reason = lab?.sheltered(prev) ? "Спит в коробке" : "Спит клубочком";
      const chasing = habit === "ловит хвост";
      const shaking = habit === "отряхивается" && age < 2.2;
      rig.chase += ((chasing ? Math.min(1, (4 - age) * 3) : 0) - rig.chase) * ease;
      rig.shake += ((shaking ? Math.sin(age * 25) : 0) - rig.shake) * blend;
      rig.look +=
        ((resting || habit === habits[1] ? 0 : chasing ? -1 : m.look) - rig.look) * blend;
      rig.alarm += (Math.max(m.alarm,startled) - rig.alarm) * blend;
      rig.stalk +=
        (Math.max(m.hunt, low ? 0 : (lab?.ready ?? 0)) - rig.stalk) * blend;
      rig.catchPose += ((lab?.reach ?? 0) - rig.catchPose) * blend;
      rig.sniff += ((habit===grazing ? 1 : minting ? (age < 1.5 ? 1 : age < 3 ? 0.55 : 0) : m.sniff) - rig.sniff) * blend;
      rig.tapSide = lab?.swat ? lab.swatSide : m.tapSide;
      rig.tap += (Math.max(m.paw, lab?.swat ?? 0) - rig.tap) * blend;
      rig.lick +=
        ((m.reason === "Умывается после еды" && age < 1 ? 1 : 0) - rig.lick) *
        blend;
    }
    rig.sun +=
      ((minting ? rollBack * 2.95 : habit === habits[2] && lab?.warm(prev) ? .82 : 0) -
        rig.sun) *
      blend;
    rig.drink += ((lab?.station.eating || finds.eating || habit===grazing ? 1 : 0) - rig.drink) * blend;
    rig.knead += ((finds.playing || lab?.station.knead ? 1 : 0) - rig.knead) * blend;
    rig.rub += ((minting && age > 1.4 && age < 3 ? 1 : lab?.station.rub ?? 0) - rig.rub) * blend;
    rig.fabric = climbing && grip?.surface.collider===drape ? wind?.paw : undefined;
    rig.bite += ((lab?.station.carrying ? 1 : 0) - rig.bite) * blend;
    rig.swim += ((swimming ? 1 : 0) - rig.swim) * blend;
    rig.low = resting ? 2 : low ? 1 : 0;
    const weight = Math.min(1, age * 3, Math.max(0, (4 - age) * 3));
    rig.stretch += ((habit === habits[0] ? weight : 0) - rig.stretch) * blend;
    rig.wash += ((habit === habits[1] ? weight : 0) - rig.wash) * blend;
    rig.scratch += ((habit === habits[3] ? weight : 0) - rig.scratch) * blend;
    rig.relax = habit === habits[2] ? Math.min(1, age * 2) : 1;
    rig.curl = minting ? rollBack * 0.72 : spin ? Math.sin((Math.PI * spin) / 0.44) : fold > 0 ? 0.8 : 0;
    rig.charge = Math.max(0, charge);
    rig.side = side;
    rig.brace = brace;
    rig.lean = motor.lean;
    rig.turn = motor.turn;
    const facing = new V(
      -Math.sin(cat.rotation.y),
      0,
      -Math.cos(cat.rotation.y),
    );
    const forehead = world.castShape(
      cat.position.clone().add(new V(0, 0.49, 0)),
      new T.Quaternion(),
      facing,
      new R.Ball(0.15),
      0.36,
      true,
      undefined,
      undefined,
      col,
      undefined,
      (c) => !!c.parent()?.isFixed(),
    );
    rig.tuck = forehead ? Math.max(0, 0.36 - forehead.toi) : 0;
    rig.pose(
      seconds,
      time +
        f *
          dt *
          (climbing ? tuning.climb * 6 : ground ? speed * cadence(speed) : 0),
      speed,
      ground,
      climbing,
      mode() === "хват" || mode() === "подъём",
      route.length ? (body.translation().y - prev.y) / dt : vy,
      air,
      land,
      paw,
      slope,
      ui("bones").checked,
    );
    if (spin) {
      const localAxis = spinAxis
        .clone()
        .applyAxisAngle(new V(0, 1, 0), -cat.rotation.y);
      rig.root.quaternion.premultiply(
        new T.Quaternion().setFromAxisAngle(
          localAxis,
          Math.PI * 2 * (1 - spin / 0.44),
        ),
      );
    }
    animationCost += performance.now() - animStart;
    for (const p of props) {
      p.mesh.position.copy(p.prev).lerp(p.b.translation(), f);
      p.mesh.quaternion
        .copy(p.q)
        .slerp(new T.Quaternion().copy(p.b.rotation()), f);
    }

    lab?.station.follow(rig.jaw);
    yaw += (desiredYaw - yaw) * (1 - Math.exp(-20 * seconds));
    pitch += (desiredPitch - pitch) * blend;
    const inTube =
      lab && low && Math.abs(prev.x + 5) < 0.6 && Math.abs(prev.z - 6.9) < 1.85;
    const anchor = cat.position.clone().add(new V(0, inTube ? 0.34 : 0.54, 0));
    const look = new V(-Math.sin(yaw), 0, -Math.cos(yaw));
    const target = anchor
      .clone()
      .addScaledVector(look, climbing || ui("bones").checked ? 0.04 : 0.48);
    if (focus.distanceTo(anchor) > 2) focus.copy(anchor);
    const oldY = focus.y;
    focus.lerp(target, blend);
    if (guided && !inTube)
      focus.y = T.MathUtils.damp(oldY, target.y, 9, seconds);
    const back = look.multiplyScalar(-Math.cos(pitch)).setY(Math.sin(pitch));
    const desired = focus
      .clone()
      .addScaledVector(back, ui("bones").checked ? 1.72 : 4.4);
    const ray = desired.sub(anchor);
    const obstacle = world.castShape(
      anchor,
      new T.Quaternion(),
      ray.clone().normalize(),
      new R.Ball(0.105),
      ray.length(),
      true,
      undefined,
      undefined,
      undefined,
      undefined,
      (c) => !!c.parent()?.isFixed(),
    );
    const limit = obstacle
      ? Math.max(0.08, obstacle.toi - 0.035)
      : ray.length();
    boom = Math.min(limit, boom + blend * (limit - boom));
    camera.position.copy(anchor).addScaledVector(ray.normalize(), boom);
    if (climbing && boom<1.6 && back.y>=0) {
      // Lift a shortened boom above nearby rails, retaining the player's azimuth.
      const lift=new V(0,1,0);
      const ceiling=world.castShape(camera.position,new T.Quaternion(),lift,new R.Ball(.105),
        1,true,undefined,undefined,col);
      const raised=camera.position.clone();
      raised.y+=Math.min(ceiling?.toi ?? 1,(1.6-boom)*.55);
      if(!world.castRay(new R.Ray(anchor,raised.clone().sub(anchor)),1,true,undefined,undefined,col))
        camera.position.copy(raised);
    }
    if (inTube) {
      camera.position
        .copy(anchor)
        .addScaledVector(
          new V(Math.sin(yaw), 0, Math.cos(yaw)),
          Math.min(0.82, boom),
        )
        .setY(0.42);
      focus.y = 0.28;
    }
    camera.lookAt(anchor.lerp(focus, Math.min(1, boom / 1.3)));
    ui("motion").textContent = mode();
    const hint = ui("hint");
    hint.textContent = climbing
      ? "W / S　вверх и вниз · Пробел　отскок · Q　отпустить"
      : surfaceNear
        ? gripLabel + " · W — вверх"
        : wallNormal
          ? "Пробел　оттолкнуться"
          : ring.visible
            ? guided
              ? "Пробел — на метку · держать — свободный"
              : kind === "ledge"
                ? "W　к краю · E　прыгнуть"
                : "E　на метку"
            : "";

    if (branch >= 0 && !route.length && !lab?.station.carrying)
      hint.textContent = "WASD — идти · E + направление — на ветку";
    if (climbing)
      hint.textContent = "W/S вверх и вниз · " + (grip?.surface.sideways ? "A/D вбок · " : "") + "Q отпустить · A/D + пробел отскок";
    else if (wallNormal)
      hint.textContent = "A / D + Пробел — в сторону · Пробел — назад";
    if (
      !hint.textContent &&
      props.some((p) => prev.distanceTo(p.b.translation()) < 1.15)
    )
      hint.textContent =
        prev.distanceTo(crate.translation()) < 1.2
          ? "H — толчок · H + W — упор"
          : "ЛКМ / ПКМ — лапы";
    if (Math.abs(prev.x - 8.75) < 1.15)
      hint.textContent =
        prev.z > 2
          ? "Shift + W → Пробел через барьер"
          : prev.z > -0.8
            ? "Q — перекат"
            : prev.z > -5.5
              ? "C — пригнуться под скамейкой"
              : "X — отдых";
    if (low && !resting && Math.abs(prev.x - 8.75) < 1.15 && prev.z < -5.5)
      hint.textContent = "C — встать · X — отдых";
    if (low && !resting)
      hint.textContent = "Ctrl + A / D — перекат · C — сменить позу";
    if (resting)
      hint.textContent = "WASD — ползти · Shift — быстрее · X — встать";
    if (brace) hint.textContent = "H + W — толкать";
    if (room && !route.length && ground && !low && !brace)
      hint.textContent = room.hint(prev) || hint.textContent;
    if (lab && ground && !route.length)
      hint.textContent = !lab.station.busy && finds.share() && lab.offer(prev) ? "E · поделиться перекусом" : lab.hint(prev, forward) || hint.textContent;
    if(ground && onRail(prev)) hint.textContent="S + E · спуститься по шторе";
    if(branch===0 && !route.length && lab?.station.carrying) hint.textContent="S + E · спуститься с предметом · E отпустить";
    if (wind && !lab?.station.carrying && !climbing && !surfaceNear && prev.x < -6.5 && prev.z > 5) hint.textContent = "Поток воздуха · толкни лёгкий куб к вентилятору";
    if (board && prev.distanceTo(board.translation()) < 1.8) hint.textContent = "Тележка · толкни сбоку или запрыгни сверху";
    if (spring && Math.hypot(prev.x+3,prev.z-8.86)<1.5) hint.textContent = "Прыгни на розовую подушку";
    if (pond && prev.z > 8 && Math.abs(prev.x) < 3 &&
        (swimming || diving || (!lab?.handlingPrey && !hint.textContent)))
      hint.textContent = diving ? "Воздух "+Math.ceil(breath)+" с · Space вверх · "+pond.fish.hint()
        : swimming ? "WASD · глубже в бассейн · Ctrl нырнуть" : pond.fish.hint();
    if (habit) hint.textContent = "";
    if(grassNear()) hint.textContent=grassCooldown?"Трава отрастает":"E · понюхать и пожевать траву";
    if(habit===grazing) hint.textContent=age<.85?"Нюхает траву":"Жуёт траву";
    if(comfortable()) hint.textContent=petTime?mode():document.pointerLockElement?"Esc · погладить кота":"Проведи курсором по голове или спине";
    if (lab)
      ui("clock").textContent =
        mind?.state.reason ||
        habit ||
        mind?.state.label ||
        "До действия · " +
          Math.max(0, Math.ceil((lab.curious(prev) ? 3 : lab.warm(prev) ? 2.7 : 30) - quiet)) +
          " с";
    const nearby = finds.note || (!habit && finds.interact(nearbyFind()));
    if (nearby) hint.textContent=nearby;
    if(ground && !low && !lab?.station.busy && lab?.child.collect(prev)) hint.textContent="E · взять звезду";
    hint.hidden = !hint.textContent;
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
      ui("condition").textContent = describe(game.run.condition) + "\n"+(lab?.station.levels ?? levels(game.run.meals))+"\n"+finds.summary()+"\n"+finds.discoveries();
      ui("stats").textContent =
        Math.round(frames / elapsed) +
        " FPS   " +
        ((elapsed * 1000) / frames).toFixed(1) +
        " ms/frame\n" +
        (cost / Math.max(steps, 1)).toFixed(2) +
        " ms/step   " +
        renderer.info.render.calls +
        " calls\n" +
        (animationCost / frames).toFixed(2) +
        " ms/pose\nТела " +
        props.filter((p) => !p.b.isSleeping()).length +
        "/" +
        props.length +
        "   " +
        mode() +
        "\nXYZ " +
        cat.position
          .toArray()
          .map((n) => n.toFixed(1))
          .join(" ");
      animationCost = frames = elapsed = cost = steps = 0;
    }
    requestAnimationFrame(frame);
  }
  if (params.has("test"))
    Object.assign(window, {
      lab: {
        rig,
        shards: lab?.shards,
        idle,
        choose: (n: number) => {
          interrupt();
          choice = n;
        },
        control: () => ({
          quiet,
          habit,
          age,
          paw,
          low,
          resting,
          spin,
          flipped,
          charge,
          branch,
          brace,
          side,
          velocity: motor.velocity.length(),
          transfer,
        }),
        mode,
        view: () => ({ yaw, boom, pitch }),
        contact: () => !!wallNormal,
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
