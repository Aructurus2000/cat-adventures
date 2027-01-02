import * as T from "three";
import R from "@dimforge/rapier3d-compat";

export function cleaner(scene:T.Scene, world:R.World, cat:R.Collider) {
  const V=T.Vector3, start=new V(4.65,.14,-2.22);
  const body=world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(start.x,start.y,start.z));
  const deck=world.createCollider(R.ColliderDesc.cylinder(.14,.58).setFriction(.8),body);
  const shell=new T.Mesh(new T.CylinderGeometry(.58,.58,.28,24),new T.MeshStandardMaterial({color:0x233846}));
  const lamp=new T.Mesh(new T.BoxGeometry(.09,.025,.35),new T.MeshBasicMaterial({color:0x53ffe0}));
  lamp.position.set(.42,.145,0);
  shell.add(lamp);
  scene.add(shell);
  const probe=new R.Cylinder(.118,.57), q=new T.Quaternion(), v=new V();
  let angle=0, wait=0, yielding=false, cooldown=0;
  function reset(){
    body.setTranslation(start,true);
    body.setNextKinematicTranslation(start);
    shell.position.copy(start);
    angle=wait=cooldown=0;yielding=false;
  }
  reset();
  function step(p:T.Vector3,ground:boolean,dt:number){
    const here=shell.position.copy(body.translation());
    const distance=Math.hypot(p.x-here.x,p.z-here.z);
    const riding=ground && distance<.85 &&
      world.castRay(new R.Ray(p,new V(0,-1,0)),.39,true,undefined,undefined,cat)?.collider.handle===deck.handle;
    wait=Math.max(0,wait-dt);
    cooldown=Math.max(0,cooldown-dt);
    if(distance>1.65)yielding=false;
    if(!riding && !yielding && distance<1.28 && p.y<.7){
      yielding=true;wait=.55;
      angle=Math.atan2(here.z-p.z,here.x-p.x);
    }
    v.set(Math.cos(angle),0,Math.sin(angle));
    const next=here.clone().addScaledVector(v,.66*dt);
    const hit=world.castShape(here,q,v,probe,.085,true,undefined,undefined,deck,undefined,c=>c.handle!==cat.handle);
    const obstacle=hit?.collider.parent();
    if(!wait && (hit || next.x<4.42 || next.x>8.9 || next.z< -6.2 || next.z>-.95 ||
        (!riding && p.y<.54 && Math.hypot(next.x-p.x,next.z-p.z)<Math.min(.93,distance)))){
      if(obstacle?.isDynamic() && obstacle.mass()<.45 && !cooldown){
        obstacle.applyImpulse(v.clone().multiplyScalar(obstacle.mass()*.86),true);
        cooldown=.65;
      }
      angle+=2.14;wait=.22;
    }
    shell.rotation.y=-angle;
    lamp.material.color.setHex(wait?0xffa344:0x53ffe0);
    if(wait)v.setScalar(0);
    body.setNextKinematicTranslation(wait?here:next);
    return riding?v.multiplyScalar(.66):undefined;
  }
  return {reset,step};
}
