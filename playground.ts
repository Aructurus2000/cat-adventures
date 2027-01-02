import {neighbors} from "./neighbors";
import {childEpisode} from "./child";
import { care } from "./care";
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
  props: { mesh: T.Object3D; b: R.RigidBody }[],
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
  let mintReady = 0;
  const mint = new T.Group();
  mint.position.set(0, 0, 7.2);
  scene.add(mint);
  for (let i = 0; i < 7; i++) {
    const a = i * 2 * Math.PI / 7;
    const leaf = piece(mint, i % 2 ? 0x71ce59 : 0x38975d,
      Math.sin(a) * 0.14, 0.066, Math.cos(a) * 0.14, 0.16, 0.09, 0.34);
    leaf.rotation.set(-0.32, a, 0, "YXZ");
  }
  const byMint = (p: R.Vector) => near(p, mint.position.x, mint.position.z, 0.55);
  const curious = (p: R.Vector) => t >= mintReady && byMint(p) &&
    caught < 0 && aimed < 0 && !station.carrying && !station.busy;
  const warm = (p: R.Vector) => near(p, -2, 4.75, 0.69) ||
    (glow.visible && near(p, glow.position.x, glow.position.z, 0.81));
  piece(scene, 0xff953a, -2, 0.016, 4.75, 2, 0.042, 2);
  const ring = piece(
    scene,
    0xffdb67,
    -2,
    0.04,
    4.75,
    1,
    1,
    1,
    new T.TorusGeometry(0.84, 0.04, 6, 28),
  );
  const glow = new T.Mesh(new T.CircleGeometry(0.84, 32),
    new T.MeshBasicMaterial({ color: 0xffdf82, transparent: true, opacity: 0.36, depthWrite: false }));
  glow.rotation.x = ring.rotation.x = Math.PI / 2;
  scene.add(glow);
  const station = care(scene, world, col, prop, props, impact);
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
    turn = 0;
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
  const frog = new T.Group(),
    fly = new T.Group();
  scene.add(frog, fly);
  piece(frog, 0x77bc42, 0, 0, 0, 0.28, 0.19, 0.31);
  piece(fly, 0x332654, 0, 0, 0, 0.04, 0.048, 0.21);
  const wings = [-1, 1].map((s) => {
    piece(frog, 0xaeec60, s * 0.097, 0.07, -0.088, 0.11, 0.11, 0.12);
    piece(frog, 0x1b2729, s * 0.097, 0.079, -0.136, 0.056, 0.063, 0.043);
    piece(frog, 0x539642, s * 0.124, -0.042, 0.066, 0.1, 0.1, 0.23);
    const wing = new T.Group();
    fly.add(wing);
    piece(wing, 0xf39222, s * 0.106, 0, -0.04, 0.22, 0.027, 0.22);
    piece(wing, 0x7f51af, s * 0.087, 0, 0.07, 0.165, 0.028, 0.14);
    return wing;
  });
  // A low refuge with an open entrance on the south side.
  for (const s of [-1, 1])
    block(2.8 + s * 0.4, 0.22, -8, 0.09, 0.44, 1.15, 0x8c603e);
  block(2.8, 0.46, -8, 0.9, 0.09, 1.15, 0xb58d62);
  const entrance = new V(2.8,.116,-7.23);
  const refuge = new V(2.8, 0.116, -8.1);
  const animals = [mouse, frog, fly],
    names = ["мышка", "лягушка", "бабочка"];
  const delta = new V(),
    next = new V(),
    hopFrom = new V(),
    hopTo = new V();
  const flowers = [
    new V(8.4, 0.19, 7.5),
    new V(8.4, 0.12, 5.35),
    new V(6.75, 0.12, 6.1),
  ];
  let perch = 0,
    flight = 0,
    hop = 0,
    wait = 0,
    rest = 0,
    freeze = 0,
    shelter = 0,
    escape = 0;
  let caught = -1,
    aimed = -1,
    wind = 0,
    hidden = false;
  const placed = new V(),
    reactFrom = new V(),
    flightFrom = new V(),
    across = new V();
  let autoAt = Infinity,
    beat = 0,
    swatSide = 1,
    swatAt = -10,
    pinUntil = 0,
    cooldown = 0,
    runUntil = 0;
  function open(a: T.Vector3, b: T.Vector3) {
    const d = delta.subVectors(b, a).length();
    return d < 0.0001 || clear(a, delta.normalize(), d);
  }
  function moveSmall(a: T.Vector3, b: T.Vector3) {
    if (!open(a, b)) return false;
    a.copy(b);
    return true;
  }
  // Keep each bird on a separate circuit between forage, perch and roost.
  const birds = [-1,1].map((side,i)=>{
    const node=new T.Group();
    scene.add(node);
    const plumage=i?0x436585:0x634231;
    piece(node,plumage,0,0,0,.23,.23,.37);
    const head=piece(node,plumage,0,.12,.12,.18,.18,.18);
    piece(node,0xffb32d,0,.11,.23,.065,.055,.12);
    const wings=[-1,1].map(sign=>{
      piece(node,0x12131c,.071*sign,.145,.16,.034,.034,.034);
      const root=new T.Group();
      node.add(root);
      piece(root,0x293347,.155*sign,0,0,.31,.055,.17);
      return root;
    });
    const index=animals.push(node)-1;
    names.push("птица");
    const stops=[new V(2*side,.13,-6.5),
      i ? new V(3,1.102,-4) : new V(-5,.73,-4),
      new V(1.96*side,.13,9.84),new V(3.1*side,1.63,13)];
    const start=new V(),candidate=new V(),last=new V();
    let dest=0,u=1,delay=0,alarm=0,sense=0,seen=false;
    function resetBird(){
      dest=i; u=1; delay=7+i; alarm=sense=0; seen=false;
      node.position.copy(stops[dest]);
      node.rotation.y=Math.PI;
    }
    function arc(out:T.Vector3,goal:T.Vector3,f:number){
      out.lerpVectors(start,goal,f*f*(3-2*f));
      out.y+=Math.min(6,1.7+start.distanceTo(goal)*.31)*Math.sin(Math.PI*f);
    }
    function launch(){
      start.copy(node.position);
      for(let j=1;j<=stops.length;j++){
        const k=(dest+j)%stops.length, goal=stops[k];
        if(goal.distanceTo(start)<.6 || (night() && goal.y<.5)) continue;
        last.copy(start);
        let free=true;
        for(let n=1;n<=18;n++){
          arc(candidate,goal,n/18);
          if(!open(last,candidate)){free=false;break;}
          last.copy(candidate);
        }
        if(!free) continue;
        dest=k; u=alarm=0;
        node.rotation.y=Math.atan2(goal.x-start.x,goal.z-start.z);
        return;
      }
      delay=.7; alarm=0;
    }
    function flyBird(p:T.Vector3,dt:number,noisy:boolean){
      const a=node.position, d=a.distanceTo(p);
      if(caught===index){
        wings.forEach((wing,j)=>wing.rotation.z=(j?1:-1)*(.32+.23*Math.sin(29*t)));
        return;
      }
      if(u===1){
        if(t>=sense){
          sense=t+.1;
          seen=d<3.6 && open(a,p);
        }
        const heard=noisy && a.distanceTo(sound)<(seen?3.35:1.45);
        const wary=heard || (seen && d<(hidden ? .45 : p.y<.29 ? .78 : 1.88));
        if(!alarm && (wary || aimed===index))
          alarm=t+(heard ? .08 : aimed===index && hidden ? .48 : .26);
        delay-=dt*(night() ? .08 : rainy ? .45 : 1);
        if(alarm && t<alarm && a.y<.2){
          candidate.subVectors(a,p).setY(0).normalize().multiplyScalar(dt*1.06).add(a);
          if(candidate.z<9.85 && Math.abs(candidate.x)<2.78 && moveSmall(a,candidate))
            node.rotation.y=Math.atan2(a.x-p.x,a.z-p.z);
        }
        if(alarm ? t>=alarm : delay<=0 || (night() && a.y<.5)) launch();
      }
      if(u<1){
        u=Math.min(1,u+dt*5/Math.max(5,start.distanceTo(stops[dest])));
        arc(candidate,stops[dest],u);
        if(!moveSmall(a,candidate)){ u=.001; launch(); return; }
        if(u===1) delay=5+i;
      }
      head.position.y=alarm?.18:.12-(u===1?.06*Math.max(0,Math.sin(t*5)):0);
      wings.forEach((wing,j)=>wing.rotation.z=(j?1:-1)*(u===1?-.29:Math.sin(24*t)*.98));
    }
    return {resetBird,flyBird,launch,landed:()=>u===1};
  });
  let rainy=false;
  function night(){return daylight<.2;}
  let daylight=1;
  let listenAt = 0, startledUntil = 0, mouseAlert = 0;
  const sound = new T.Vector3();
  function listen(p: T.Vector3, radius: number) {
    if (radius > 0) {
      sound.copy(p);
      startledUntil = t + .28;
    }
    if (t < listenAt) return;
    listenAt = t + .1;
    // Cover blocks sight and muffles footsteps. A nearby paw is still audible.
    const heard = (a: T.Vector3) => t < startledUntil &&
      a.distanceTo(sound) < (radius || 2.85) * (open(a,sound) ? 1 : .44);
    if (!held && heard(mouse.position) && t > mouseAlert + .5) {
      mouseAlert = t + .7;
      freeze = mouseAlert + .31;
    }
    if (caught !== 1 && !hop && heard(frog.position)) wait = Math.min(wait,.09);
    if (caught !== 2 && !flight && (heard(fly.position) ||
        (!hidden && fly.position.distanceTo(p)<1.05 && open(fly.position,p)))) rest=0;
  }
  function wildlife(p: T.Vector3, dt: number) {
    const a = frog.position;
    wait -= dt;
    if (caught !== 1) {
      if (hop > 0) {
        hop = Math.min(1, hop + dt / 0.46);
        next.lerpVectors(hopFrom, hopTo, hop);
        next.y += 1.28 * hop * (1 - hop);
        if (!moveSmall(a, next) || hop === 1) {
          hop = 0;
          wait = rainy ? .54 : .85;
        }
      } else if (a.y > 0.112) {
        moveSmall(a, next.copy(a).setY(Math.max(0.112, a.y - dt * 2)));
      } else if (wait <= 0) {
        const danger = (t < startledUntil && a.distanceTo(sound)<3.3) || (!hidden && a.distanceTo(p) < 1.42 && open(a, p));
        const theta = danger ? Math.atan2(a.x - p.x, a.z - p.z) : t * 2;
        hopFrom.copy(a);
        // Prefer a landing screened by actual geometry over a blocked straight hop.
        let score=-Infinity;
        for(const offset of [0,.85,-.85,1.65,-1.65]){
          const angle=theta+offset;
          next.set(T.MathUtils.clamp(a.x+Math.sin(angle)*.86,.55,2.9),.112,
            T.MathUtils.clamp(a.z+Math.cos(angle)*.86,2.85,4.45));
          if(a.distanceTo(next)<.24 || !open(a,next)) continue;
          const value=danger ? next.distanceTo(p)+(open(next,p)?0:.8) : 1;
          if(value>score){score=value;hopTo.copy(next);}
          if(!danger) break;
        }
        if (score>-Infinity) {
          hop = 0.001;
          frog.rotation.y = Math.atan2(a.x-hopTo.x,a.z-hopTo.z);
        } else wait = 0.42;
      }
      frog.scale.y = hop ? 1.14 : wait < 0.22 ? 0.74 : 1;
    }
    if (caught !== 2) {
      rest -= dt;
      if (rest <= 0) {
        flight = Math.min(1, flight + dt * 0.4);
        const goal = (perch + 1) % flowers.length;
        if (flight <= dt * 0.4) flightFrom.copy(fly.position);
        next.lerpVectors(flightFrom, flowers[goal], flight);
        next.y += 1.23 * Math.sin(Math.PI * flight);
        if (moveSmall(fly.position, next)) {
          if (flight === 1) {
            flight = 0;
            perch = goal;
            rest = 2.7;
          }
        } else {
          flight = Math.max(0, flight - dt * 0.4);
          rest = 0.15;
        }
      }
    }
    wings.forEach(
      (wing, i) =>
        (wing.rotation.z =
          (i ? 1 : -1) *
          (0.68 + Math.sin(t * (flight ? 31 : 4)) * (flight ? 0.64 : 0.21))),
    );
  }
  function reachable(p: T.Vector3, i: number, r: number) {
    const a = animals[i].position;
    return (
      a.distanceTo(p) < r &&
      a.y < p.y + 0.3 &&
      (i < 3 || birds[i-3].landed()) &&
      (i !== 1 || !hop) &&
      (i !== 2 || !flight) &&
      open(p, a)
    );
  }
  function nearby(p: T.Vector3) {
    if (t < cooldown) return -1;
    return animals.findIndex((_, i) => reachable(p, i, hidden ? 1.28 : 0.83));
  }
  function release() {
    if (caught === 0) {
      turn += Math.PI;
      runUntil = t + 0.38;
      freeze = t + 0.95;
      shelter = 0;
    }
    if (caught === 1) { hop = 0; wait = 0; }
    if (caught === 2) { flight = 0; rest = 0.05; }
    if (caught >= 3) birds[caught-3].launch();
    if (caught >= 0) cooldown = t + 0.32;
    autoAt = Infinity;
    swatAt = -10;
    caught = aimed = -1;
    wind = 0;

    held = false;
  }
  function capture(i: number) {
    caught = i;
    held = i === 0;
    escape = t + 3.6;
    pinUntil = t + 0.38;
    autoAt = t + 0.98;
    beat = 0;
    placed.copy(animals[i].position);
    aimed = -1;
    wind = 0;
  }
  // Keep the play area local. Every small displacement is swept against the scene.
  function play(p: T.Vector3, f: T.Vector3, side: number) {
    if (caught < 0) {
      if (side || t < cooldown || station.carrying) return false;
      const i = animals.findIndex((_, j) => reachable(p, j, 0.59));
      if (i < 0) return false;
      capture(i);
    }
    if (!reachable(p, caught, 0.82)) return false;
    if (t - swatAt < 0.42) return true;
    const a = animals[caught].position;
    f.subVectors(a, p).setY(0).normalize();
    if (!side) {
      pinUntil = Math.min(escape, t + 0.72);
      return true;
    }
    swatSide = side;
    across.set(-f.z, 0, f.x).multiplyScalar(-side);
    reactFrom.copy(a);
    swatAt = t;
    pinUntil = 0;
    return true;
  }
  function playTick(p: T.Vector3, f: T.Vector3, dt: number, idle: boolean) {
    if (caught < 0) return;
    if (t > escape || !reachable(p, caught, 0.85)) {
      release();
      return;
    }
    if (idle && t >= autoAt) {
      if (beat === 2) {
        release();
        return;
      }
      play(p, f, beat++ === 0 ? -1 : 1);
      autoAt = t + 0.78;
    }
    const a = animals[caught].position;
    const u = (t - swatAt) / 0.42;
    if (u < 1) {
      const arc = Math.sin(Math.PI * u);
      next
        .copy(reactFrom)
        .addScaledVector(
          across,
          (caught === 0 ? 0.25 : 0.15) * Math.min(1, u * 2),
        );
      if (caught >= 3) next.y += .16 * arc;
      if (caught === 1) next.y += 0.245 * arc;
      if (caught === 2) {
        next.y += 0.29 * arc;
        next.addScaledVector(f, 0.13 * Math.sin(2 * Math.PI * u));
      }
      if (caught === 0 && u > 0.52) return;
      if (!moveSmall(a, next)) release();
    } else {
      next.copy(p).addScaledVector(f, 0.45).setY(placed.y);
      if (next.distanceTo(placed) > 0.34) {
        release();
        return;
      }
      next.lerpVectors(a, next, Math.min(1, dt * 10));
      if (!moveSmall(a, next)) release();
    }
  }
  function catchable(p: T.Vector3) {
    return t >= cooldown && caught < 0 && aimed < 0 && reachable(p, 0, 0.68);
  }
  function hunt(p: T.Vector3, f: T.Vector3) {
    if (station.carrying) return false;
    if (caught >= 0) {
      release();
      return true;
    }
    const i = nearby(p);
    if (i < 0) return false;
    aimed = i;
    // A quiet ambush buys a short head start before prey can bolt.
    wind = hidden ? 0.36 : 0.39;
    if (hidden && i===0) freeze=t+.24;
    if (hidden && i===1) wait=Math.max(wait,.24);
    f.subVectors(animals[i].position, p).setY(0).normalize();
    return true;
  }
  function interact(p: T.Vector3, f: T.Vector3) {
    if(station.heldBall){
      const deliver=social.prompt(station.heldBall);
      const released=station.interact(p,f);
      if(deliver && released) social.accept();
      return released;
    }
    return (!station.carrying && social.rescue.interact(p)) || hunt(p, f) || station.interact(p, f);
  }
  function pounce(p: T.Vector3, f: T.Vector3, v: T.Vector3, dt: number) {
    if (aimed < 0) return;
    const a = animals[aimed].position;
    wind -= dt;
    if ((aimed>=3 && !birds[aimed-3].landed()) || !open(p, a) || p.distanceTo(a) > 1.55) {
      aimed = -1;
      wind = 0;
      return;
    }
    f.subVectors(a, p).setY(0).normalize();
    v.setScalar(0);
    if (wind < 0.23 && p.distanceTo(a) > 0.48) {
      const lead = aimed===0 ? .13 : aimed===1 && hop ? .11 : 0;
      next.copy(a);
      if (aimed===0 && t>=freeze) next.addScaledVector(dir,lead);
      if (aimed===1 && hop) next.lerp(hopTo,lead);
      v.subVectors(next,p).setY(0).normalize().multiplyScalar(3.55);
    }
    if (wind <= 0) {
      if (reachable(p, aimed, 0.64)) capture(aimed);
      else {
        aimed = -1;
        wind = 0;
      }
    }
  }
  function chase(p: T.Vector3, dt: number) {
    const a = mouse.position;
    if (held) {
      mouse.scale.setScalar(0.78);
      tail.rotation.y = 0.5 * Math.sin(14 * t);

      return;
    }
    mouse.scale.setScalar(1);
    const flee = t < mouseAlert || (a.distanceTo(p) < (hidden ? 0.48 : 2.4) && open(a, p));
    if (shelter > t && p.distanceTo(a)>.72) {
      mouse.rotation.y += dt * 2;
      return;
    }
    if (t >= mouseAlert && t >= runUntil && t < freeze && (!flee || t < runUntil + 0.57 || (mouseAlert > 0 && t < mouseAlert + .31))) {
      mouse.rotation.y += dt * Math.sin(t * 6);
      return;
    }
    if (!night() && !flee && Math.sin(t * 1.42) > 0.998) freeze = t + 0.72;
    if ((flee || rainy) && p.distanceTo(a)>.72 && a.distanceTo(refuge) < 0.22) {
      shelter = t + 1.5;
      return;
    }
    if (flee || t < runUntil) turn = Math.atan2(p.x - a.x, p.z - a.z);
    if (
      (flee || rainy) &&
      a.distanceTo(refuge) < 3.6 &&
      open(a, refuge) &&
      p.distanceTo(refuge) > a.distanceTo(refuge)
    )
      turn = Math.atan2(a.x - refuge.x, a.z - refuge.z);
    else if ((flee || rainy) && a.distanceTo(entrance)<3.3 &&
             a.distanceTo(entrance)>.1 && open(a,entrance) && p.distanceTo(entrance)>1)
      turn=Math.atan2(a.x-entrance.x,a.z-entrance.z);
    else if (!flee) turn += dt * 1.5 * Math.sin(2 * t);
    const step = dt * (flee || t < runUntil ? 1.63 : night() ? .94 : .55);
    for (const angle of [turn, turn + 1.3, turn - 1.3, turn + Math.PI]) {
      dir.set(-Math.sin(angle), 0, -Math.cos(angle));
      if (
        Math.abs(a.x + dir.x * step) > 4.3 ||
        Math.abs(a.z + dir.z * step + 7.3) > 1.55 ||
        !clear(a, dir, 0.14 + step)
      )
        continue;
      a.addScaledVector(dir, step);
      turn = angle;
      const diff = turn - mouse.rotation.y;
      mouse.rotation.y +=
        Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-13 * dt));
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
      new T.TetrahedronGeometry(1.05),
    ),
  );
  let life = 0, fallSpeed = 0;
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
  const child=childEpisode(scene,world,col);
  const social=neighbors(scene,world,col,child.reward);
  function reset() {
    child.reset();
    social.reset();
    mintReady = 0;
    listenAt = startledUntil = mouseAlert = 0;
    station.reset();
    release();
    daylight=1;
    birds.forEach(b=>b.resetBird());
    cooldown = runUntil = pinUntil = beat = 0;
    perch = flight = hop = freeze = shelter = 0;
    wait = 1.8;
    rest = 3;
    hidden = false;
    frog.position.set(1.5, 0.112, 3.32);
    fly.position.copy(flowers[0]);
    held = false;
    t = turn = life = 0;
    mouse.position.set(0, 0.116, -6.5);
    mouse.scale.setScalar(1);
    fallSpeed = 0;
    cup.setEnabled(true);
    ceramic.visible = true;
    card.scale.copy(original);
    carton.collider(0).setShape(new R.Cuboid(.21,.215,.215));
    carton.collider(0).setMass(.48);
    crease.visible = false;
    for (const m of bits) m.visible = false;
  }
  reset();
  function tick(
    p: T.Vector3,
    dt: number,
    still: boolean,
    noise: number,
    f: T.Vector3,
    idle: boolean,
    swipe=false,rain=false,
  ) {
    social.rescue.tick(p,dt,f,swipe);
    social.tick(p,dt,noise,still && (near(p,8.4,7.5,.59) || (Math.abs(p.x+5)<.5 && Math.abs(p.z-6.9)<1.5)),swipe,idle || still,rain);
    t += dt;
    hidden = still;
    social.prompt(station.heldBall);
    listen(p,noise);
    for(const bird of birds) bird.flyBird(p,dt,t<startledUntil);
    playTick(p, f, dt, idle);
    chase(p, dt);
    wildlife(p, dt);
    const descent = ceramic.visible ? -cup.linvel().y : 0;
    const contact = ceramic.visible && !cup.isSleeping() ? impact(cup) : 0;
    if (contact > 1.75 || (fallSpeed > 1.65 && descent < fallSpeed-.4)) {
      origin.copy(cup.translation());
      child.hear(origin);
      cup.setEnabled(false);
      ceramic.visible = false;
      life = 9;
    }
    fallSpeed = descent;
    if (!crease.visible && !carton.isSleeping() && impact(carton) > 1.9) {
      child.hear(carton.translation());
      crease.visible = true;
      card.scale.set(0.45, 0.34, 0.43);
      carton.collider(0).setShape(new R.Cuboid(.225,.17,.215));
      carton.collider(0).setMass(.48);
      crease.rotation.z = 0.56;
    }
    if (life > 0) {
      life = Math.max(0, life - dt);
      bits.forEach((m, i) => {
        m.visible = life > 0;
        const u = Math.min(0.63, 9 - life),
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
    curious,
    smell() { mintReady = t + 75; },
    sunshine(rain: boolean) {
      rainy=rain;
      daylight=T.MathUtils.smoothstep(Math.cos(t*Math.PI/90),-.52,.6);
      glow.visible = ring.visible = !rain && daylight>.25;
      glow.position.set(-2 + 0.54 * Math.sin(t * 0.13), 0.045, 4.75 + 2.45 * Math.sin(t * 0.078));
      ring.position.copy(glow.position);
      return daylight;
    },
    child,
    sheltered: (p: R.Vector) => near(p, 8.4, 7.5, 0.59),
    interact,
    offer:social.offer,
    station,
    impact,
    shards: () => bits.filter(m=>m.visible).length,
    mouse: mouse.position,
    mouseHeld: () => held,
    catchMouse(p: T.Vector3) {
      if (!catchable(p)) return false;
      capture(0);
      return true;
    },
    freeMouse() {
      if (held) release();
    },
    hunt,
    get handlingPrey(){return caught>=0 || aimed>=0;},
    play,
    get swatSide() {
      return swatSide;
    },
    get swat() {
      return Math.max(0, 1 - Math.abs(t - swatAt - 0.12) / 0.16);
    },
    pounce,
    get reach() {
      return caught >= 0
        ? t < pinUntil
          ? 1
          : 0.25
        : aimed >= 0
          ? Math.max(0, 1 - wind / 0.21)
          : 0;
    },
    get ready() {
      return aimed >= 0 && wind > 0.21 ? 1 : 0;
    },
    cancel() {
      autoAt = Infinity;
      station.cancel();
      aimed = -1;
      wind = 0;
    },
    hint(p: T.Vector3, f: T.Vector3) {
      const rescueHint=social.rescue.hint(p);
      if(rescueHint && !station.carrying)return rescueHint;
      if (station.carrying) return station.hint(p, f);
      if (caught >= 0)
        return names[caught] + " · F/G лапы · H придержать · E отпустить";
      if (aimed >= 0) return "Бросок";
      const i = nearby(p);
      if (i >= 0)
        return names[i] + (hidden ? " · E из засады" : " · E поймать");
      if (birds.some((bird,i)=>bird.landed() && animals[i+3].position.distanceTo(p)<2.5 && open(p,animals[i+3].position))) return "Птица · C подкрасться · замри перед броском";
      if (byMint(p)) return t < mintReady ? "Мята · интерес угас" : "Мята · замри на 3 секунды";
      const help = station.hint(p, f);
      if (help) return help;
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
