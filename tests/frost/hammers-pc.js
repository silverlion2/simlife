"use strict";
// A paid lot, a paid work order and its projected shift. No changes to
// scene transforms, worker clocks or stock while framing these pictures.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model"), B = require("../../js/frost/borough"), C = require("../../js/frost/civic");
const { metropolis } = require("./metropolis");
const desktop = require("./pc-fixture");
const small = process.argv.includes("--small"), width = small ? 960 : 1536, height = small ? 540 : 960;
const at = B.index(5,4);
function shift(kind=0) {
  const g = metropolis(), s = g.s;
  const q = B.quote(s,[...B.avenue(8,0,8,6),...B.avenue(4,6,11,6),B.place(at,19),{op:"rise",at},{op:"rise",at}]);
  assert(C.develop(g,q));
  if (kind>=0) assert(B.engine.commit(g,B.engine.quote(g,kind)));
  const l = C.outlook(s,F.route(s)).result.ledger.south.by.get(at);
  assert(l.open && l.team===4);
  assert.equal(l.workshop?.kind ?? -1,kind);
  assert.deepEqual(F.load(JSON.stringify(s),s.time),s);
  return s;
}
module.exports = {shift,at};

async function run({ context, origin, key, open, ready, shot, check, saved }) {
  const s = shift(1), p = await open(context,"empty");
  s.time = Date.now();
  await p.clock.setFixedTime(s.time);
  await p.evaluate(([k,state,quality])=>{
    localStorage.setItem(k,JSON.stringify(state));
    localStorage.setItem("frost.quality",quality);
  },[key,s,small?"fast":"fine"]);
  await p.goto(origin);
  await ready(p);
  check();
  await p.evaluate(at=>{
    const base = Art.hammers.step;
    Art.hammers.step = (d,dt,v=d.view) => {
      base(d,dt,v);
      window.forgeState = () => {
        const shop = d.life.getObjectByName("军械坊锻台");
        const p = shop?.position;
        const light = shop?.getObjectByName("飞鳞")?.material.uniforms;
        const head = shop?.getObjectByName("落锤");
        const lid = shop?.getObjectByName("压杆");
        const l = d.work.by.get(at);
        return {
          shop:shop?.visible, selected:d.selected, team:l?.team, order:l?.workshop?.kind, mood:v.mood,
          street:!d.pose, spot:d.pose && p && Art.survey.project(d,p.x,p.z,4.121),
          time:light?.time.value, since:light?.since.value, strike:head?.rotation.x, air:lid?.rotation.x,
          labor:!!shop?.getObjectByName("鼓风工"),
        };
      };
    };
  },at);
  const press = k=>p.keyboard.press(k), read = ()=>p.evaluate(()=>window.forgeState());
  async function pose(name) {
    await p.mouse.move(3,5);
    await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const state = await read();
    console.log(name,JSON.stringify(state));
    await shot(p,name);
    check();
    assert.equal(state.order,1);
    assert(state.shop && state.team===4 && state.labor && Number.isFinite(state.strike));
    return state;
  }
  await press("F6");
  await p.waitForFunction(()=>window.forgeState?.().shop);
  const {spot} = await read();
  await p.mouse.dblclick(spot.x,spot.y);
  const first = await pose("bay");
  assert.equal(first.selected,at);
  await press("j");
  await p.waitForFunction(()=>window.forgeState?.().street);
  const walk = await pose("street");
  await press("h");
  await press("l");
  const change = await pose("hearth");
  assert.notEqual(change.mood,walk.mood);
  await press("l");
  const night = await pose("coals");
  assert(night.time>walk.time && night.air!==walk.air && night.strike!==walk.strike);
  if (process.argv.includes("--study")) {
    // Frame the actual turning point. The renderer and the clock run on
    // while the browser reads the back buffer.
    await press("=");
    const seek = async phase => {
      const start=(await read()).time;
      await p.waitForFunction(([phase,start])=>{
        const {since,time}=window.forgeState();
        // A very slow software compositor can miss a narrow exposure.
        // Use the next real cycle without changing the actor clock.
        return (phase==="lift" ? since>.312 && since<.625 : since>.736 || since===0)
          || time>=start+1.092;
      },[phase,start]);
    };
    await seek("hit");
    await shot(p,"embers");
    await press("l");
    await seek("lift");
    await shot(p,"rise");
    await seek("hit");
    await shot(p,"blow");
  }
  assert.deepEqual((await saved(p)).civic.engine,s.civic.engine);
  console.log("Paid foundry",s.level);
  check();
}
if (require.main===module) desktop("hammers-pc-"+width,run,{width,height,timeout:123000}).catch(e=>{
  console.error(e);
  process.exitCode = 1;
});
