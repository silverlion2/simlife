"use strict";
// Escort fights. The ordinary shield, beast, spell and spear systems are
// shared with mainland fights. Only marked saboteurs pursue the wagon.
const FrostWaylay=(()=>{
  const W=typeof module!=="undefined"?require("./wayline"):FrostWayline;
  const D=typeof module!=="undefined"?require("./teamster"):FrostTeamster;
  const guard=typeof module!=="undefined"?require("./bulwark"):FrostBulwark;
  const chiefs=typeof module!=="undefined"?require("./roadborn"):FrostRoadborn;
  const {distance,angle,turn,point,clamp}=W;
  function bus(g,type,q,extra={}){
    g.emit("coach",{type,x:q.x,z:q.z,...extra});
  }
  function strike(g,q,amount){
    const i=g.zone;
    g.hurt(amount,q,["claw","ember","frost"][i]);
  }
  function wound(g,amount,x,z){
    const c=g.caravan;
    if(!c||g.result||c.cleared||!(amount>0)||!Number.isFinite(amount))return 0;
    const a=c.cart;
    const gross=Math.max(1,Math.round(amount*c.spec.rate));
    const stopped=Math.min(a.ward,gross);
    a.ward-=stopped;
    const damage=Math.min(gross-stopped,a.hp);
    if(!damage&&!stopped)return 0;
    a.hp-=damage;
    c.j.wounds=Math.min(1e9,c.j.wounds+damage);
    a.hit=1;
    const bearing=angle(a,{x,z})-a.angle;
    a.hx=Math.sin(bearing);a.hz=Math.cos(bearing);
    bus(g,"hurt",a,{damage,stopped,angle:bearing+a.angle});
    if(a.hp<=0){
      c.loss="灯车损毁";
      g.finish(false);
    }
    return damage;
  }
  function heal(g,n,type="service"){
    const c=g.caravan,a=c.cart;
    if(a.hp<=0||g.result||!(n>0))return 0;
    const value=Math.min(a.max-a.hp,Math.round(n));
    if(!value)return 0;
    a.hp+=value;
    a.repair=1;
    bus(g,type,a,{value});
    return value;
  }
  function repair(g){
    const c=g.caravan,q=c.cart;
    if(q.hp>=q.max){g.say("灯车完好");return false;}
    if(!c.j.kits){g.say("没有修理件，放下吊桥能补一包");return false;}
    if(c.repair>0){g.say("还要 "+Math.ceil(c.repair)+" 秒才能再修");return false;}
    if(!heal(g,c.spec.repair*q.max))return false;
    c.repair=c.spec.cooldown;
    c.j.kits--;
    if(c.spec.bay===1)g.heal(g.attributes.hp*.3);
    return true;
  }
  function assist(g){
    const c=g.caravan;
    if(!c||g.result||!c.fighting||!c.spec.crew)return;
    const q=c.cart;
    q.ward=Math.min(96,q.ward+8+2*c.spec.crew);
    q.whistle=1;
    bus(g,"signal",q);
  }
  // A second kind of threat reaches the convoy in motion. The crew sights
  // the incoming bolt early. Whistling as the reticle closes throws the
  // deflector instead of issuing a normal follow order.
  function ambush(g,dt){
    const c=g.caravan, q=c.cart;
    if(c.j.stage===0||c.stopped)return;
    const wave=c.j.stage;
    const travel=c.d/c.end;
    const repeat=wave!==1&&g.rank===3&&c.end>43;
    if(!c.salvo&&c.fired<(repeat?2:1)&&travel>=(c.fired?.515:repeat?.109:.26)){
      const dir=((wave+c.fired+c.j.zone)%2?.5:-.5)*Math.PI;
      const origin=point(q,q.angle-.43+dir,9.65);
      const max=[2.89,2.57,2.22][g.rank-1];
      const window=[1.13,.91,.78][g.rank-1];
      c.salvo={origin,max,window,t:max,parried:false,lock:0,alert:false};
      c.fired++;
      bus(g,"ambush",origin,{id:g.zone});
    }
    const v=c.salvo;
    if(!v)return;
    v.t-=dt;v.lock-=dt;
    if(!v.alert&&v.t<=v.window){
      v.alert=true;
      bus(g,"ready",q);
    }
    if(v.t>0)return;
    if(!v.parried){
      const strength=29+5*g.zone+8*(g.rank-1);
      const close=distance(g.h,q)<3.45;
      const front=Math.cos(angle(g.h,v.origin)-g.h.angle);
      const guard=close&&g.art.brace.raised&&front>.43;
      if(guard){
        g.hurt(strength*.67,v.origin,"missile");
        bus(g,"cover",g.h);
        c.defended++;
      }else{
        wound(g,strength,v.origin.x,v.origin.z);
        bus(g,"pierce",q,{id:g.zone});
      }
    }
    c.salvo=null;
  }
  function deflect(g){
    const c=g.caravan,v=c.salvo;
    if(!v||v.parried||g.result||v.lock>0)return false;
    if(distance(g.h,c.cart)>6.4){
      if(!c.follow)D.follow(g);
      g.say("靠近灯车再鸣笛");
      return false;
    }
    if(v.t>v.window){
      v.lock=Math.min(.34,v.t-v.window);
      g.say("等准星进入亮环再按");
      return false;
    }
    v.parried=true;
    v.deflectedAt=v.t;
    c.defended++;
    c.cart.whistle=1;
    c.cart.ward=Math.min(96,c.cart.ward+5);
    bus(g,"deflect",c.cart,{origin:v.origin,id:g.zone});
    return true;
  }
  function body(x,z,kind,max,angle){
    return {x,z,kind,max,hp:max,angle,turn:0,cool:.5,stun:0,swing:0,flash:0,walk:0};
  }
  function groups(j){
    // 0 infantry • 1 thrower • 2 native beast • 3 axeman • 4 leader • 5 guard
    if(j.stage===1)return j.choices[0]===0?[[3,1,0,0],[2,5,1,3]]:[[3,0,1,2,0],[3,5,3,1]];
    if(j.stage===2)return [[3,1,2,5],[5,1,0,3,2]];
    if(j.stage===4)return j.choices[1]===0?[[3,5,1,0,2],[3,0,1,3,5]]:[[4,3,1,2,5,1]];
    return [];
  }
  function place(g){
    const c=g.caravan;
    if(c.j.stage===5){
      const p=c.arena;
      const chief=chiefs.spawn(g,body(p.x,p.z-4.85,2,1,0));
      if(c.j.choices[1]===1)chief.hp=Math.ceil(chief.max*.84);
      else c.cart.ward+=Math.ceil(c.cart.max*.26);
      g.enemies.push(chief);
      g.wave=3; g.intro=1.21;
      g.emit("wave",g.wave);
      return;
    }
    const group=groups(c.j)[c.round].slice();
    if(g.rank>=2)group.push(c.round?2:3);
    if(g.rank===3)group.push(4);
    g.intro=c.round?.43:.82;
    g.wave=c.round+1;
    c.round++;
    const centre=c.site,lead=angle(centre,g.h)+Math.PI;
    for(const [i,t] of group.entries()){
      const a=lead+Math.PI*1.58*((i+.5)/group.length-.5);
      const spot=t===3?point(centre,a,centre.r-3.23):point(centre,a,centre.r-(i%2?.99:1.67));
      // Veterans of the ice pass return to the cedar route with very
      // different equipment. Tune each repeat tier against that journey,
      // keeping the first delivery within the reach of local gear.
      const factor=[[1,4.7,7.95],[1.88,5.61,9.12],[2.82,6.75,10.3]][g.zone][g.rank-1];
      const max=Math.round([169,131,268,315,419,203][t]*factor*(c.j.stage===4?1.23:1));
      const e=body(spot.x,spot.z,Number(t===1),max,angle(spot,g.h));
      e.cool=.63+i*.073;
      if(t===2)e.creature=g.zone+1;
      if(t===3)e.raider={wind:0,max:.93,delay:.23};
      if(t===4)e.elite=g.zone+1;
      if(t===5)e.buckler=guard.create(g.zone);
      g.enemies.push(e);
    }
    c.next=-1;
    g.emit("wave",g.wave);
  }
  function chop(g,e,dt){
    const c=g.caravan, a=e.raider;
    if(!a||e.hp<=0)return;
    if(e.stun>0||g.intro>0){
      a.wind=0;
      a.delay=.28; return;
    }
    const foot=D.axle(c.cart,e);
    const range=distance(e,foot);
    const aim=angle(e,foot);
    if(a.wind>0){
      a.wind-=dt;
      if(a.wind>0)return;
      e.swing=.36;a.delay=1.84;
      const h=g.h;
      const block=distance(e,h)<2.11&&Math.abs(turn(e.angle,angle(e,h)))<1.02;
      if(block){
        g.hurt(16+g.zone*3,e,"claw",e);
        if(!g.result)bus(g,"cover",h);
      }else if(range<=2.7&&Math.abs(turn(e.angle,aim))<1.2)
        wound(g,19+4*g.zone+7*(g.rank-1),e.x,e.z);
      return;
    }
    a.delay=Math.max(0,a.delay-dt);
    const turnBy=turn(e.angle,aim);
    e.angle+=clamp(turnBy,-4.8*dt,4.8*dt);
    if(range>2.16&&e.swing<=0){
      if(Math.abs(turnBy)<1.15){
        const stride=Math.min(range-2.14,dt*(2.94+.2*g.rank));
        g.moveBy(e,Math.sin(aim)*stride,Math.cos(aim)*stride);
        e.walk+=dt*12;
      }
    }else if(!a.delay&&Math.abs(turnBy)<.32){
      a.wind=a.max;
      bus(g,"chop",e,{angle:e.angle,max:a.max});
    }
  }
  // A visible, fully aimed warning always precedes the footprint test.
  // The same parameters are read by the scene and combat logic.
  function omen(g){
    const c=g.caravan;
    const n=[1,2,3][g.zone];
    const life=[1.59,1.21,1.36][g.zone];
    const angle=c.stormId++*2.39996;
    for(let i=0;i<n;i++){
      const p=i===0?g.h:point(g.h,angle+Math.PI*i,2.65);
      const center=W.clampTo(c.site,p,.48);
      const max=life+i*.23;
      const q={...center,r:[1.01,1.67,1.38][g.zone],angle,span:g.zone===0?3.64:0,t:max,max};
      c.storms.push(q);
      bus(g,"warning",q,{id:g.zone,echo:i!==0});
    }
  }
  function covers(a,p,r=0){
    const x=p.x-a.x,z=p.z-a.z;
    const along=x*Math.sin(a.angle)+z*Math.cos(a.angle);
    const across=x*Math.cos(a.angle)-z*Math.sin(a.angle);
    return across**2+Math.max(0,Math.abs(along)-a.span)**2<=(a.r+r)**2;
  }
  function weather(g,dt){
    const c=g.caravan;
    if(c.j.stage===5||c.next>=0||!c.fighting)return;
    if((c.nextStorm-=dt)<=0){
      c.nextStorm=[6.1,5.44,4.83][g.rank-1];
      omen(g);
    }
    for(const q of c.storms){
      q.t-=dt;
      if(q.t>0)continue;
      bus(g,"weather",q,{angle:q.angle,span:q.span,r:q.r,id:g.zone});
      if(covers(q,g.h,.18))strike(g,q,17+g.zone*4);
      if(g.result)return;
      if(covers(q,D.axle(c.cart,q),.93))wound(g,11+3*g.zone,q.x,q.z);
      if(g.result)return;
      // Lure the falling trunk, slag or icicles into the attackers.
      for(const e of g.enemies){
        if(e.hp<=0||e.kind===2||!covers(q,e,.27))continue;
        g.crossfire(e,q);
      }
    }
    c.storms=c.storms.filter(q=>q.t>0);
  }
  function artillery(g,dt){
    const c=g.caravan, q=c.cart;
    if(!c.fighting||c.spec.bay!==2)return;
    c.cool-=dt;
    const enemy=g.nearest(q,14.8);
    if(!enemy)return;
    const target=angle(q,enemy),dir=turn(q.angle+q.yaw,target);
    q.yaw+=clamp(dir,-dt*3.62,dt*3.62);
    q.tilt=clamp(0.067+distance(q,enemy)*.014,.10,.31);
    if(Math.abs(dir)>.106||c.cool>0||g.intro>0)return;
    q.fire=1;
    c.cool=3.76-.23*c.spec.levels[2];
    const max=.23+distance(q,enemy)*.023;
    const shell={x:enemy.x,z:enemy.z,t:max,max};
    c.shells.push(shell);
    bus(g,"fire",q,{dest:shell});
  }
  function tick(g,dt){
    const c=g.caravan;
    if(!c)return;
    c.repair=Math.max(c.repair-dt,0);
    if(!c.fighting)return;
    if(c.j.help&&(c.surgeon-=dt)<=0){
      heal(g,11+2*g.zone,"medic");
      c.surgeon=9.5;
    }
    weather(g,dt);
    if(g.result)return;
    artillery(g,dt);
    for(const p of c.shells){
      p.t-=dt;
      if(p.t>0)continue;
      bus(g,"blast",p);
      for(const e of g.enemies){
        if(e.hp>0&&distance(p,e)<2.35)g.hit(e,g.attributes.attack*2.4,"volley",c.cart,.83);
      }
    }
    c.shells=c.shells.filter(p=>p.t>0);
  }
  return {bus,wound,heal,repair,assist,place,groups,chop,covers,tick,ambush,deflect};
})();
if(typeof module!=="undefined")module.exports=FrostWaylay;
