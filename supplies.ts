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

const names=["ключ","пуговица","бубенчик"];
const grams=[40,15,25];
const mass=(ids:number[])=>ids.reduce((sum,i)=>sum+grams[i],0);
const fits=(ids:number[])=>ids.length<=2 && mass(ids)<=60;
export const emptyPack=()=>({bag:[] as number[],cache:-1,soil:-1});
type Pack=ReturnType<typeof emptyPack>;
export function validPack(p:Pack) {
  if (!Array.isArray(p?.bag)) return false;
  const ids=[...p.bag,...[p.cache,p.soil].filter(i=>i!==-1)];
  return ids.every(i=>Number.isInteger(i)&&i>=0&&i<names.length)
    && new Set(ids).size===ids.length && fits(p.bag);
}

export function supplies(scene:T.Scene,game:ReturnType<typeof progress>,room:boolean) {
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
  let snack=0,notice="",ttl=0;
  function sync() {
    const p=game.run.pack;
    sites.forEach(({item},i)=>{item.visible=i<3?!p.bag.includes(i)&&p.cache!==i&&p.soil!==i:
      i===3?p.cache>=0:i===4?p.soil>=0:true;});
  }
  function target(pos:T.Vector3,clear:(point:T.Vector3)=>boolean) {
    if(pos.y>.55||pos.y<.2) return -1;
    let best=.72,index=-1;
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
    if(i>=5){
      const water=i===6;
      text=water?"попить":"поесть";
      if(use && !snack){feed(game.run.meals,water,water?18:24);snack=1.2;}
    } else {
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
      const first=game.record(unlock);
      notice=first?"★ "+titles[unlock]:summary();ttl=1.4;sync();
    }
    return "E · "+text;
  }
  const titles:Record<string,string>={collector:"Первая находка",retriever:"Тайник",digger:"Кладоискатель"};
  function summary(){
    const b=game.run.pack.bag;
    return b.length+"/2 · "+mass(b)+"/60 г · "+(b.map(i=>names[i]).join(", ")||"пусто");
  }
  sync();
  return {target,interact,summary,reset(){snack=ttl=0;sync();},
    tick(dt:number){snack=Math.max(0,snack-dt);ttl=Math.max(0,ttl-dt);if(room)digest(game.run.meals,dt);},
    get eating(){return snack>0;},get note(){return ttl>0?notice:"";},
    discoveries:()=>Object.keys(titles).filter(game.knows).map(k=>titles[k]).join(" · ")};
}
