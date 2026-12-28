import * as T from "three";
import R from "@dimforge/rapier3d-compat";

export function childEpisode(scene:T.Scene,world:R.World,col:R.Collider) {
  const V=T.Vector3, home=new V(6.5,0,4.4), source=new V(), last=new V();
  const child=new T.Group(), pos=child.position;
  scene.add(child);
  const sphere=new T.SphereGeometry(1,10,8);
  function part(color:number,x:number,y:number,z:number,w:number,h:number,d:number){
    const m=new T.Mesh(sphere,new T.MeshStandardMaterial({color}));
    m.position.set(x,y,z);m.scale.set(w,h,d);child.add(m);return m;
  }
  part(0xf19451,0,.75,0,.23,.33,.18);
  part(0xffc595,0,1.2,0,.24,.25,.23);
  part(0x562e28,0,1.35,-.045,.25,.15,.23);
  const limbs=[-1,1].map(s=>({
    eye:part(0x32203a,s*.09,1.21,.21,.026,.034,.025),
    arm:part(0xffbd90,s*.24,.71,0,.073,.26,.073),
    leg:part(0x465384,s*.108,.29,0,.099,.29,.11)
  }));
  const star=new T.Mesh(new T.OctahedronGeometry(.18),new T.MeshStandardMaterial({color:0xffda32,emissive:0x926300}));
  star.position.set(7.1,.32,4.35);scene.add(star);
  const labels={sleep:"Спит · сбей кружку со стола",wake:"Проснулся",check:"Идёт на шум",search:"Ищет кота",chase:"Догоняет · спрячься",hug:"Объятия · −5",back:"Идёт спать"};
  type State=keyof typeof labels;
  let state:State="sleep", age=0, phase=0, scan=0, points=10, visible=false;
  const trail:T.Vector3[]=[];
  let pursued=false;
  const link=document.getElementById("episode")!;
  function enter(s:State){state=s;age=scan=0;visible=false;}
  function reset(){trail.length=0;pos.copy(home);enter("sleep");points=10;star.visible=true;phase=0;}
  reset();
  function hear(p:R.Vector){
    if(state!=="sleep" || age<1 || Math.hypot(p.x-home.x,p.z-home.z)>6)return;
    pursued=false;trail.length=0;trail.push(pos.clone());
    source.set(p.x,0,p.z);enter("wake");
  }
  function available(){
    return (state==="check"||state==="search"||state==="chase") && pos.distanceTo(home)>1.2;
  }
  function clear(a:T.Vector3,b:T.Vector3){
    return !world.castRay(new R.Ray(a,b.clone().sub(a)),1,true,undefined,undefined,col);
  }
  function collect(p:T.Vector3,use=false){
    if(!star.visible || !available() || p.distanceTo(star.position)>.75 || !clear(p,star.position))return false;
    if(use){star.visible=false;points+=15;}
    return true;
  }
  const shape=new R.Capsule(.38,.19), rotation=new T.Quaternion();
  function walk(goal:T.Vector3,dt:number,speed:number){
    const dir=goal.clone().sub(pos).setY(0);
    if(dir.length()<.12)return;
    dir.normalize();
    child.rotation.y=Math.atan2(dir.x,dir.z);
    for(const angle of [0,.85,-.85]){
      const v=dir.clone().applyAxisAngle(T.Object3D.DEFAULT_UP,angle);
      const next=pos.clone().addScaledVector(v,speed*dt);
      if(next.x<3 || next.x>9 || next.z<1 || next.z>9)continue;
      if(world.castShape(pos.clone().setY(.6),rotation,v,shape,speed*dt+.015,true,undefined,undefined,col))continue;
      if(state!=="back" && trail.at(-1)!.distanceTo(next)>.22)trail.push(next.clone());
      pos.copy(next);phase+=dt*speed*6;break;
    }
  }
  function tick(p:T.Vector3,dt:number,low:boolean){
    age+=dt;scan-=dt;
    const dist=pos.distanceTo(p),hidden=low && Math.hypot(p.x-8.4,p.z-7.5)<.83 && p.y<.8;
    if(state==="wake" && age>.75)enter("check");
    if(state==="check"||state==="search"||state==="chase"){
      if(scan<=0){
        scan=.12;
        const front=(p.x-pos.x)*Math.sin(child.rotation.y)+(p.z-pos.z)*Math.cos(child.rotation.y);
        visible=!hidden && dist<(low?1.6:3.3) && (front>0 || dist<1 || state==="chase") && clear(pos.clone().setY(1.15),p);
      }
      if(state==="chase"){
        if(age>5)enter("back");
        else if(hidden || !visible)enter("search");
        else if(dist<.71 && clear(pos.clone().setY(.65),p)){points=Math.max(0,points-5);enter("hug");}
        else {last.copy(p);walk(p,dt,1.9);}
      } else if(visible && !pursued){pursued=true;last.copy(p);enter("chase");}
      else if(state==="check"){
        walk(source,dt,1.35);
        if(age>4 || pos.distanceTo(source)<.55){last.copy(source);enter("search");}
      } else if(age>4)enter("back");
      else if(age<1.2)walk(last,dt,1);
      else child.rotation.y+=dt*1.6;
    } else if(state==="hug" && age>1.1)enter("back");
    else if(state==="back"){
      while(trail.length && trail.at(-1)!.distanceTo(pos)<.14)trail.pop();
      walk(trail.at(-1) ?? home,dt,1.4);
      if(pos.distanceTo(home)<.14 || age>12)enter("sleep");
    }
    const sleeping=state==="sleep", hugging=state==="hug";
    child.scale.y=T.MathUtils.damp(child.scale.y,sleeping?.54:hugging?.68:1,7,dt);
    limbs.forEach(({leg,arm,eye},i)=>{
      eye.scale.y=sleeping?.006:.034;
      leg.rotation.x=(i?1:-1)*Math.sin(phase)*.45;
      arm.rotation.x=hugging?-1.35:-leg.rotation.x;
      arm.position.z=hugging?.21:0;
    });
    star.rotation.y+=dt*2;
    const text="Ребёнок · "+labels[state]+" · "+points+" оч."+(star.visible?(available()?" · забери звезду":""):" · ★");
    if(link.textContent!==text)link.textContent=text;
  }
  return {reset,hear,tick,collect,reward(){points+=5;}};
}
