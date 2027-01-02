import * as T from "three";
import type { progress } from "./progress";

export const meals = () => ({full:38, hydration:44});
export type Meals = ReturnType<typeof meals>;
export function digest(m: Meals, dt:number) {
  m.full=Math.max(0,m.full-dt*.07);
  m.hydration=Math.max(0,m.hydration-dt*.1);
}
export function feed(m: Meals, water:boolean, amount:number) {
  const key=water?"hydration":"full";
  m[key]=Math.min(100,m[key]+amount);
}
export const nutrition=(m:Meals)=>Math.min(1,Math.min(m.full,m.hydration)/35);
export const sprint=(m:Meals)=>.9+.1*Math.min(1,Math.min(m.full,m.hydration)/15);
export const levels=(m:Meals)=>"Сытость "+Math.round(m.full)+" · Вода "+Math.round(m.hydration);

const names=["ключ","пуговица","бубенчик","перекус"];
const grams=[40,15,25,15];
const mass=(ids:number[])=>ids.reduce((sum,i)=>sum+grams[i],0);
const fits=(ids:number[])=>ids.length<=2 && mass(ids)<=60;
export const emptyPack=()=>({equipped:false,opened:false,eaten:false,bag:[] as number[],cache:-1,soil:-1});
type Pack=ReturnType<typeof emptyPack>;
export function validPack(p:Pack, legacy=false) {
  if (!Array.isArray(p?.bag)) return false;
  const ids=[...p.bag,...[p.cache,p.soil].filter(i=>i!==-1)];
  const flags = legacy ? !ids.includes(3) :
    [p.equipped,p.opened,p.eaten].every(v=>typeof v==="boolean") &&
    (p.equipped || (!ids.length && !p.opened)) &&
    (!p.opened || !ids.includes(0)) && (!p.eaten || p.opened) &&
    (!ids.includes(3) || (p.opened && !p.eaten));
  return flags && ids.every(i=>Number.isInteger(i)&&i>=0&&i<names.length)
    && new Set(ids).size===ids.length && fits(p.bag);
}

export function supplies(scene:T.Scene,cat:T.Group,game:ReturnType<typeof progress>,room:boolean) {
  const z=room?7.1:7.6;
  const points=[[-1.25,z],[-.2,z],[.85,z],[-.95,6.05],[.25,6.05]];
  if(room) points.push([2,6],[3.2,6]);
  const sites=points.map(([x,z],i)=>{
    const group=new T.Group();
    group.position.set(x,.012,z);
    scene.add(group);
    function disc(radius:number,h:number,y:number,color:number) {
      const m=new T.Mesh(new T.CylinderGeometry(radius,radius,h,20),new T.MeshStandardMaterial({color}));
      m.position.y=y; group.add(m); return m;
    }
    disc(i<3?.21:.32,.02,0,i===4?0x754734:i===3?0x22766e:0xedd59a);
    const item=disc(i<3?.11:.23,i<3?.07:.11,.06,[0xffbb16,0x55cedb,0xe74162,0xffcf69,0xa16b41,0xb95f27,0x51baff][i]);
    if(i===0) {
      const shaft=new T.Mesh(new T.BoxGeometry(.21,.05,.055),item.material);
      shaft.position.x=.14; item.add(shaft);
    }
    if(i===2) item.scale.y=2;
    if(i>=5) {
      const rim=new T.Mesh(new T.TorusGeometry(.25,.04,6,24),new T.MeshStandardMaterial({color:0xfff2d0}));
      rim.rotation.x=Math.PI/2;rim.position.y=.12;group.add(rim);
    }
    return {group,item};
  });
  const pack = new T.Group();
  const box = new T.BoxGeometry();
  function panel(parent:T.Object3D,color:number,x:number,y:number,z:number,w:number,h:number,d:number) {
    const m=new T.Mesh(box,new T.MeshStandardMaterial({color}));
    m.position.set(x,y,z);
    m.scale.set(w,h,d);
    parent.add(m);
    return m;
  }
  panel(pack,0x166765,0,0,0,.26,.15,.23);
  panel(pack,0x32baab,0,.065,0,.28,.065,.24);
  panel(pack,0xffbf43,0,.02,.12,.08,.08,.025);
  for(const x of [-.1,.1]) panel(pack,0x75412d,x,-.052,0,.028,.075,.255);
  const spine=cat.getObjectByName("spine")!;
  const chest=new T.Group();
  scene.add(chest);
  chest.position.set(-2.55,0,4.9);
  const lid=new T.Group();
  chest.add(lid);
  lid.position.set(0,.16,-.18);
  panel(lid,0x9a5033,0,.025,.18,.58,.05,.38);
  panel(lid,0xffd14a,0,.01,.38,.11,.12,.03);
  const food=panel(chest,0xff9235,0,.2,0,.19,.085,.14);
  const bell=new T.Mesh(new T.SphereGeometry(.063,10,8),new T.MeshStandardMaterial({color:0xe74162}));
  cat.add(bell);
  let play=0, cooldown=0, snack=0,notice="",ttl=0;
  const stored=(p:Pack,id:number)=>p.bag.includes(id)||p.cache===id||p.soil===id;
  function useItem(code:string, eat:(amount:number)=>void) {
    const p=game.run.pack;
    if(play || snack) return;
    if(code==="KeyB" && p.bag.includes(3)){
      p.bag.splice(p.bag.indexOf(3),1);
      p.eaten=true;
      eat(game.knows("digger") ? 29 : 24);
      snack=1.2;
      game.record("picnic");
      sync();
    } else if(code==="KeyT" && p.bag.includes(2) && !cooldown) {
      play=2;
      cooldown=8;
      game.run.condition.mood=Math.min(100,game.run.condition.mood+6);
      game.record("play");
    }
  }
  function sync() {
    const p=game.run.pack;
    (p.equipped ? spine : scene).add(pack);
    if(p.equipped) pack.position.set(0,.19,.02);
    else pack.position.set(-1.15,.14,4.9);
    pack.scale.setScalar(p.equipped?1:1.65);
    lid.rotation.x=p.opened?-1.47:0;
    food.visible=p.opened && !stored(p,3) && !p.eaten;
    sites.forEach(({item},i)=>{item.visible=i<3?!stored(p,i) && !(i===0 && p.opened):
      i===3?p.cache>=0:i===4?p.soil>=0:true;});
  }
  const lidTarget=chest.position.clone().setY(.2);
  function target(pos:T.Vector3,clear:(point:T.Vector3)=>boolean) {
    if(pos.y>.55||pos.y<.2) return -1;
    const p=game.run.pack;
    let best=game.knows("retriever")?.82:.72,index=-1;
    if(!p.equipped && pos.distanceTo(pack.position)<.78 && clear(pack.position))return 7;
    if(Math.hypot(pos.x-chest.position.x,pos.z-chest.position.z)<.86 && clear(lidTarget))return 8;
    sites.forEach(({group},i)=>{
      const d=Math.hypot(pos.x-group.position.x,pos.z-group.position.z);
      if(d<best && clear(group.position)){best=d;index=i;}
    });
    return index;
  }
  function interact(i:number,use=false) {
    if(i<0)return "";
    const p=game.run.pack;
    let text="",unlock="";
    if(i===7){
      text="надеть рюкзак";
      if(use)p.equipped=true;
    } else if(i===8){
      if(!p.opened){
        if(!p.bag.includes(0))return "Заперто · ключ позади старта";
        text="открыть ящик ключом";
        if(use){p.opened=true;p.bag.splice(p.bag.indexOf(0),1);unlock="lock";}
      } else if(food.visible){
        if(!fits([...p.bag,3]))return "Для перекуса нужно место и 15 г";
        text="взять перекус · B съесть";
        if(use)p.bag.push(3);
      } else return "";
    } else if(i>=5){
      const water=i===6;
      text=water?"попить":"поесть";
      if(use && !snack){feed(game.run.meals,water,water?18:24);snack=1.2;}
    } else {
      if(!p.equipped)return "Сначала найди зелёный рюкзак слева от старта";
      const slot=i===3?"cache":"soil";
      const id=i<3?i:p[slot];
      if(i<3 && p.bag.includes(i)){
        text="оставить на месте · "+names[i];
        if(use)p.bag.splice(p.bag.indexOf(i),1);
      } else if(i<3 && !sites[i].item.visible) return "";
      else if(id>=0){
        if(!fits([...p.bag,id]))return "Не помещается · освободи место или облегчи груз";
        text=(i<3?"взять":i===3?"достать":"откопать")+" · "+names[id]+" "+grams[id]+" г";
        if(use){
          p.bag.push(id);
          if(i>=3)p[slot]=-1;
          unlock=["collector","retriever","digger"][Math.max(0,i-2)];
        }
      } else {
        const last=p.bag.at(-1);
        if(last===undefined)return i===3?"Бирюзовый тайник пуст":"Рыхлая земля · принеси находку";
        text=(i===3?"спрятать":"закопать")+" · "+names[last];
        if(use){p[slot]=last;p.bag.pop();}
      }
    }
    if(use){
      play=0;
      const first=game.record(unlock);
      notice=first?"★ "+titles[unlock]:summary();ttl=1.4;sync();
    }
    return "E · "+text;
  }
  const titles:Record<string,string>={collector:"Первая находка",retriever:"Тайник · +10 см",digger:"Кладоискатель · +5 к перекусу",lock:"Ящик",picnic:"Пикник",play:"Игра"};
  function summary(){
    const b=game.run.pack.bag;
    if(!game.run.pack.equipped)return "Рюкзак слева от старта";
    return b.length+"/2 · "+mass(b)+"/60 г · "+(b.map(i=>names[i]).join(", ")||"пусто");
  }
  sync();
  bell.visible=false;
  function share(use=false){
    const p=game.run.pack, i=p.bag.indexOf(3);
    if(i<0 || snack || play)return false;
    if(use){p.bag.splice(i,1);p.eaten=true;ttl=0;sync();}
    return true;
  }
  return {target,interact,summary,useItem,share,reset(){play=cooldown=snack=ttl=0;bell.visible=false;sync();},
    tick(dt:number,still:boolean){
      play=still?Math.max(0,play-dt):0;
      cooldown=Math.max(0,cooldown-dt);
      bell.visible=play>0;
      if(play)bell.position.set(.13*Math.sin(play*8),-.24+.05*Math.abs(Math.cos(play*8)),-.34);
      snack=Math.max(0,snack-dt);ttl=Math.max(0,ttl-dt);if(room)digest(game.run.meals,dt);},
    get playing(){return play>0;},
    get eating(){return snack>0;},get note(){return ttl>0?notice:"";},
    discoveries:()=>Object.keys(titles).filter(game.knows).map(k=>titles[k]).join("\n")};
}
