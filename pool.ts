import { shoal } from "./shoal";
import * as T from "three";
import type R from "@dimforge/rapier3d-compat";

// The bank drops 1.2 units over the first three metres.
export function pool(scene: T.Scene) {
  const fish = shoal(scene);
  const water = new T.PlaneGeometry(6, 6, 42, 42);
  water.rotateX(-Math.PI / 2);
  const surface = new T.Mesh(water, new T.MeshPhongMaterial({
    color: 0x309eb8, specular: 0xc9faff, shininess: 42, transparent: true,
    opacity: 0.62, depthWrite: false, side: T.DoubleSide,
  }));
  surface.position.set(0, -0.065, 13);
  scene.add(surface);
  const vertices = water.getAttribute("position");
  const waves = Array.from({length: 8}, () => new T.Vector4(0,0,2,0));
  const immersed = new Set<number>();
  let cursor = 0, next = 0, inside = false;
  function pulse(x: number, z: number, strength: number) {
    fish.splash(x,z);
    waves[cursor++ % waves.length].set(x,z-13,0,strength);
  }
  function reset() {
    fish.reset();
    immersed.clear();
    waves.forEach(w => w.z = 2);
    next = cursor = 0;
    inside = false;
  }
  function tick(p: T.Vector3, speed: number, vy: number, paw: number, dt: number,
                props: { b: R.RigidBody }[]) {
    const wet = Math.abs(p.x) < 3 && p.z > 10.16 && p.z < 16 && p.y < 0.29;
    next -= dt;
    if (wet && (!inside || (next <= 0 && (speed > 0.15 || paw > 0)))) {
      pulse(p.x,p.z,Math.min(0.09,0.032 + Math.abs(vy)*0.009 + paw*0.2));
      next = 0.25;
    }
    inside = wet;
    fish.tick(p,dt,speed);
    for (const {b} of props) {
      if (!b.isEnabled() || !b.isDynamic()) continue;
      const q = b.translation();
      if (q.z < 10.16 || q.z > 16 || Math.abs(q.x) > 3 || q.y > 0.6) {
        immersed.delete(b.handle);
        continue;
      }
      const volume = b.collider(0).volume();
      const height = Math.cbrt(volume);
      const fraction = T.MathUtils.clamp(0.5 + (-0.065-q.y)/height,0,1);
      if (!fraction) { immersed.delete(b.handle); continue; }
      const v = b.linvel();
      if (!immersed.has(b.handle) && v.y < -0.35)
        pulse(q.x,q.z, Math.min(0.11, -v.y*0.025));
      immersed.add(b.handle);
      if (b.isSleeping()) continue;
      // Effective water density in playground units. Cap acceleration on hollow toys.
      const lift = Math.min(3, 21 * volume / b.mass());
      const k = b.mass()*dt*fraction;
      b.applyImpulse({x:-3*k*v.x,y:k*(14*lift-6*v.y),z:-3*k*v.z},true);
    }
    let active = false;
    for (const wave of waves) {
      if (wave.z < 1.8) active = true;
      wave.z += dt;
    }
    if (active || !cursor) {
      for (let i=0;i<vertices.count;i++) {
        let y = 0;
        for (const w of waves) {
          if (w.z >= 1.8) continue;
          const d = Math.hypot(vertices.getX(i)-w.x,vertices.getZ(i)-w.y)-w.z*1.7;
          if (Math.abs(d)<0.55) y += w.w*Math.cos(14*d)*Math.exp(-19*d*d)*(1-w.z/1.8);
        }
        vertices.setY(i,y);
      }
      vertices.needsUpdate = true;
      water.computeVertexNormals();
      if (!cursor) cursor++;
    }
    return wet;
  }
  return {tick,reset,fish};
}
