import * as T from "three";

// Steering runs at 10 Hz. Only presentation and integration run every step.
export function shoal(scene: T.Scene) {
  const body = new T.SphereGeometry(1, 10, 6);
  const fin = new T.ConeGeometry(.079,.118,3);
  fin.rotateX(Math.PI/2);
  const colors = [0xff8026,0xffdd67].map(color => new T.MeshBasicMaterial({color}));
  const school = Array.from({length:5}, (_,i) => {
    const fish = new T.Mesh(body,colors[i%2]);
    fish.scale.set(.075,.092,.174);
    const tail = new T.Mesh(fin,colors[i%2]);
    const node = new T.Group();
    node.add(fish,tail);
    scene.add(node);
    return {node,tail,p:node.position,v:new T.Vector3(),goal:new T.Vector3(),alarm:0};
  });
  const center = new T.Vector3(), away = new T.Vector3(), source = new T.Vector3();
  let time=0,think=0,noise=0;
  function reset() {
    time=think=noise=0;
    school.forEach(({p,v,goal},i)=>{
      p.set((i-2)*.39,-.28,12.45+i%2*.44);
      v.setScalar(0);
      goal.setScalar(0);
      school[i].alarm=0;
    });
  }
  reset();
  function splash(x:number,z:number) {
    source.set(x,0,z);
    noise=.46;
    think=0;
  }
  function tick(cat:T.Vector3,dt:number) {
    time+=dt;
    noise-=dt;
    think-=dt;
    if (think<=0) {
      think=.1;
      center.setScalar(0);
      for (const f of school) center.add(f.p);
      center.divideScalar(school.length).setY(0);
      school.forEach((f,i)=>{
        const {p,goal}=f;
        const danger=noise>0 && p.distanceTo(source)<1.85 ? source : cat;
        const distance=p.distanceTo(danger);
        if (distance<(danger===source?1.85:.84)) f.alarm=time+.65;
        const flee=time<f.alarm;
        goal.copy(center).sub(p).setY(0).multiplyScalar(.8);
        goal.x+=.64*Math.cos(time*.74+i*.17)-center.x*.34;
        goal.z+=.55*Math.sin(time*.98+i*.22)+(13.15-center.z)*.45;
        for (const other of school) {
          if (other===f) continue;
          away.subVectors(p,other.p).setY(0);
          goal.addScaledVector(away.normalize(),Math.max(0,.44-p.distanceTo(other.p))*5);
        }
        if (flee) goal.addScaledVector(away.subVectors(p,danger).setY(0).normalize(),2.6);
        goal.x+=6*(T.MathUtils.clamp(p.x,-2.05,2.05)-p.x);
        goal.z+=6*(T.MathUtils.clamp(p.z,11.95,15)-p.z);
        goal.clampLength(0,flee?2.1:.61);
      });
    }
    school.forEach(({p,v,goal,tail,node,alarm},i)=>{
      v.lerp(goal,1-Math.exp(-8*dt));
      p.addScaledVector(v,dt);
      p.x=T.MathUtils.clamp(p.x,-2.68,2.68);
      p.z=T.MathUtils.clamp(p.z,11.55,15.68);
      p.y=T.MathUtils.damp(p.y,time<alarm?-.42:-.22+.04*Math.sin(time*2+i),5,dt);
      if(v.lengthSq()>.001) node.rotation.y=Math.atan2(v.x,v.z);
      tail.position.set(.045*Math.sin(time*(time<alarm?25:11)+i),0,-.19);
    });
  }
  return {tick,splash,reset};
}
