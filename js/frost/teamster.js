"use strict";
const FrostTeamster=(()=>{
  const W=typeof module!=="undefined"?require("./wayline"):FrostWayline;
  const {distance,angle,turn,point,clamp}=W;
  const driveSide=(c)=>c.side||1;
  // The cabin and swivel front axle are not represented by a single,
  // oversized circle. Sweep a disc along the long axis of the wagon.
  function axle(cart,p){
    const dx=Math.sin(cart.angle),dz=Math.cos(cart.angle);
    const d=clamp((p.x-cart.x)*dx+(p.z-cart.z)*dz,-.774,.774);
    return {x:cart.x+dx*d,z:cart.z+dz*d};
  }
  function init(c,site){
    const s=c.spec;
    return {
      x:site.x,z:site.z,angle:Math.PI,
      hp:Math.max(1,Math.round(s.max*c.j.condition/1000)),max:s.max,ward:0,
      speed:0,turn:0,meters:0,dock:1,hit:0,hx:0,hz:1,whistle:0,repair:0,fire:0,yaw:0,tilt:0
    };
  }
  const close=(cart,u)=>Math.abs(cart.x-u.x)<3.6&&Math.abs(cart.z-u.z)<3.6;
  function push(c,u,dx=0,dz=0){
    const cart=c.cart;
    if(!close(cart,u))return;
    const p=axle(cart,u),rad=u.kind===2?1.97:1.326;
    const d=distance(p,u);
    if(d>rad)return;
    const x=u.x-p.x, z=u.z-p.z;
    const a=d<.001?cart.angle+Math.PI/2:Math.atan2(x,z);
    // A shallow input into the body slides along the door. Give a dead
    // centre approach a deterministic side so click-to-follow cannot stick.
    const approach=-(Math.sin(a)*dx+Math.cos(a)*dz);
    const sign=Math.cos(a)*dx-Math.sin(a)*dz;
    const steer=(sign<-.000001?-1:1)*Math.max(0,approach)*.94/rad;
    const q=point(p,a+steer,rad+.0005);
    if(W.inside(c,q.x,q.z)){u.x=q.x;u.z=q.z;}
  }
  function move(c,u,dx,dz){
    const n=clamp(Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.164),1,256);
    const x=dx/n,z=dz/n;
    for(let i=0;i<n;i++){
      if(W.inside(c,u.x+x,u.z+z)){
        u.x+=x;u.z+=z;
      }else if(c.stopped){
        const q=W.clampTo(c.site,{x:u.x+x,z:u.z+z},.001);
        u.x=q.x; u.z=q.z;
      }else{
        if(W.inside(c,u.x+x,u.z))u.x+=x;
        if(W.inside(c,u.x,u.z+z))u.z+=z;
      }
      push(c,u,x,z);
    }
  }
  function cancel(g){
    const c=g.caravan;
    if(!c)return;
    c.path=[];
    c.follow=false;
    c.arrange=null;
  }
  function order(g,p,arrange=null){
    const c=g.caravan;
    if(!c||!p||!Number.isFinite(p.x)||!Number.isFinite(p.z)||g.result)return false;
    cancel(g);
    g.sight=g.lock=null;
    c.path=W.navigate(c,g.h,p);
    const tail=c.path.at(-1),foot=axle(c.cart,tail);
    if(distance(foot,tail)<1.46){
      const push=point(foot,angle(foot,g.h),1.54);
      tail.x=push.x;tail.z=push.z;
    }
    g.target=c.path.shift()||null;
    c.arrange=arrange;
    if(g.target)g.emit("mark",tail);
    return true;
  }
  function depart(c,lane){
    const q=c.cart;
    c.site=lane.to;
    c.route=lane;
    c.stopped=false;
    c.follow=true;
    c.arrange=null;
    c.path=[];
    c.joint={x:q.x,z:q.z,a:q.angle};
    c.d=-distance(q,lane.from);
    c.end=lane.total-[0,2,1.6,0,2.3,7.35][c.j.stage];
    c.pulse=0;
    c.hold=false;
  }
  function pose(c,d){
    const road=c.route;
    if(d>=0)return W.sample(road,d);
    const start=road.points[0];
    const span=distance(c.joint,start);
    const t=clamp(1+d/Math.max(span,.001),0,1);
    const a=angle(c.joint,start);
    return {...W.lerp(c.joint,start,t),a:a+turn(a,start.a)*t};
  }
  function follow(g){
    const c=g.caravan;
    if(c.stopped||g.result)return false;
    const cart=c.cart;
    c.path=[];
    c.arrange=null;
    g.target=g.lock=g.sight=null;
    c.follow=!c.follow;
    if(c.follow){
      c.side= Math.sin(angle(cart,g.h)-cart.angle)<0?-1:1;
      cart.whistle=1;
      g.emit("coach",{type:"whistle",x:cart.x,z:cart.z});
    }
    return true;
  }
  function escort(g,dt){
    const c=g.caravan,q=c.cart, h=g.h;
    for(const key of ["hit","whistle","repair","fire"])
      q[key]=Math.max(0,q[key]-dt*({hit:2.52,whistle:1.09,repair:.72,fire:1.46}[key]||1));
    q.dock=clamp(q.dock+dt*(c.stopped?1:-1)*1.8,0,1);
    if(c.stopped||!c.route)return false;
    const gap=distance(h,q);
    const wide=gap>5.2&&W.closest(c.route,h).d<c.d-2;
    c.hold=!c.follow&&(gap>12||wide&&gap>8.2)||c.follow&&gap>7.5;
    const remaining=c.end-c.d;
    // Solve the stopping-distance equation for the next velocity under
    // trapezoidal integration. A frame of braking must cost the same
    // distance at 20 and 120 Hz.
    const brake=10*dt, roll=.62;
    const limit=(Math.sqrt(Math.max(0,brake*brake+4*(20*remaining-brake*q.speed+roll*roll)))-brake)/2;
    const v=c.hold?0:Math.min(
      c.spec.speed*(wide?.72:(gap>5.4&&!c.follow?1.38:1)),
      Math.max(roll,limit)
    );
    const target=pose(c,Math.min(c.end,c.d+.58));
    const steer=turn(q.angle,target.a);
    const cap=clamp(steer,-dt*2.9,dt*2.9);
    q.angle+=cap;
    q.turn+=((clamp(steer*2.7,-1,1))-q.turn)*Math.min(dt*9,1);
    const last=q.speed;
    q.speed+=clamp((Math.abs(steer)>.87?0:v)-q.speed,-dt*10,dt*6.5);
    const step=Math.min(remaining,Math.max(0,(q.speed+last)*dt*.5));
    c.d+=step;
    q.meters+=step;
    const pilot=pose(c,c.d);
    q.x=pilot.x;q.z=pilot.z;
    if(step>0){
      push(c,h);
      c.pulse+=step;
      if(c.pulse>=2.15){
        c.pulse%=2.15;
        g.emit("coach",{type:"axle",x:q.x,z:q.z,speed:q.speed,meters:q.meters,bridge:c.j.stage===3&&Math.abs(q.z-c.map.bridge.z)<c.map.bridge.length/2+1.1});
      }
    }
    if(c.follow){
      const next=pose(c,Math.min(c.end,c.d+1.32));
      const goal=point(next,next.a+driveSide(c)*Math.PI/2,1.96);
      g.target=gap>4.6?W.navigate(c,h,goal)[0]:goal;
    }
    if(c.d<c.end-.001)return false;
    q.speed=0;q.turn=0;
    if(!W.disk(c.site,h.x,h.z,.035)){c.hold=true;return false;}
    c.stopped=true;
    c.follow=false;
    c.path=[];
    g.target=g.sight=g.lock=null;
    return true;
  }
  return {axle,init,push,move,cancel,order,depart,follow,escort};
})();
if(typeof module!=="undefined")module.exports=FrostTeamster;
