import * as T from "three";
import type R from "@dimforge/rapier3d-compat";

const V = T.Vector3;

// World-space backing shared by the rail, collision surface and fabric grid.
export const sheet = { x:-8.8, z:7.45, top:1.81, width:1.6, height:1.6, rail:.08 };
const left=sheet.x-sheet.width/2, spacing=sheet.width/6;

// Position Verlet with fixed top anchors and three short constraint passes.
export function windLab(scene: T.Scene, toy: R.RigidBody) {
  const rope = new T.BufferGeometry().setFromPoints(Array.from({length: 11}, () => new V()));
  const line = new T.Line(rope,new T.LineBasicMaterial({color:0x342634}));
  line.frustumCulled = false;
  scene.add(line);
  const cloth = new T.PlaneGeometry(sheet.width,sheet.height,6,6);
  const flag = new T.Mesh(cloth,new T.MeshStandardMaterial({color:0xe36a50,side:T.DoubleSide}));
  flag.frustumCulled = false;
  scene.add(flag);
  const rotor = new T.Group();
  rotor.position.set(-8,0.78,9.05);
  scene.add(rotor);
  const blade = new T.BoxGeometry(1.16,0.12,0.04);
  const mat = new T.MeshStandardMaterial({color:0x7debdc});
  for(let i=0;i<3;i++) {
    const m = new T.Mesh(blade,mat);
    m.rotation.z = i*Math.PI/3;
    rotor.add(m);
  }
  const threads = new T.Group();
  scene.add(threads);
  const streak = new T.BoxGeometry(0.012,0.012,0.32);
  for(let i=0;i<12;i++) {
    const m = new T.Mesh(streak,mat);
    m.position.set(-8+0.49*Math.sin(i*13),0.64+0.46*Math.cos(i*4),9);
    threads.add(m);
  }
  const delta = new V(), tip = new V(), push = new V();
  function lattice(geo:T.BufferGeometry, cols:number) {
    const points=Array.from({length:geo.attributes.position.count},(_,i)=>cols===1
      ? new V(2.4,1.64-i*0.12,5.6)
      : new V(left+i%7*spacing,sheet.top-Math.floor(i/7)*sheet.height/6,sheet.z));
    const old=points.map(p=>p.clone()), initial=points.map(p=>p.clone());
    const end=cols===1 ? points.length-1 : points.length;
    function link(i:number,j:number) {
      const d=delta.subVectors(points[i],points[j]);
      const len=d.length()||1;
      const fixed=j<cols || j===end;
      d.multiplyScalar((1-(cols===1 ? 0.123 : spacing)/len)*(fixed?1:0.5));
      points[i].sub(d);
      if(!fixed) points[j].add(d);
    }
    return {
      points,
      touches(at:T.Vector3){return points.slice(2,end).some(p=>p.distanceToSquared(at)<0.024);},
      reset(){points.forEach((p,i)=>old[i].copy(p.copy(initial[i])));},
      tick(cat:T.Vector3, air:number, dt:number) {
        if(cols===1) points[end].copy(toy.translation());
        for(let i=cols;i<end;i++) {
          const p=points[i];
          delta.subVectors(p,old[i]).multiplyScalar(0.96);
          old[i].copy(p);
          p.add(delta);
          p.y-=12*dt*dt;
          p.z-=air*dt*dt;
        }
        for(let n=0;n<3;n++) for(let i=cols;i<end;i++) {
          link(i,i-cols);
          if(i%cols) link(i,i-1);
          if(i+1===end && cols===1) link(i,end);
          const d=delta.subVectors(points[i],cat);
          if(d.lengthSq()<0.15) points[i].copy(cat).add(d.setLength(0.39));
        }
        // The tensioned backing limits travel normal to the rail.
        if(cols>1) for(let i=cols;i<end;i++){
          const p=points[i];
          // A tensioned panel flexes in depth, preserving the paw sampling grid.
          p.x=initial[i].x;
          p.y=initial[i].y;
          p.z=T.MathUtils.clamp(p.z,sheet.z-.045,sheet.z+.045);
        }
        geo.setFromPoints(points);
        if(cols>1) geo.computeVertexNormals();
      }
    };
  }
  const cord=lattice(rope,1), curtain=lattice(cloth,7);
  let time=0;
  return {
    // Interpolate between cloth nodes and transfer stance pressure back to the fabric.
    paw(at:T.Vector3, inward:T.Vector3, load:number) {
      const x=T.MathUtils.clamp((at.x-left)/spacing,0,5.999);
      const y=T.MathUtils.clamp((sheet.top-at.y)*6/sheet.height,0,5.999);
      let depth=0;
      for(let j=0;j<2;j++) for(let i=0;i<2;i++) {
        const row=Math.floor(y)+j;
        const point=curtain.points[row*7+Math.floor(x)+i];
        const weight=(1-Math.abs(x-Math.floor(x)-i))*(1-Math.abs(y-row));
        depth+=point.z*weight;
        if(row && load>0) {

          point.z=T.MathUtils.clamp(point.z+weight*load*inward.z*.006,sheet.z-.045,sheet.z+.045);
        }
      }
      at.z=depth-inward.z*.025;
    },
    reset(){cord.reset();curtain.reset();time=0;},
    step(p:T.Vector3,dt:number,props:{b:R.RigidBody}[],swat:boolean,f:T.Vector3) {
      time+=dt;
      rotor.rotation.z=time*12;
      const air=10+4*Math.sin(time*4);
      threads.children.forEach((m,i)=>m.position.z=8.85-(time*3+i*0.33)%3.9);
      for(const {b} of props) {
        if(!b.isEnabled() || !b.isDynamic() || b.mass()>0.42) continue;
        const q=b.translation();
        if(q.z<5 || q.z>9 || Math.abs(q.x+8)>0.67 || q.y>1.36) continue;
        b.applyImpulse(push.set(0,0,-dt*0.21*air*(q.z-5)/4),true);
      }
      if(swat) {
        tip.copy(p).addScaledVector(f,0.49);
        tip.y+=0.31;
        if(cord.touches(tip) && tip.distanceTo(delta.copy(toy.translation()))>0.33)
          toy.applyImpulse(push.copy(f).multiplyScalar(0.38),true);
      }
      cord.tick(p,0,dt);
      curtain.tick(p,air,dt);
    }
  };
}
