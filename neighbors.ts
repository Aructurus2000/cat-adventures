import {shelter} from "./shelter";
import * as T from "three";
import R from "@dimforge/rapier3d-compat";

export function neighbors(scene:T.Scene, world:R.World, col:R.Collider, reward:()=>void) {
  const V=T.Vector3, ball=new T.SphereGeometry(1,10,7), cone=new T.ConeGeometry(1,1,5);
  const skin=new R.Ball(.21), q=new T.Quaternion();
  function animal(dog:boolean,x:number,z:number){
    const group=new T.Group(), home=new V(x,0,z), pos=group.position;
    scene.add(group);
    const coat=dog?0xb56532:0x454968;
    function part(color:number,x:number,y:number,z:number,w:number,h:number,d:number,g:T.BufferGeometry=ball){
      const m=new T.Mesh(g,new T.MeshStandardMaterial({color}));
      m.scale.set(w,h,d);m.position.set(x,y,z);group.add(m);return m;
    }
    const trunk=part(coat,0,.32,0,.18,.16,.33);
    const head=part(coat,0,.46,.28,.175,.16,.16);
    part(0xffe3bf,0,.415,.41,.105,.075,dog?.15:.07);
    part(0x241f2c,0,.45,dog?.54:.48,.04,.03,.03);
    const tail=part(coat,0,.46,-.36,.04,dog?.17:.245,.04);
    const ears:T.Mesh[]=[],legs:T.Mesh[]=[];
    for(const s of [-1,1]){
      part(0xffec88,s*.081,.5,.411,.025,.03,.021);
      ears.push(part(coat,s*.135,dog?.44:.62,.25,.072,dog?.14:.17,.07,dog?ball:cone));
      for(const f of [-1,1])legs.push(part(coat,s*.108,.14,f*.185,.055,.145,.055));
    }
    group.scale.setScalar(dog?1.45:1);
    let phase=0,visible=false,scan=0;
    function sees(p:T.Vector3,dt:number){
      scan-=dt;
      if(scan<=0){
        scan=.1;
        const eye=pos.clone().setY(dog?.65:.44);
        visible=!world.castRay(new R.Ray(eye,p.clone().sub(eye)),1,true,undefined,undefined,col);
      }
      return visible;
    }
    function pose(goal:T.Vector3,dt:number,speed:number,alert:boolean,friendly=false){
      const dir=goal.clone().sub(pos).setY(0);
      if(dir.lengthSq()>.001)group.rotation.y=Math.atan2(dir.x,dir.z);
      if(dir.length()>.12 && speed){
        dir.normalize();
        for(const a of [0,.88,-.88]){
          const v=dir.clone().applyAxisAngle(T.Object3D.DEFAULT_UP,a);
          const next=pos.clone().addScaledVector(v,speed*dt);
          if(next.distanceTo(home)>(dog?3.6:2.2))continue;
          if(world.castShape(pos.clone().setY(.26),q,v,skin,.25+speed*dt,true,undefined,undefined,col))continue;
          pos.copy(next);phase+=speed*dt*8;break;
        }
      }
      legs.forEach((leg,i)=>leg.rotation.x=speed?Math.sin(phase)*.5*(i===0||i===3?1:-1):0);
      ears.forEach((ear,i)=>ear.rotation.z=(i?1:-1)*(alert?1.1:.18));
      trunk.scale.y=alert?.205:.16;
      tail.rotation.x=friendly?-.1:alert?-1.35:-.6;
      tail.rotation.z=Math.sin(clock*(alert?10:3))*(alert?.35:.12);
      head.position.y=group.position===cat.pos && eating ? .31+.046*Math.sin(clock*12) : .46+(friendly?.028*Math.sin(clock*8):alert?.035:0);
    }
    return {pos,home,sees,pose,reset(){pos.copy(home);scan=phase=0;visible=false;}};
  }
  const dog=animal(true,-7,2), cat=animal(false,-3,0);
  // Keep the original ball and rescue keys so existing rewards survive updates.
  const events=["rescue","returned-ball","meal","friend","escape"] as const;
  type EventId=typeof events[number];
  const suffix=new URLSearchParams(location.search).has("test")?".test":"";
  const key=(id:EventId)=>"cat-adventures.lab."+id+".v1"+suffix;
  const done=new Set<EventId>();
  let saved=true, eating=0;
  try {for(const id of events)if(localStorage.getItem(key(id))==="yes")done.add(id)}
  catch {saved=false}
  function award(id:EventId){
    if(done.has(id))return false;
    done.add(id);reward();
    try {localStorage.setItem(key(id),"yes")}catch{saved=false}
    return true;
  }
  const rescue=shelter(scene,world,animal(false,8.07,-8.36),()=>award("rescue"));
  const border=new T.Mesh(new T.RingGeometry(2.14,2.19,48),new T.MeshBasicMaterial({color:0xffb347}));
  border.position.copy(dog.home).y=.02;border.rotation.x=-Math.PI/2;scene.add(border);
  const status=document.getElementById("neighbors")!;
  let clock=0,warning=0,chase=0,rest=0,fear=0,quiet=0,friend=false,escaped=false,teased=false;
  function reset(){
    rescue.reset();dog.reset();cat.reset();clock=warning=chase=rest=fear=quiet=0;
    eating=0;friend=done.has("returned-ball") || done.has("meal") || done.has("friend");escaped=done.has("escape");teased=false;
  }
  function tick(p:T.Vector3,dt:number,noise:number,hidden:boolean,swipe:boolean,idle:boolean,rain:boolean){
    clock+=dt;
    const range=p.distanceTo(dog.home),d=p.distanceTo(dog.pos);
    const seen=range<3.65 && !hidden && p.y<1.35 && dog.sees(p,dt);
    let message="";
    rest=Math.max(0,rest-dt);
    if(chase>0){
      chase-=dt;
      if(!seen || chase<=0){
        if(teased && !escaped && (range>=3.65 || hidden)){award("escape");escaped=true;}
        rest=4;chase=warning=0;teased=false;
      }
    } else if(seen && !rest){
      if(swipe && d<2.7)teased=true;
      warning+=dt;
      if(warning>(rain?1.1:.65) && (range<2.15 || teased || (noise>0 && d<noise)))chase=rain?2.5:4;
    } else {warning=0;teased=false;}
    if(chase>0){
      dog.pose(p,dt,d>.92?2.65:0,true);
      message="Пёс догоняет · за круг или в укрытие";
    } else if(warning){
      dog.pose(p,dt,0,true);message="Пёс насторожен · F или G подразнить";
    } else dog.pose(dog.home,dt,1.35,false);
    const dist=cat.pos.distanceTo(p);
    const close=dist<2.6 && !hidden && p.y<1 && cat.sees(p,dt);
    fear=Math.max(0,fear-dt);
    if(close && (noise>dist || swipe || (dist<.54 && !friend)) && !fear)fear=2.3;
    if(!close || fear || noise || !idle)quiet=0;
    else quiet+=dt;
    eating=Math.max(0,eating-dt);
    if(fear)eating=0;
    if(eating){
      cat.pose(p,dt,0,false,true);
      message="Кот ест · спасибо за перекус";
    } else if(fear){
      const away=cat.pos.clone().sub(p).setY(0).normalize().add(cat.pos);
      cat.pose(fear>1.75?p:away,dt,fear>1.75?0:1.45,true);
      message=fear>1.75?"Кот шипит":"Кот отходит";
    } else if(close){
      const sniff=quiet>.6 && dist<1.05;
      cat.pose(p,dt,quiet>.6 && dist>.93?.83:0,false,sniff);
      if(sniff && quiet>3 && !friend){friend=true;award("friend");}
      message=friend?"Кот узнал тебя":sniff?"Кот обнюхивает":"Кот присматривается · замри";
    } else cat.pose(cat.home,dt,rain?1.25:.7,false);
    const text=message || "Слева · пёс у дерева, кот у стены";
    if(status.textContent!==text)status.textContent=text;
  }
  function offer(p:T.Vector3,use=false){
    if(done.has("meal") || fear || p.y>.65 || p.distanceTo(cat.pos)>1.36 || !clearMouth(p))return false;
    if(use){eating=2;friend=true;award("meal");}
    return true;
  }
  const task=document.getElementById("delivery")!;
  function prompt(mouth:T.Vector3|null){
    const delivered=done.has("returned-ball");
    const ready=!delivered && !!mouth && !fear && mouth.distanceTo(cat.pos)<1 &&
      clearMouth(mouth);
    const goal=eating?"Кот ест":ready?"E · отдать коту мяч":mouth && !delivered?"Поднеси мяч к коту":
      !done.has("meal")?"Серый кот голоден · перекус в ящике у старта":delivered?"Кот сыт · мяч возвращён":"Коту нужен полосатый мяч у мисок";
    const label=goal+" · репутация "+(done.size-Number(done.has("escape")))+(saved?"":" (до выхода)");
    if(task.textContent!==label)task.textContent=label;
    return ready;
  }
  function clearMouth(m:T.Vector3){
    const dir=cat.pos.clone().setY(.28).sub(m);
    return dir.lengthSq()<.001 || !world.castRay(new R.Ray(m,dir),1,true,undefined,undefined,col);
  }
  function accept(){
    friend=true;award("returned-ball");
    prompt(null);
  }
  reset();
  return {reset,tick,prompt,accept,rescue,offer};
}
