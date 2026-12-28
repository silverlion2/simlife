"use strict";
const test=require("node:test"), assert=require("node:assert/strict");
const C=require("../../js/frost/counterweight");
const {hypot,sin,cos,PI,abs}=Math;
const near=(a,b,tol=1e-9)=>assert.ok(abs(a-b)<=tol,a+" != "+b);
const pivot={x:-9.3,z:59.2};
function aim(kind,range,yaw) {
  const goal={x:pivot.x+sin(yaw)*range,y:0.135,z:pivot.z+cos(yaw)*range};
  return C.aim(pivot,goal,kind);
}
function world(p) {
  return {x:pivot.x+p.pouch.z*sin(p.yaw),y:C.platform+p.pouch.y,z:pivot.z+p.pouch.z*cos(p.yaw)};
}
test("A sling and its ballistic round share the release position and tangent",()=>{
  for(const range of [8,13.677,22,37,41,45]) for(const kind of [0,1,2]) for(let i=0;i<17;i++) {
    const yaw=i*PI/8-PI, line=aim(kind,range,yaw);
    const from=yaw>=0?-PI+0.29:PI-0.36;
    const hand=t=>world(C.pose({line,t,from}));
    const release=hand(C.wind), goal=C.at(line,line.flight);
    const h=1e-7, before=hand(C.wind-h), after=hand(C.wind+h);
    for(const k of ["x","y","z"]){
      near(release[k],line[k]);
      near(goal[k],line.goal[k]);
      near((after[k]-before[k])/(2*h),line["v"+k],0.000015);
    }
    const summit=line.vy/C.gravity;
    assert(summit>0 && summit<line.flight);
    near(C.at(line,summit).vy,0);
    near(C.at(line,summit).y,line.y+line.vy**2/(2*C.gravity));
    assert.deepEqual(C.at(line,line.flight+2),goal);
    assert.deepEqual(C.at(line,-1),C.at(line,0));
  }
});
test("The leather clears the deck, the weight hangs from the pin and the rope cannot stretch",()=>{
  const dist=(a,b)=>hypot(a.y-b.y,a.z-b.z);
  const pin={y:C.axle,z:0}, rest=C.pose(null);
  for(const range of [8,16.25,29,45]) for(const kind of [0,1,2]) {
    const line=aim(kind,range,-2.99), from=3.06;
    for(let i=0;i<=1092;i++) {
      const t=C.span*i/1092, p=C.pose({...line,from,t});
      near(dist(pin,p.tip),C.beam);
      near(dist(pin,p.joint),C.tail);
      near(dist(p.tip,p.pouch),C.rope);
      near(dist(p.joint,p.box),C.hang);
      assert(p.pouch.y>=C.track-1e-8&&p.box.y>0.76);
      const {z,y}=p.pouch;
      const arm=Math.min(C.beam,Math.max(-C.tail,sin(p.arm)*(y-C.axle)-cos(p.arm)*z));
      assert(hypot(arm*cos(p.arm)+z,y-C.axle-arm*sin(p.arm))>0.47);
      assert(p.yaw>=from-1e-8 && p.yaw<from+0.25,"long rotation");
      if (t>=C.wind) near(p.load,0);
      if (i===0||i===1092) {
        near(dist(rest.box,p.box),0);
        near(dist(rest.pouch,p.pouch),0);
        near(p.free,0);
      }
    }
  }
});
test("Restarting at a paused timestamp gives the same shot at 30, 60 and 144 Hz",()=>{
  const line=aim(1,35.1,1.24);
  const frames=fps=>{
    const action={...line,from:-0.59,t:0};
    const keys=[];
    for(let i=0;i<fps*4.5;i++){
      const p=C.pose(action);
      if(i%(fps/6)===0) keys.push([p.pouch.y,p.box.z,C.at(line,action.t-C.wind).y]);
      action.t+=1/fps;
    }
    return keys;
  };
  const ref=frames(60);
  for (const rate of [30,144]) frames(rate).forEach((p,i)=>p.forEach((v,j)=>near(v,ref[i][j])));
});
