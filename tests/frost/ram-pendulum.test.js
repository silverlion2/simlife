"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const P = require("../../js/frost/ram-pendulum");
const A = require("../../js/frost/raid-arms");
const near = (x, y) => assert(Math.abs(x - y) < 1e-10, x + " != " + y);

for (const action of ["rush", "smash"]) {
  const span = A.about[action], ends = {wind:span[0], strike:span[1], recover:span[2]};
  function pose(phase, u) {
    const duration = ends[phase];
    return { x: -0.217, z: 7.48, angle: -0.821,
      plunderState: { action, phase, age: duration*u, duration } };
  }
  test(action + " follows both bearings to the live collision point", () => {
    const at = action === "rush" ? 0.22 : 0.58;
    const nose = P.point(pose("strike",at));
    near(nose.z,2.18);
    near(nose.y,1.1708019327151846);
    near(P.stroke(pose("wind",1)),P.stroke(pose("strike",0)));
    near(P.stroke(pose("strike",1)),P.stroke(pose("recover",0)));
    near(P.stroke(pose("recover",1)),0);
    for (const phase of ["wind","strike","recover"]) {
      let prior = P.stroke(pose(phase,0));
      for (let i = 0; i <= 360; i++) {
        const u = i / 360, e = pose(phase,u);
        Object.freeze(e.plunderState);
        const p = P.point(Object.freeze(e));
        near(Math.hypot(p.z-P.snout,p.y-P.fulcrum),P.span);
        assert(p.y>1.032 && p.y<1.204 && p.z>1.129 && p.z<=2.181);
        const hit = A.head(e);
        near(hit.x,e.x+Math.sin(e.angle)*p.z);
        near(hit.z,e.z+Math.cos(e.angle)*p.z);
        near(hit.y,p.y);
        const s = P.stroke(e);
        if (phase==="wind") assert(s<=prior+1e-11);
        if (phase==="strike" && u<=at) assert(s>=prior-1e-11);
        if (phase==="strike" && action==="rush" && u>=at) near(p.z,nose.z);
        prior = s;
      }
    }
  });
}
test("idle preview and an unstarted phase both cover the relaxed ram", () => {
  for (const e of [{}, {plunderState:{phase:"march",pace:0}}, {plunderState:{phase:"wind",duration:0}}]) {
    near(P.stroke(e),0);
    near(P.point(e).y,P.fulcrum-P.span);
  }
});

test("a caught winding drum returns from the actual offset at every simulation rate", () => {
  let count = 0;
  for (const action of ["smash","rush"]) for (const hz of [24,30,60,144]) {
    for (const [phase,duration] of [["wind",.86],["strike",.42],["recover",.72]]) {
      for (let frame=0; frame<=duration*hz; frame++) {
        const e={plunderState:{action,phase,duration,age:frame/hz}};
        const stopped = P.point(e), caught = A.headStroke(e);
        for (const phase of ["open","recover"]) {
          const f={plunderState:{action,phase,duration:phase==="open"?1.82:.38,age:0,caught}};
          near(P.point(f).z,stopped.z);
          near(P.point(f).y,stopped.y);
          f.plunderState.age=f.plunderState.duration;
          near(P.stroke(f),0);
          count++;
        }
      }
    }
  }
  assert(count>1800);
});

test("both live strikes recoil from real contact and leave the hero armour finite", () => {
  const G = require("../../js/frost/grainbook");
  const F = require("../../js/frost/model");
  const {beginner,build} = require("./sally-run");
  const initial = beginner();
  build(initial,G.site(initial.s));
  const at = initial.s.civic.south.tiles.find(t=>t.k===20).at;
  const hits = [];
  let points=0, returned=false;
  function onClash(type,p) {
    if(type==="raidClash"&&p.to==="hero"&&(p.kind==="rush"||p.kind==="smash"))hits.push(p);
  }
  const g = new F.World(F.load(JSON.stringify(initial.s),initial.s.time),onClash,()=>.41);
  assert(g.enterRaid(at));
  for(let i=0;i<1800&&!g.result;i++) {
    if(!returned&&g.wave===2&&g.raid.rest>0) {
      g.click({x:0,z:-9.648});
      returned=true;
    }
    if(!returned&&!g.raid.ram) {
      if (g.nearest(g.h,4.6)) g.use(1);
      g.use(3);
      g.use(2);
      g.use(0);
      if(g.h.hp<.55*g.attributes.hp&&g.h.pots)g.use(5);
    }
    if(hits.length) {
      if(g.nearest(g.h,4.6))g.use(1);
      g.use(0);
    }
    const hp=g.h.hp, previous=hits.length;
    g.step(1/60);
    if(!g.h.reaction?.hit?.incoming)continue;
    const {point,incoming} = g.h.reaction.hit;
    for(const key of ["speed","vertical","x","y","z","push","edge","normal"])
      assert(Number.isFinite(point[key]),"invalid impact "+key);
    if(g.h.flex)for(const key of ["vx","vy","vz","vr"])
      assert(Number.isFinite(g.h.flex[key]),"invalid armour response "+key);
    points++;
    if(previous<hits.length) {
      const ram=g.raid.ram, face=A.head(ram), contact=hits.at(-1);
      near(face.x,contact.x);
      near(face.y,contact.y);
      near(face.z,contact.z);
      near(P.stroke(ram),ram.plunderState.caught);
      assert(hp>g.h.hp);
      assert.equal(incoming.id,2);
      assert(point.thrust);
      assert(Math.cos(point.normal-incoming.angle)>0,"strike landed behind the hero");
      if(contact.kind==="smash"){
        // This thrust meets the armour before the beam reaches its
        // theoretical travel limit. The rebound starts right here.
        assert(P.point(ram).z<2.04);
        break;
      }
    }
  }
  assert(points>0);
  assert.deepEqual(hits.map(p=>p.kind),["rush","smash"]);
});
