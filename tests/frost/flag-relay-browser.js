"use strict";
// Observe real saves, keyboard controls, ground contact and rendered flight.
// No movement, flags, replay samples or clocks are written by the observer.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const PC = require("../../js/frost/desktop");
const { world, roundTrip } = require("./hunt-fixture");
function observe() {
  const poses = new WeakMap(),
    original = FrostRewind.record,
    run = (window.relayQA = {});
  function pose(ra) {
    const a = ra.bird,
      root = ra.root;
    if (!root.visible) return "";
    return JSON.stringify([
      root.matrix.elements.slice(),
      a.position.toArray(),
      a.rotation.toArray(),
      ra.ring.position.toArray(),
      ra.material.opacity,
      ra.draw.geometry.attributes.position.array.slice(5, 25),
    ]);
  }
  FrostRewind.record = (v) => {
    original(v);
    run.v = v;
    const ra = v.battleflag?.relay,
      t = v.rewind;
    if (!ra || !t) return;
    const shot = t.lead.at(-1) || t.clips.at(-1);
    if (!shot || poses.has(shot)) return;
    if (shot.relay !== ra.sample) throw Error("late relay sample");
    poses.set(shot, pose(ra));
  };
  run.seek = (which) => {
    const v = run.v,
      ui = v.frozen.review,
      shots = ui.tape.clips,
      ra = v.battleflag.relay;
    const flight = shots.filter((o) => o.relay && o.relay.t <= o.relay.duration);
    const rise = shots.find((o) => o.relay?.t > o.relay?.duration);
    const pick =
      which === 0
        ? shots.find((o) => !o.relay)
        : which === 1
          ? flight[Math.floor(flight.length / 2)]
          : rise;
    if (!pick)
      throw Error("no relay pose for " + which + " in " + JSON.stringify(shots.map((x) => x.relay?.t)));
    const seek = document.querySelector("#reviewSeek");
    seek.value = Math.round((pick.time - shots[0].time) * 1000);
    seek.dispatchEvent(new Event("input", { bubbles: true }));
    if (
      shots[ui.index] !== pick ||
      !ui.active ||
      ra.root.parent !== ui.group ||
      ra.sample !== pick.relay ||
      v.battleflag.root.visible
    )
      throw Error("overlapping courts at frame " + ui.index);
    if (poses.get(pick) !== pose(ra)) throw Error("a pose drifted at frame " + ui.index);
    return [ui.index, !!ra.root.visible, flight.length];
  };
}
async function play({ open, context, origin, key, ready, check, shot }) {
  const p = await open(context, "empty"),
    { s } = world(),
    pc = PC.fresh();
  assert(PC.setting(pc, "review", 1));
  s.flagstaff.level = 1;
  s.roost.wins[0] = 1;
  s.roost.score[0] = 4130;
  s.roost.stars[0] = 2;
  s.roost.style = 1;
  s.time = Date.now();
  s.sound = false;
  roundTrip(s);
  await p.evaluate(
    ({ key, s, pc, quality }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.tutorial", "true");
      localStorage.setItem("frost.pc.v1", JSON.stringify(pc));
      localStorage.setItem("frost.quality", quality);
    },
    { key, s, pc, quality: process.argv.includes("--fine") ? "fine" : "fast" }
  );
  await p.goto(origin);
  await ready(p);
  await p.evaluate(observe);
  const press = (k) => p.keyboard.press(k),
    wait = (f) => p.waitForFunction(f);
  const snapshot = () =>
    p.evaluate(() => {
      const v = window.relayQA.v,
        g = v.game,
        m = g.moot,
        b = m.field.flag,
        r = v.battleflag.relay;
      return {
        age: b?.age,
        wing: b?.wing,
        time: g.time,
        moved: m.relays,
        casts: m.casts,
        back: m.recalls,
        carried: b?.flying,
        x: b?.x,
        z: b?.z,
        hero: [g.h.x, g.h.z],
        release: r.sample?.t,
        rooted: r.root.parent === v.battleflag.root,
        err: v.gl.getContext().getError(),
      };
    });
  await press("Shift+t");
  await p.locator('#window[data-page="moot"]').waitFor();
  await press("2");
  await press("Enter");
  await p.locator("#mootOrders:visible").waitFor();
  await p.locator("#transition").waitFor({ state: "hidden" });
  await wait(() => window.relayQA.v?.game.time > 0.14);
  await press("z");
  await wait(() => {
    const b = window.relayQA.v.game.moot.field.flag;
    return b && !b.flying && b.age > 0.21;
  });
  await p.locator(".mh-lift:visible").waitFor();
  assert.match(await p.locator(".mh-lift").textContent(), /信隼移旗/);
  const start = await snapshot();
  assert(!start.wing && start.casts === 1 && !start.moved && start.rooted && !start.err);
  await p.mouse.move(425, 335);
  await p.keyboard.down("c");
  await wait(() => window.relayQA.v.flagAim?.show && window.relayQA.v.battleflag.mark.visible);
  if (!wide) await shot(p, "aim");
  await p.mouse.click(425, 335, { button: "right" });
  await p.keyboard.up("c");
  const cancel = await snapshot();
  assert(!cancel.wing && !cancel.moved);
  // With a large software-rendered canvas, two protocol round trips can
  // straddle multiple frames. Post the tap in one turn like buffered input.
  const target = await p.evaluate(() => {
    const g = window.relayQA.v.game;
    const path = FrostBattleflag.course(g, g.moot.field.flag, null);
    for (const type of ["keydown", "keyup"])
      document.body.dispatchEvent(
        new KeyboardEvent(type, {
          key: "c",
          code: "KeyC",
          bubbles: true,
          cancelable: true,
        })
      );
    return path?.to;
  });
  await wait(() => window.relayQA.v.game.moot.relays === 1);
  await wait(() => {
    const b = window.relayQA.v.game.moot.field.flag;
    return !b.flying && b.wing && b.age > b.wing.start + b.wing.duration + 0.12;
  });
  const done = await snapshot();
  assert.equal(done.casts, 1);
  assert.equal(done.moved, 1);
  assert(done.age >= start.age + done.wing.duration);
  assert.deepEqual([done.x, done.z], [done.wing.to.x, done.wing.to.z]);
  assert.deepEqual([done.x, done.z], [target.x, target.z]);
  assert(!(await p.locator(".mh-lift").isVisible()));
  await press("z");
  await wait(() => window.relayQA.v.game.moot.recalls === 1);
  await press("F3");
  await p.locator("#reviewBar").waitFor();
  const painted = () => wait(() => window.relayQA.v.frozen?.dirty === false);
  const seek = async (i) => {
    const status = await p.evaluate((i) => window.relayQA.seek(i), i);
    await painted();
    check();
    return status;
  };
  await painted();
  const stopped = await snapshot();
  const old = await seek(0);
  assert(!old[1]);
  const flying = await seek(1);
  assert(flying[1] && flying[2] >= 2);
  await shot(p, "flying");
  const landed = await seek(2);
  assert(landed[0] > flying[0] && landed[1]);
  await shot(p, "landed");
  assert.deepEqual(await seek(0), old);
  assert.deepEqual(await seek(1), flying);
  const seen = await snapshot();
  assert.equal(seen.time, stopped.time);
  assert.equal(seen.back, 1);
  assert.equal(seen.err, 0);
  await press("F3");
  await p.locator("#stillHud").waitFor({ state: "hidden" });
  await wait(() => window.relayQA.v.game.time > 0 && !window.relayQA.v.battleflag.relay.root.visible);
  const back = await snapshot();
  assert(back.rooted && !back.err && back.time > stopped.time && back.moved === 1);
  check();
  console.log("PASS C preview, cancelled and committed flights, contact, recall and F3 recovery", {
    old,
    flying,
    landed,
  });
}
const wide = process.argv.includes("--wide");
desktop(wide ? "relay-wide" : "relay", play, {
  width: wide ? 1536 : 960,
  height: wide ? 864 : 600,
  timeout: 82000,
}).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
