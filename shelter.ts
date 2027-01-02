import * as T from "three";
import R from "@dimforge/rapier3d-compat";

export function shelter(scene:T.Scene, world:R.World, kitten:{
  pos:T.Vector3; reset():void;
  pose(target:T.Vector3,dt:number,speed:number,alert:boolean,friendly:boolean):void;
}, reward:()=>void){
  const x=8.6,z=-7.35,V=T.Vector3, q=new T.Quaternion();
  const cube=new T.BoxGeometry();
  function part(a:number,b:number,c:number,w:number,h:number,d:number,color:number,solid=false){
    const m=new T.Mesh(cube,new T.MeshStandardMaterial({color}));
    m.position.set(x+a,b,z+c);m.scale.set(w,h,d);scene.add(m);
    if(solid)world.createCollider(R.ColliderDesc.cuboid(w/2,h/2,d/2).setTranslation(x+a,b,z+c));
    return m;
  }
  for(const side of [-1,1])part(side*1.08,.76,-1.16,.12,1.52,2.46,0x387579,true);
  part(0,1.56,-1.16,2.28,.1,2.46,0x285459,true);
  part(0,.75,-2.34,2.04,1.5,.1,0x387579,true);
  const latch=part(0,.38,-2.22,.62,.32,.14,0xffb12c);
  const handle=part(.56,.42,.09,.36,.16,.12,0xffb12c);
  const bars=Array.from({length:9},(_,i)=>part((i-4)*.24,.75,0,.065,1.5,.1,0x25444c));
  const gate=world.createCollider(R.ColliderDesc.cuboid(1,.75,.05).setTranslation(x,.75,z));
  const opening=new R.Cuboid(.99,.72,.26), center=new V(x,.75,z);
  const exit=new V(x-.53,0,z+.95);
  const key="cat-adventures.lab.rescue.v1"+(new URLSearchParams(location.search).has("test")?".test":"");
  let known=false;
  try {known=localStorage.getItem(key)==="yes"} catch {}
  type State="locked"|"leaving"|"open"|"closing"|"inside"|"release"|"free"|"out";
  let state:State="locked", lift=0;
  function setGate(h:number){
    lift=h;
    gate.setEnabled(h<1.5);
    if(h<1.5){
      gate.setShape(new R.Cuboid(1,(1.5-h)/2,.05));
      gate.setTranslation(new V(x,.75+h/2,z));
    }
    for(const bar of bars){bar.scale.y=1.5-h;bar.position.y=.75+h/2;}
    handle.position.y=.42+h*.7;handle.visible=h<1.5;
  }
  function reset(){
    kitten.reset();state="locked";setGate(0);
    latch.material.color.setHex(0xffb12c);latch.position.z=z-2.22;
  }
  function outside(p:T.Vector3){
    return state==="locked" && p.z>z && p.y<.85 && p.distanceTo(handle.position)<.92;
  }
  function interact(p:T.Vector3){
    if(!outside(p))return false;
    state="leaving";return true;
  }
  function tick(p:T.Vector3,dt:number,f:T.Vector3,swipe:boolean){
    const inside=Math.abs(p.x-x)<1 && p.y<1.45 && p.z<z-.69 && p.z>z-2.3;
    if(state==="leaving" || state==="release"){
      if(lift<1.5)setGate(Math.min(1.5,lift+dt*2.6));
      if(state==="release" && lift===1.5)state="free";
    }
    const walking=state==="leaving" && lift>1 && kitten.pos.distanceTo(p)>.55;
    kitten.pose(walking?exit:p,dt,walking?1.32:0,state==="locked",known);
    if(state==="leaving" && kitten.pos.z>z+.65){
      state="open";
      if(!known){
        known=true;reward();
        try{localStorage.setItem(key,"yes")}catch{}
      }
    }
    if(state==="open" && inside)state="closing";
    if(state==="closing"){
      if(!inside || world.intersectionWithShape(center,q,opening,undefined,undefined,gate)){
        state="release";
      }else{
        setGate(Math.max(0,lift-3*dt));
        if(!lift)state="inside";
      }
    }
    if(state==="inside" && swipe && inside && f.z<-.45 &&
       p.clone().addScaledVector(f,.52).distanceTo(latch.position)<.46){
      latch.position.z-=.06;latch.material.color.setHex(0x72ffa7);state="release";
    }
    if(state==="free" && p.z>z+.35)state="out";
  }
  function hint(p:T.Vector3){
    if(p.distanceTo(center)>3.3 || p.y>1.5)return "";
    switch(state){
      case "locked":return outside(p)?"E · поднять решётку":"Помоги коту · подойди к жёлтой ручке";
      case "leaving":return "Освободи проход слева";
      case "open":return "Кот спасён · репутация +1 · внутри дверь захлопнется";
      case "closing":case "inside":return "F / G · ударь по жёлтой кнопке на дальней стене";
      case "release":case "free":return "Решётка открыта · выходи";
      case "out":return "Ты выбрался!";
    }
  }
  return {tick,reset,interact,hint};
}
