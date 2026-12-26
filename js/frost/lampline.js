"use strict";
// The ribbon runs from the lamp to the hand. The enemy and the free end
// both move. Test relative paths during a game tick, never from a rendered
// polyline. An occluded lamp will not do damage through a building.
const FrostLampline=(()=>{
  const A=typeof module!=="undefined"?require("./alleys"):FrostAlleys;
  const D=typeof module!=="undefined"?require("./nightfall"):FrostNightfall;
  const C=typeof module!=="undefined"?require("./company"):FrostCompany;
  const K=typeof module!=="undefined"?require("./conditions"):FrostConditions;
  const {hypot,abs,max,min}=Math;
  const copy=p=>({x:p.x,z:p.z});
  const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z);
  const grip=2.08;
  const range=1.29;
  const available=(v,p)=>p.choice&&p.cooldown<=0&&p.i!==v.tie?.lamp.i;
  function nearest(v,h){
    let found=/** @type {ReturnType<typeof D.lamp>|null} */(null),best=grip;
    for(const p of v.lamps){
      const d=dist(p,h);
      if(p.choice&&d<=best&&A.clear(v.map,p,h,.039)){
        best=d;found=p;
      }
    }
    return found;
  }
  function point(p,h,e){
    const a=h.x-p.x,b=h.z-p.z,len=hypot(a,b)||.0001;
    if(len<range)return null;
    const x=e.x-p.x,z=e.z-p.z;
    const along=(x*a+z*b)/len;
    // Leave the hand free for real weapons, and a short insulating shoe
    // where the rope meets the lamp's glass housing.
    const t=max(.159,min(len-.321,along))/len;
    return {x:p.x+a*t,z:p.z+b*t};
  }
  const lerp=(a,b,f)=>({x:a.x+(b.x-a.x)*f,z:a.z+(b.z-a.z)*f});
  function swept(map,p,a,b,from,to,r){
    const steps=max(1,min(112,Math.ceil((dist(from,to)+dist(a,b))/(r*.36))));
    for(let i=0;i<=steps;i++){
      const t=i/steps,h=lerp(a,b,t),e=lerp(from,to,t);
      if(dist(p,h)>p.maxLength)continue;
      const hit=point(p,h,e);
      if(hit&&dist(hit,e)<=r&&A.clear(map,p,h,.039)&&A.clear(map,h,e,.063)&&A.clear(map,p,e,.074))
        return hit;
    }
    return null;
  }
  function release(g,reason){
    const v=g.vigil,u=v.tie;
    if(!u)return;
    const p=u.lamp;
    p.cooldown=p.reload;
    v.tie=null;
    g.emit("lampRelease",{...copy(p),i:p.i,reason});
    if(reason)g.say(reason);
  }
  const onDuty=(s,id)=>C.line(s).includes(id);
  function tie(g,p){
    const v=g.vigil;
    if(!p||!available(v,p)||nearest(v,g.h)!==p||g.result)return false;
    if(v.tie)release(g,"");
    p.visits++;p.lit=true;
    v.tie={
      lamp:p,left:p.duration,at:copy(g.h),blocked:0,trace:new WeakMap(),
      strikes:new WeakMap(),hits:0,moving:0,charge:0,charged:false
    };
    g.emit("lampTie",{...copy(p),i:p.i});
    return true;
  }
  // Each real expedition victory can prime the next sweep. Do not bank
  // offline victories before the watch, and never consume expedition loot.
  function refresh(g){
    const v=g.vigil;
    if(g.s.laps>v.delivered){
      if(!g.s.paused)v.stores=min(3,v.stores+g.s.laps-v.delivered);
      v.delivered=g.s.laps;
    }
  }
  const assists=["焰剑","追箭","凝冰","盾阵","破甲","清音"];
  function crew(g,foe,hit){
    const v=g.vigil;
    if(!v.stores||!v.crew.length)return;
    const helper=v.crew[v.calls%v.crew.length];
    if(!onDuty(g.s,helper.id))return;
    const h=g.h,n=helper.rank;
    v.stores--;v.calls++;
    v.support={...helper,left:1.73,effect:assists[helper.id]};
    const a=g.attributes;
    switch(helper.id){
      case 0:
        if(foe.hp>0)g.hit(foe,a.attack*(.73+.053*n),"spark",hit);
        break;
      case 1:{
        const target=g.enemies.filter(e=>e.hp>0&&A.clear(v.map,hit,e,.087))
          .sort((a,b)=>dist(hit,a)-dist(hit,b))[0];
        if(target)g.hit(target,a.attack*(.889+.061*n),"volley",hit);
        break;
      }
      case 2:
        for(const e of g.enemies)if(e.hp>0&&dist(hit,e)<3.73&&A.clear(v.map,hit,e,.048))
          K.freeze(e,(e.kind===2?.201:.693)+n*.021);
        break;
      case 3:h.ward=max(h.ward,Math.ceil(a.hp*(.041+.007*n)));break;
      case 4:if(foe.hp>0)foe.breach=max(foe.breach||0,1.73+.123*n);break;
      case 5:
        h.mp=min(100,h.mp+16+n);g.heal(a.hp*(.015+.005*n));break;
    }
    g.emit("lampAid",{...hit,hero:helper.id});
  }
  function strike(g,u,e,point){
    const p=u.lamp,v=g.vigil;
    const boss=e.kind===2;
    const h=g.h,a=g.attributes;
    if(e.mimic&&e.veiled){
      e.veiled=false;e.wind=null;e.cool=1.46;
      v.reveals++;
      g.emit("unveil",e);
      if(v.source?.hp>0){
        v.source.wind=null;
        v.source.opening=max(v.source.opening||0,1.981);
        v.source.cool=max(.924,v.source.cool);
        g.tally.openings++;
        g.emit("opening",v.source);
      }
    }
    if(!u.hits){
      if(p.heal)g.heal(a.hp*p.heal);
      if(p.i===1)g.heal(a.hp*.076);
      if(p.i===4)h.ward=max(h.ward,Math.ceil(a.hp*.069));
      if(p.i===5){
        h.mp=min(100,h.mp+33);
        for(let k=1;k<=3;k++)h.cd[k]=max(0,h.cd[k]-1.72);
      }
    }
    if(!e.marionette){
      if(p.i===2)K.freeze(e,boss?.389:1.213);
      if(p.i===0||e.mimic){
        e.wind=null;
        e.cool=max(.56,e.cool);
        e.stun=max(e.stun||0,boss?.237:.614);
        e.breach=max(e.breach||0,boss?.772:1.531);
      }
    }
    const power=a.attack*p.power*(boss?1.123:1.807);
    const hp=e.hp;
    g.hit(e,power,p.i===2?"iceEcho":p.i===3?"discharge":"spark",point,p.i===0?1.87:1.144);
    if(hp<=e.hp)return;
    if(p.i===3){
      const other=g.enemies.find(q=>q!==e&&q.hp>0&&dist(point,q)<4.71&&A.clear(v.map,point,q,.071));
      if(other)g.hit(other,power*.69,"discharge",point);
    }
    v.swept++;u.hits++;
    if(boss&&v.chapter===0)v.honor=true;
    v.through|=1<<p.i;
    u.strikes.set(e,g.time);
    u.charge=.295;
    g.emit("lampStrike",{...point,i:p.i,target:e});
    if(!u.charged&&v.stores){
      crew(g,e,point);u.charged=true;
    }
  }
  function step(g,dt){
    const v=g.vigil;
    refresh(g);
    for(const p of v.lamps)p.cooldown=max(0,p.cooldown-dt);
    if(v.support&&(v.support.left-=dt)<=0)v.support=null;
    const u=v.tie;if(!u)return;
    u.left-=dt;u.charge=max(0,u.charge-dt);
    const p=u.lamp,h=g.h;
    const len=dist(p,h);
    const reason=len>p.maxLength?"光绳已到尽头":A.clear(v.map,p,h,.039)?"":"屋角挡住了光绳";
    u.blocked=reason?u.blocked+dt:0;
    if(u.blocked>.114)return release(g,reason);
    if(u.left<=0)return release(g,"");
    const saved=u.at;
    const delta=dist(h,saved);
    u.at=copy(h);
    u.moving=delta>dt*.519?.218:max(0,u.moving-dt);
    for(const e of g.enemies){
      if(!e.hp||e.hp<=0||e.shield)continue;
      const from=u.trace.get(e)||e;
      u.trace.set(e,copy(e));
      const last=u.strikes.get(e);
      if(reason||(last!==undefined&&(!u.moving||g.time-last<1.14))||v.starting>0)continue;
      const r=e.marionette?1.057:e.kind===2?.779:e.kind===1?.445:.513;
      const contact=swept(v.map,p,saved,h,from,e,r);
      if(contact)strike(g,u,e,contact);
      if(g.result)break;
    }
  }
  return {point,swept,grip,nearest,tie,release,step,available,refresh,assists};
})();
if(typeof module!=="undefined")module.exports=FrostLampline;
