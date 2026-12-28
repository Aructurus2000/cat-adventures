import * as T from "three";
import R from "@dimforge/rapier3d-compat";
const V = T.Vector3;
const materials = {
  rubber: { mass: 0.095, friction: 0.52, bounce: 0.78, dent: Infinity },
  wood: { mass: 0.25, friction: 0.82, bounce: 0.06, dent: 2.8 },
  tin: { mass: 0.17, friction: 0.28, bounce: 0.22, dent: 2.1 },
};
type Spawn = (
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  m: number,
  c: number,
) => R.RigidBody;
export function care(
  scene: T.Scene,
  world: R.World,
  col: R.Collider,
  spawn: Spawn,
  props: { mesh: T.Object3D; b: R.RigidBody }[],
  impact: (b: R.RigidBody) => number,
) {
  const sphere = new T.SphereGeometry(1, 12, 8);
  function part(
    c: number,
    x: number,
    y: number,
    z: number,
    g: T.BufferGeometry = sphere,
    parent: T.Object3D = scene,
  ) {
    const mesh = new T.Mesh(g, new T.MeshStandardMaterial({ color: c }));
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  const waterX = 1.43,
    foodX = 2.52,
    z = 2.16;
  for (const x of [waterX, foodX]) {
    const color = x === waterX ? 0x427691 : 0xb55338;
    part(color, x, 0.03, z, new T.CylinderGeometry(0.38, 0.35, 0.06, 40));
    part(0xffedd3, x, 0.061, z, new T.CylinderGeometry(0.341, 0.34, 0.005, 40));
    const rim = new T.LatheGeometry(
      [
        [0.34, 0.06],
        [0.35, 0.135],
        [0.368, 0.15],
        [0.397, 0.145],
        [0.408, 0.13],
        [0.38, 0.04],
        [0.34, 0.06],
      ].map(([a, b]) => new T.Vector2(a, b)),
      48,
    );
    part(color, x, 0, z, rim).material.side = T.DoubleSide;
    part(
      0xffedd3,
      x,
      0.148,
      z,
      new T.TorusGeometry(0.38, 0.009, 6, 48),
    ).rotation.x = Math.PI / 2;
    const fixed = world.createRigidBody(
      R.RigidBodyDesc.fixed().setTranslation(x, 0.03, z),
    );
    world.createCollider(R.ColliderDesc.cylinder(0.03, 0.38), fixed);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      world.createCollider(
        R.ColliderDesc.cuboid(0.102, 0.043, 0.026)
          .setTranslation(0.374 * Math.sin(a), 0.07, 0.374 * Math.cos(a))
          .setRotation(new T.Quaternion().setFromAxisAngle(new V(0, 1, 0), a)),
        fixed,
      );
    }
  }
  // Only shade the interior disk. The pulse fades to a still surface.
  const waves = Array.from({ length: 3 }, () => new T.Vector4(0, 0, 2, 0));
  let index = 0;
  function wave(x: number, y: number, strength: number) {
    waves[index].set(x, y, 0, strength);
    index = (index + 1) % waves.length;
  }
  const shader = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { waves: { value: waves }, origin: { value: new T.Vector2() } },
    vertexShader: `varying vec2 p;varying float glint;
void main(){p=position.xy;vec4 v=modelViewMatrix*vec4(position,1.);
glint=pow(1.-abs(dot(normalize(-v.xyz),normalize(normalMatrix*normal))),3.);
gl_Position=projectionMatrix*v;}`,
    fragmentShader: `varying vec2 p; varying float glint; uniform vec4 waves[3];
void main(){
vec2 slope=vec2(0.);
for(int i=0;i<3;i++){
 vec4 w=waves[i]; vec2 r=p-w.xy; float d=length(r);
 float phase=d-.54*w.z;
 slope+=r/max(.006,d)*sin(phase*87.)*exp(-89.*phase*phase-2.8*w.z)*w.w;
}
vec3 n=normalize(vec3(slope,1.));
float wave=dot(n.xy,vec2(.42,.66)) + 1.8*pow(max(0.,dot(n,normalize(vec3(.23,.32,1.)))),52.);
float light=exp(-640.*pow(abs(length(p+vec2(.015,-.02))-.27),2.))*smoothstep(.04,.24,p.y);
gl_FragColor=vec4(vec3(.27,.57,.72)+vec3(.42*glint+.17*wave+.22*light),.62+.23*glint);
#include <colorspace_fragment>
}`,
  });
  const water = new T.Mesh(new T.CircleGeometry(0.344, 48), shader);
  water.rotation.x = -Math.PI / 2;
  water.position.set(waterX, 0.123, z);
  scene.add(water);
  const drops = Array.from({ length: 5 }, () => {
    const m = part(0xa3dbed, 0, 0, 0);
    m.scale.set(0.012, 0.022, 0.012);
    return m;
  });
  const kibble = Array.from({ length: 30 }, (_, i) => {
    const r = 0.29 * Math.sqrt((i + 0.5) / 30),
      a = i * 2.4;
    const m = part(
      [0x78371d, 0xb3662b, 0xd08b48][i % 3],
      foodX + r * Math.cos(a),
      0.097 + 0.03 * (1 - r / 0.3),
      z + r * Math.sin(a),
    );
    m.scale.set(0.055, 0.043, 0.049);
    return m;
  });
  const treat = part(
    0xf59e42,
    3.48,
    0.058,
    2.12,
    new T.DodecahedronGeometry(0.083),
  );
  treat.scale.set(1.42, 0.68, 1);
  const pad = part(0xffa13e, -2, 0.018, 4.75);
  pad.scale.set(0.98, 0.092, 0.98);
  const post = new V(3.88, 0.49, 6.85);
  part(
    0x916046,
    post.x,
    post.y,
    post.z,
    new T.CylinderGeometry(0.19, 0.19, 0.98, 24),
  );
  for (let i = 0; i < 5; i++)
    part(
      0xffcd84,
      post.x,
      0.42 + i * 0.09,
      post.z,
      new T.TorusGeometry(0.19, 0.013, 6, 24),
    ).rotation.x = Math.PI / 2;
  world.createCollider(
    R.ColliderDesc.cylinder(0.49, 0.19),
    world.createRigidBody(
      R.RigidBodyDesc.fixed().setTranslation(post.x, post.y, post.z),
    ),
  );
  function toy(
    mat: keyof typeof materials,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    shape?: R.Shape,
  ) {
    const m = materials[mat],
      b = spawn(x, y, z, w, h, d, m.mass, c),
      collider = b.collider(0);
    if (shape) collider.setShape(shape);
    collider.setMass(m.mass);
    collider.setFriction(m.friction);
    collider.setRestitution(m.bounce);
    if (mat === "rubber") {
      collider.setRestitutionCombineRule(R.CoefficientCombineRule.Max);
      b.enableCcd(true);
    }
    return {
      b,
      mesh: props.at(-1)!.mesh as T.Mesh<
        T.BufferGeometry,
        T.MeshStandardMaterial
      >,
    };
  }
  const ball = toy(
    "rubber",
    3.94,
    0.115,
    3.82,
    0.22,
    0.22,
    0.22,
    0xe02a66,
    new R.Ball(0.11),
  );
  ball.mesh.geometry = new T.SphereGeometry(0.5, 20, 12);
  part(
    0xffdf71,
    0,
    0,
    0,
    new T.TorusGeometry(0.485, 0.043, 6, 24),
    ball.mesh,
  ).rotation.x = Math.PI / 2;
  let squash = 0;
  const boards = Array.from({length: 4}, (_, i) => {
    const board = toy(
      "wood",
      6.1,
      0.295,
      -2.22 - i * 0.37,
      0.31,
      0.58,
      0.113,
      i % 2 ? 0xca7637 : 0xe1ab66,
    );
    const chip = part(0x613a20, 0.16, 0.26, 0.51, new T.BoxGeometry(), board.mesh);
    chip.scale.set(0.5, 0.04, 0.04);
    chip.rotation.z = 0.42;
    const split = part(0x643518, -.18, .06, -.51, new T.BoxGeometry(), board.mesh);
    split.scale.set(.58,.035,.045);
    split.rotation.z=-.59;
    return { ...board, chip, split };
  });
  const can = toy(
    "tin",
    6.1,
    0.235,
    -3.8,
    0.31,
    0.46,
    0.31,
    0x93adbb,
    new R.Cylinder(0.23, 0.155),
  );
  can.mesh.geometry = new T.CylinderGeometry(0.5, 0.5, 1, 24);
  can.mesh.material.metalness = 0.42;
  can.mesh.material.roughness = 0.31;
  part(
    0x34788b,
    0,
    0.085,
    0,
    new T.CylinderGeometry(0.507, 0.507, 0.32, 24),
    can.mesh,
  );
  const dent = part(0x435967, 0, -0.21, 0.46, sphere, can.mesh);
  dent.scale.set(0.24, 0.1, 0.055);
  let action = "",
    time = 0,
    food = 3,
    sips = 6,
    full = 38,
    hydration = 44,
    carrying = false,
    wet = false,
    splash = 1,
    side = 1;
  // Register loose single-shape toys once. Keep a small sweep skin at floor contact.
  const cargo = props.flatMap(({b,mesh}) => {
    if (!b.isDynamic() || b.numColliders()!==1 || b.collider(0).mass()>.16) return [];
    const shape=b.collider(0).shape;
    if(shape instanceof R.Ball && shape.radius<=.12)
      return [{b,mesh,name:"мяч",probe:new R.Ball(shape.radius-.005) as R.Shape}];
    if(!(shape instanceof R.Cuboid)) return [];
    const {x,y,z}=shape.halfExtents;
    if(Math.max(x,y,z)>.12) return [];
    b.enableCcd(true);
    return [{b,mesh,name:"кубик",probe:new R.Cuboid(x-.005,y-.005,z-.005) as R.Shape}];
  });
  let item=cargo[0];
  const q = new T.Quaternion(),

    delta = new V(),
    mouth = new V(),
    last = new V();
  const ignore = (c: R.Collider) => c.handle !== item.b.collider(0).handle;
  function path(a: T.Vector3, b: T.Vector3) {
    q.copy(item.b.rotation());
    delta.subVectors(b, a);
    const length = delta.length();
    return (
      length < 0.001 ||
      !world.castShape(
        a,
        q,
        delta.normalize(),
        item.probe,
        length,
        true,
        undefined,
        undefined,
        col,
        undefined,
        ignore,
      )
    );
  }
  function release() {
    if (!carrying) return;
    carrying = false;
    item.b.setTranslation(last, true);
    item.b.setEnabled(true);
    item.b.setLinvel(new V(0, -0.24, 0), true);
    item.b.setAngvel(new V(), true);
  }
  function follow(jaw: T.Bone) {
    if (!carrying) return;
    mouth.set(0, -0.055, -0.155);
    jaw.localToWorld(mouth);
    // Tuck the toy towards the chest when the jaw brushes a rim.
    const chest = new V().copy(col.translation());
    for (const fraction of [0, .18, .34, .46, .63]) {
      const target = mouth.clone().lerp(chest, fraction);
      if (fraction === .63) target.y = chest.y + .33;
      if (target.distanceTo(chest) < .33) continue;
      if (path(last,target) && path(chest,target)) {
        last.copy(target);
        item.mesh.position.copy(last);
        return;
      }
    }
    if (last.distanceTo(chest) > .8) release();
    else item.mesh.position.copy(last);
  }
  function show() {
    water.visible = sips > 0;
    water.position.y = 0.067 + sips * 0.009;
    kibble.forEach((m, i) => (m.visible = i < food * 10));
  }
  let meal = false;
  function reset() {
    meal = false;
    release();
    food = 3;
    sips = 6;
    full = 38;
    hydration = 44;
    action = "";
    time = 0;
    wet = false;
    splash = 1;
    treat.visible = true;
    squash = 0;
    ball.mesh.scale.setScalar(0.22);
    boards.forEach(board => board.split.visible = board.chip.visible = false);
    dent.visible = false;
    can.mesh.scale.set(0.31, 0.46, 0.31);
    can.b.collider(0).setShape(new R.Cylinder(.23,.155));
    can.b.collider(0).setMass(materials.tin.mass);
    for (const w of waves) w.w = 0;
    immersed.clear();
    drops.forEach((m) => (m.visible = false));
    show();
  }
  const targets = [
    new V(waterX, 0.14, z),
    new V(foodX, 0.14, z),
    treat.position,
  ];
  function select(p: T.Vector3, f: T.Vector3) {
    if (carrying) return "отпустить "+item.name;
    let best=.815, chosen: typeof item | undefined;
    for(const candidate of cargo){
      if(!candidate.b.isEnabled()) continue;
      const pos=new V().copy(candidate.b.translation()), d=p.distanceTo(pos);
      if(d>=best || delta.subVectors(pos,p).dot(f)<=.14) continue;
      item=candidate;
      if(path(p,pos)){chosen=candidate;best=d;}
    }
    if(chosen){
      item=chosen;
      return "взять "+item.name;
    }
    if (p.y > 0.46) return "";
    for (const [i, v] of targets.entries()) {
      if (i === 2 && !treat.visible) continue;
      const d = delta.subVectors(v, p).setY(0),
        r = d.length();
      if (
        r < (i === 2 ? 0.23 : 0.41) ||
        r > (i === 2 ? 0.61 : 0.77) ||
        d.normalize().dot(f) < 0.91
      )
        continue;
      const hit = world.castRay(
        new R.Ray(p, d),
        r,
        true,
        undefined,
        undefined,
        col,
      );
      if (hit) continue;
      return [
        sips ? "пить" : "налить воду",
        food ? "поесть" : "насыпать корм",
        "съесть лакомство",
      ][i];
    }
    if (Math.hypot(p.x + 2, p.z - 4.75) < 0.67) return "помять подушку";
    delta.subVectors(post, p).setY(0);
    if (delta.length() < 0.65 && Math.abs(delta.dot(f)) < 0.37)
      return "потереться";
    return "";
  }
  function interact(p: T.Vector3, f: T.Vector3) {
    const name = select(p, f);
    if (!name) return false;
    if (carrying) {
      release();
      return true;
    }
    if (name.startsWith("взять ")) {
      last.copy(item.b.translation());
      item.b.setEnabled(false);
      carrying = true;
    } else if (name === "налить воду") sips = 6;
    else if (name === "насыпать корм") food = 3;
    else {
      action = name;
      time = 0;
      if (name === "потереться")
        side = Math.sign(-f.z * (post.x - p.x) + f.x * (post.z - p.z));
    }
    show();
    return true;
  }
  function pulse(p: T.Vector3, f: T.Vector3, strength = 0.32) {
    shader.uniforms.origin.value
      .set(p.x + 0.45 * f.x - waterX, z - p.z - 0.45 * f.z)
      .clampLength(0, 0.26);
    const o = shader.uniforms.origin.value;
    wave(o.x, o.y, strength);
  }
  const immersed = new Set<number>();
  let check = 0;
  function tick(
    p: T.Vector3,
    f: T.Vector3,
    dt: number,
    stable: boolean,
    paw: number,
  ) {
    if (!stable) {
      action = "";
    }
    if (action && select(p, f) !== action) action = "";
    time += dt;
    full = Math.max(0, full - dt * 0.07);
    hydration = Math.max(0, hydration - dt * 0.1);
    for (const w of waves) w.z = Math.min(2, w.z + dt);
    if (++check % 4 === 0 && sips) {
      for (const { b } of props) {
        if (!b.isEnabled() || b.isSleeping()) continue;
        const p = b.translation(),
          x = p.x - waterX,
          y = z - p.z;
        if (x * x + y * y > 0.26 || p.y > 0.48) {
          immersed.delete(b.handle);
          continue;
        }
        const hit = b.collider(0).projectPoint(water.position, true)?.point;
        if (!hit) continue;
        const dx = hit.x - waterX,
          dy = z - hit.z;
        if (dx * dx + dy * dy < 0.115 && hit.y <= water.position.y + 0.008) {
          if (!immersed.has(b.handle)) wave(dx, dy, 0.68);
          immersed.add(b.handle);
        } else immersed.delete(b.handle);
      }
    }
    splash += dt;
    const contact =
      sips > 0 &&
      p.y < 0.49 &&
      Math.hypot(p.x + 0.38 * f.x - waterX, p.z + 0.38 * f.z - z) < 0.34;
    if (contact && (!wet || (paw > 0.14 && splash > 0.32))) {
      pulse(p, f, paw > 0.14 ? 0.76 : 0.29);
      if (paw > 0.14) splash = 0;
    }
    wet = contact;
    drops.forEach((m, i) => {
      m.visible = splash < 0.26 && sips > 0;
      if (m.visible)
        m.position.set(
          waterX +
            shader.uniforms.origin.value.x +
            0.27 * splash * Math.cos(i * 2),
          water.position.y + 5 * splash * (0.26 - splash),
          z - shader.uniforms.origin.value.y + 0.27 * splash * Math.sin(i * 2),
        );
    });
    if (action === "пить" && time > 0.26 && (time - 0.26) % 0.29 < dt)
      pulse(p, f, 0.28);
    if (
      action &&
      time >=
        (action === "помять подушку" || action === "потереться" ? 3 : 1.45)
    ) {
      if (action === "пить") {
        sips--;
        hydration = Math.min(100, hydration + 18);
      }
      if (action === "поесть") {
        meal = true;
        food--;
        full = Math.min(100, full + 24);
      }
      if (action === "съесть лакомство") {
        meal = true;
        treat.visible = false;
        full = Math.min(100, full + 12);
      }
      action = "";
      show();
    }
    for (const {b, chip, split} of boards) {
      if(split.visible || b.isSleeping()) continue;
      const force=impact(b);
      if(force>materials.wood.dent) chip.visible=true;
      if(force>materials.wood.dent*1.45) split.visible=true;
    }
    squash = Math.max(0, squash - dt * 1.6);
    if (ball.b.isEnabled() && !ball.b.isSleeping() && impact(ball.b) > 1.8) squash = 0.18;
    ball.mesh.scale.set(0.22*(1+squash/2),0.22*(1-squash),0.22*(1+squash/2));
    pad.scale.y =
      action === "помять подушку" ? 0.07 + 0.02 * Math.cos(time * 16) : 0.092;
    if (
      !dent.visible &&
      !can.b.isSleeping() &&
      impact(can.b) > materials.tin.dent
    ) {
      dent.visible = true;
      can.mesh.scale.set(0.33, 0.393, 0.29);
      can.b.collider(0).setShape(new R.Cylinder(.1965,.155));
      can.b.collider(0).setMass(materials.tin.mass);
    }
  }
  reset();
  return {
    tick,
    reset,
    follow,
    ball: ball.b,
    takeMeal() {
      const done = meal;
      meal = false;
      return done;
    },
    need(p: T.Vector3, f: T.Vector3) {
      const name = select(p, f);
      return (name === "пить" && hydration < 32) ||
        (name === "поесть" && full < 32)
        ? name
        : "";
    },
    interact,
    cancel: () => {
      action = "";
    },
    get nutrition() { return Math.min(1, Math.min(full, hydration)/35); },
    get levels() { return "Сытость "+Math.round(full)+" · Вода "+Math.round(hydration); },
    get sprintFactor() {
      return .9 + .1 * Math.min(1, Math.min(full,hydration)/15);
    },
    get wetPaws() { return wet; },
    get carrying() {
      return carrying;
    },
    get busy() {
      return !!action || carrying;
    },
    get lap() {
      return action === "пить"
        ? 0.5 + 0.5 * Math.cos(((time - 0.26) * Math.PI * 2) / 0.29)
        : 0;
    },
    get eating() {
      return ["пить", "поесть", "съесть лакомство"].includes(action);
    },
    get rub() {
      return action === "потереться" ? side : 0;
    },
    get knead() {
      return action === "помять подушку";
    },
    hint(p: T.Vector3, f: T.Vector3) {
      const choice = select(p, f);
      const needs =
        Math.hypot(p.x - 2.4, p.z - z) < 1.9
          ? "Сытость " +
            Math.round(full) +
            " · Вода " +
            Math.round(hydration) +
            " · "
          : "";
      if (choice) return needs + (action ? "… " + action : "E — " + choice);
      if (needs) return needs + "Повернись к миске";
      return Math.hypot(p.x - 6.1, p.z + 2.9) < 1.8
        ? "F / G — сбей домино и банку"
        : "";
    },
  };
}
