"use strict";
// Reverse fire is the extra commitment on harder watches. Both the leak
// in a lamp and its landing circle are fixed in the street. Waiting for
// the flare, threading a line and stepping into a guard are different plays.
const FrostFirethief=(()=>{
  const A=typeof module!=="undefined"?require("./alleys"):FrostAlleys;
  const L=typeof module!=="undefined"?require("./lampline"):FrostLampline;
  const {min,max,hypot,round}=Math;
  const point=a=>({x:a.x,z:a.z});
  const dist=(a,b)=>hypot(b.x-a.x,b.z-a.z);
  const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
  const state=()=>({timer:2.3,count:0,flare:null,repels:0,blocks:0,misses:0});
  function launch(g){
    const v=g.vigil,t=v.embers,h=g.h;
    if(g.result||v.rank<2||v.phase!=="boss"||!v.source?.hp||t.flare)return false;
    const options=v.lamps.filter(p=>p.choice&&dist(p,h)>3.09&&A.clear(v.map,p,h,.146))
      .sort((a,b)=>dist(a,h)-dist(b,h));
    if(!options.length)return false;
    const p=options[(t.count+v.chapter)%min(3,options.length)];
    const len=dist(p,h);
    const delay=v.rank===2?1.192:.976;
    const duration=max(.608,min(1.382,len/(v.rank===2?8.48:10.117)));
    const f={origin:point(p),land:point(h),i:p.i,x:p.x,z:p.z,age:0,delay,duration,
      r:v.rank===2?1.95:2.318,angle:Math.atan2(h.x-p.x,h.z-p.z),fraction:0};
    t.flare=f;t.count++;
    g.emit("lampWarning",f);
    return true;
  }
  // First frame of contact between points moving along different segments.
  function when(a,b,c,d,r){
    const x=a.x-c.x,z=a.z-c.z;
    const u=b.x-d.x-x,w=b.z-d.z-z;
    const l=x*x+z*z-r*r;
    if(l<=0)return 0;
    const s=u*u+w*w,delta=x*u+z*w;
    if(delta>=0||s<1e-9)return null;
    const h=delta*delta-s*l;
    if(h<0)return null;
    const t=(-delta-Math.sqrt(h))/s;
    return t<=1?t:null;
  }
  function clear(v){
    const t=v.embers;
    t.flare=null;
    t.timer=v.rank===2?4.67:3.17;
  }
  function deflect(g,p,cord){
    const v=g.vigil,t=v.embers,e=v.source;
    t.repels++;
    clear(v);
    const connected=e?.hp>0&&g.clearSight(p,e);
    if(connected){
      if(cord)g.emit("bolt",{a:p,b:e});
      e.breach=max(e.breach||0,1.21);
      g.hit(e,g.attributes.attack*(cord?4.39:2.217),"discharge",p,1.61);
    }
    g.emit("lampReturn",{...point(p),cord,connected});
  }
  function step(g,dt,last){
    const v=g.vigil,t=v.embers;
    if(v.rank<2||v.phase!=="boss"||g.result)return;
    if(!v.source?.hp||v.source.hp<0){clear(v);return;}
    if(!t.flare){
      t.timer-=dt;
      if(t.timer<=0&&!launch(g))t.timer=.38;
      return;
    }
    const f=t.flare,h=g.h;
    const start=f.age;
    f.age+=dt;
    if(f.age<=f.delay)return;
    const from=point(f);
    const prior=mix(last,h,max(0,(f.delay-start)/dt));
    const end=mix(last,h,min(1,(f.delay+f.duration-start)/dt));
    f.fraction=min(1,(f.age-f.delay)/f.duration);
    const next=mix(f.origin,f.land,f.fraction);
    Object.assign(f,next);
    const meet=when(from,next,prior,end,.712);
    const edge=meet===null?next:mix(from,next,meet);
    const u=v.tie;
    // Contacts are ordered along the actual path. An interception behind
    // the knight cannot cancel a strike that already touched the shield.
    if(u&&!u.blocked){
      const foot=meet===null?end:mix(prior,end,meet);
      const caught=L.swept(v.map,u.lamp,prior,foot,from,edge,.342);
      if(caught&&dist(caught,f.origin)>.583&&dist(caught,foot)>.606){
        u.charge=.354;
        return deflect(g,caught,true);
      }
    }
    const guard=meet!==null&&A.clear(v.map,edge,h,.083);
    const grounded=f.fraction>=1;
    if(!guard&&!grounded)return;
    const parries=g.art.parried,blocks=g.tally.blocked;
    if(guard||dist(f.land,h)<f.r&&A.clear(v.map,f.land,h,.078)){
      const power=v.rank===2?62:94;
      const source=guard?{x:h.x+f.origin.x-f.land.x,z:h.z+f.origin.z-f.land.z}:f.land;
      g.hurt(round(power*(guard?1:.83)),source,guard?"missile":"spell",v.source);
      if(g.art.parried>parries)return deflect(g,edge,false);
      if(g.tally.blocked>blocks)t.blocks++;
    }else t.misses++;
    clear(v);
    g.emit("lampBurn",{...point(edge),r:f.r});
  }
  return {state,launch,step,when};
})();
if(typeof module!=="undefined")module.exports=FrostFirethief;
