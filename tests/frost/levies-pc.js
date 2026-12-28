"use strict";
// A real six-person watch from the town receipts, viewed through the
// campaign desk. No edited battle state or camera movement by script.
const assert = require("node:assert/strict");
const F = require("../../js/frost/model");
const { assemble } = require("./levies-rigs");
const desktop = require("./pc-fixture");
const large = process.argv.includes("--large"), small = process.argv.includes("--small");
const maul = process.argv.includes("--maul");
const contact = maul || process.argv.includes("--contact");
const light = process.argv.includes("--dusk");
const photos = light || process.argv.includes("--photos");
const width = large ? 1536 : small ? 960 : 1280, height = small ? 540 : width * .625;
async function run({ context, origin, key, open, ready, saved, shot, check }) {
  const s = assemble(), p = await open(context, "empty");
  s.time = Date.now();
  assert.deepEqual(F.load(JSON.stringify(s),s.time),s);
  console.log("Paid guard at level",s.level);
  await p.clock.setFixedTime(s.time);
  await p.evaluate(([key, state, tier]) => {
    localStorage.setItem(key, JSON.stringify(state));
    localStorage.setItem("frost.quality", tier);
  }, [key,s,small ? "fast" : "fine"]);
  await p.goto(origin);
  check();
  await ready(p);
  const press = (k) => p.keyboard.press(k);
  const settle = () => p.evaluate(() => new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await p.evaluate(() => {
    const step = Art.levies.step;
    Art.levies.step = (d,r,dt) => {
      step(d,r,dt);
      const live = d.life;
      window.levyState = () => {
        const selected = d.sally?.focus, pick = r.guards.find(u => u.id === selected);
        const root = live.getObjectByName("南堤闸卫");
        let actors = 0, calls = 0, tris = 0;
        root?.traverseVisible(o => {
          if (o.userData.guard != null) actors++;
          if (!o.isMesh) return;
          calls++;
          tris += o.geometry.index.count / 3;
        });
        const beach = [0,1].map(i=>FrostSallyMarks.pt(d,FrostBorough.point(FrostBorough.index(i,6))));
        return {
          swing:pick?.action?.kind, impact:pick?.action?.fired, beach, mood:d.view.mood, used:pick?.used, repaired:r.restored, stunned:r.foes.filter(e=>e.hp>0 && e.stun>0).length,
          selected, at: pick?.at, role:pick?.role, actors, calls, tris, phase:r.phase,
          live:!!d.sally, paused:r.paused, hidden:d.sally?.clean, followed:d.sally?.follow?.id,
          h:d.pose.h, t:r.time,
        };
      };
    };
  });
  const read = () => p.evaluate(() => window.levyState());
  async function sun(index) {
    for (let i=0;i<2 && (await read()).mood !== index;i++) await press("l");
    assert.equal((await read()).mood,index);
  }
  async function expose(name) {
    await p.mouse.move(5, 5);
    await settle();
    await shot(p,name);
    const row = await read();
    console.log(name, row);
    assert.equal(row.actors,6);
    assert(row.calls <= 26 && row.tris < 161000);
    return row;
  }
  await press("F6");
  await p.locator('#southHud [data-sq="sally"]:visible').first().waitFor();
  await press("F5");
  await p.locator('[data-sq="garrison:1"]:visible').first().click();
  await p.waitForFunction(() => window.levyState?.().actors === 6);
  assert.equal((await read()).phase,"plan");
  if (contact) {
    await press("Home");
    const key = maul ? "5" : "1";
    await press(key);
    const pos = (await read()).beach[0];
    await p.mouse.click(pos.x,pos.y);
    assert.equal((await read()).at,102);
    await press("c");
    await press("q");
    await press("=");
    await press("=");
    await press("h");
    await press("t");
    await press("t");
    await sun(0);
    await press("Space");
    await p.waitForFunction(()=>window.levyState().impact);
    await press("Space");
    const edge = await expose("edge");
    assert(edge.paused && edge.hidden && edge.impact && edge.t < .56);
    assert.equal(edge.role,maul ? 1 : 2);
    assert.equal(edge.swing,"strike");
    await press("e");
    await press("e");
    await sun(1);
    const opposite = await expose("broadside");
    assert.equal(edge.t,opposite.t);
    await press("h");
    return leave();
  }
  await press("3");
  await press("c");
  for (let i=0;i<4;i++) await press("=");
  if (light) await sun(0);
  const a = await expose("tower");
  assert.equal(a.selected,0);
  assert.equal(a.followed,0);
  assert.equal(a.at,23);
  await press("h");
  if (light) {
    await expose("sentry");
    await sun(2);
  }
  await press("e");
  const b = await expose("tower-clean");
  assert(b.hidden && b.t === 0);
  await press("h");
  if (photos) {
    // Place a shield on the actual western landing, then put the
    // carpenter exactly one street behind it before opening the wave.
    await press("Home");
    if (light) await sun(0);
    for (const [id, cell] of [[1,0],[5,1]]) {
      await press(String(id));
      const pos = (await read()).beach[cell];
      await p.mouse.click(pos.x,pos.y);
      assert.equal((await read()).at,102+cell);
    }
  }
  await press("1");
  await press("c");
  if (photos) {
    await press("q");
    await press("=");
    await press("=");
  }
  const shield = await expose("shield");
  assert.equal(shield.role,2);
  if (photos) {
    // Request a real tactical pause. Only the shipped function updates
    // r.time; the observer never writes simulation time, controls or poses.
    const stop = async (t) => {
      await press("Space");
      await p.waitForFunction(t=>window.levyState().t>=t,t);
      await press("Space");
      assert((await read()).paused);
    };
    await press("h");
    if (light) {
      await press("t");
      await press("t");
    }
    await stop(light ? .315 : .33);
    await expose("shield-strike");
    await stop(light ? 1.156 : 1.184);
    await expose("repair");
    await press("5");
    await press("c");
    await press("=");
    await press("=");
    await expose("hammer");
    await press("1");
    await press("c");
    await press("e");
    await press("e");
    await press("=");
    await press("=");
    await stop(2.115);
    await press("r");
    assert((await read()).used === 1);
    if (light) {
      const signal = await expose("shield-order");
      await stop(signal.t + .009);
    } else await stop(2.316);
    const hit = await expose("shield-impact");
    assert(hit.repaired > 0 && hit.stunned > 0);
    await press("h");
  } else {
    await press("Space");
    await p.waitForFunction(() => window.levyState().t > .08);
    await press("Space");
  }
  await press(photos ? "5" : "2");
  await press("c");
  assert.equal((await read()).role,1);
  const post = await expose("carpenter");
  assert(post.paused && post.t > 0);
  const same = await read();
  assert.equal(same.t,post.t);
  await leave();
  async function leave() {
    await press("Escape");
    await p.locator('[data-sally="return"]:visible').first().click();
    await p.waitForFunction(() => !window.levyState().live);
    assert.equal((await read()).actors,0);
    assert.deepEqual((await saved(p)).bastion.muster,s.bastion.muster);
    check();
  }
}
desktop((maul ? "levies-maul-" : contact ? "levies-hit-" : light ? "levies-dusk-" : "levies-pc-") + width,run,{width,height,timeout:138000}).catch(err=>{
  console.error(err);
  process.exitCode=1;
});
