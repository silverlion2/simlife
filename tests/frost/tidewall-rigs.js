"use strict";
// Only initial campaign progress and PC preferences come from a fixture.
// Read each rendered frame, then scrub that same combat with F3.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const PC = require("../../js/frost/desktop");
const { route } = require("./lightkeeper");
const { hunt, clear, M, P, roundTrip } = require("./hunt-fixture");

function observe() {
  const frames = new WeakMap(),
    record = FrostRewind.record,
    state = (window.surfQA = {});
  FrostRewind.record = (v) => {
    record(v);
    if (!v.game.gale || !v.rewind) return;
    state.v = v;
    const shot = v.rewind.lead.at(-1) || v.rewind.clips.at(-1);
    const w = v.game.gale.tide,
      fx = v.galeFx?.surf;
    if (!w || !fx?.crest.visible || !shot || frames.has(shot) || w.time < 0) return;
    frames.set(shot, { front: FrostTidewall.front(w), notch: w.cut ?? 40, channel: w.gap, clockT: w.time });
  };
  state.back = (after) => {
    const v = state.v,
      ui = v.frozen.review,
      shots = ui.tape.clips;
    const wanted = shots.filter(
      (q, i) => i < shots.length - 1 && frames.has(q) && (frames.get(q).notch !== 40) === after
    );
    if (!wanted.length) throw Error("missing tide pose " + JSON.stringify(shots.map((f) => frames.get(f))));
    const selected = wanted[after ? 0 : wanted.length - 1];
    const seek = document.querySelector("#reviewSeek");
    seek.value = Math.round((selected.time - shots[0].time) * 1000);
    seek.dispatchEvent(new Event("input", { bubbles: true }));
    if (shots[ui.index] !== selected || !ui.active || v.galeFx.surf.root.visible)
      throw Error("live and replay overlap");
    const saved = frames.get(selected);
    const drawn = [...ui.batch.values()].filter((o) => o.visible && o.material.uniforms?.notch);
    if (drawn.length !== 2) throw Error("expected water and light, received " + drawn.length);
    for (const o of drawn)
      for (const [key, value] of Object.entries(saved)) {
        const u = o.material.uniforms[key];
        if (!u || Math.abs(u.value - value) > 1e-5) throw Error("drift: " + key);
        if (o.material === v.galeFx.surf.crest.material || u === v.galeFx.surf.uniforms[key])
          throw Error("mutable live uniform " + key);
      }
    return saved;
  };
}
async function checkTide({ open, context, key, origin, ready, act, check, shot }) {
  const { g } = route(),
    s = g.s;
  g.home();
  for (let zone = 0; zone < 3; zone++) hunt(g, { zone, standard: zone });
  const arts = M.arts
    .filter((a) => M.has(s, a.id))
    .map((a) => a.id)
    .slice(0, 2);
  for (let rank = 1; rank < 3; rank++) {
    assert(g.enterGale(rank, 0, arts));
    clear(g);
    g.home();
  }
  assert(P.choose(s, 1));
  s.time = Date.now();
  s.sound = false;
  roundTrip(s);
  const pc = PC.fresh();
  assert(PC.setting(pc, "review", 1));
  const p = await open(context, "empty");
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
  const press = (k) => p.keyboard.press(k);
  const frame = () =>
    p.evaluate(() => {
      const v = window.surfQA.v,
        g = v.game,
        r = g.gale,
        a = r.action;
      return {
        t: g.time,
        hp: g.h.hp,
        low: g.h.hp < g.attributes.hp * 0.65,
        enemy: r.owner.hp,
        result: g.result,
        motion: a && a.beat === 0 && a.span - a.t <= 0.48 ? a.motion : null,
        pole: !!g.moot.field.flag,
        wave: r.waves,
        through: r.tide?.through,
        split: r.splits,
        safe: r.sheltered,
        err: v.gl.getContext().getError(),
      };
    });
  await press("Shift+t");
  await act(p, "gale");
  await act(p, "glRank:3");
  await act(p, "glStart");
  await p.locator("#mootOrders").waitFor();
  await p.locator("#transition").waitFor({ state: "hidden" });
  await p.waitForFunction(() => window.surfQA.v?.game.time > 0.12);
  // Stop the initial ram with a flag. Do not race the threshold
  // unequipped or spend the entire first phase face-tanking its blows.
  await p.waitForFunction(() => window.surfQA.v.game.gale.action?.motion === "ram");
  await press("z");
  await p.waitForFunction(() => {
    const r = window.surfQA.v.game.gale;
    return r.breaks || r.action?.motion !== "ram";
  });
  await press("z");
  await p.keyboard.down("j");
  try {
    for (let i = 0; i < 128; ++i) {
      const f = await frame();
      if (f.result || f.wave) break;
      if (f.low) await press("f");
      if (f.pole) await press("z");
      if (f.motion === "ram" && f.enemy > 39000) await press("z");
      else if (f.motion) await press(["bolt", "tail", "ram"].includes(f.motion) ? "Shift" : "Space");
      await press(["q", "e", "r"][i % 3]);
      await p.waitForFunction((t) => {
        const g = window.surfQA.v.game;
        return g.result || g.gale.tide || g.time > t + 0.21;
      }, f.t);
      check();
    }
  } finally {
    await p.keyboard.up("j");
  }
  if ((await frame()).pole) await press("z");
  await press("z");
  const active = await frame();
  assert.equal(active.wave, 1, JSON.stringify(active));
  await p.waitForFunction(() => {
    const r = window.surfQA.v.game.gale;
    return r.tide?.hit || r.waves > 1;
  });
  const touch = await frame();
  assert.equal(touch.safe, 1, JSON.stringify(touch));
  await press("F3");
  await p.locator("#reviewBar").waitFor();
  const painted = () => p.waitForFunction(() => window.surfQA.v.frozen?.dirty === false);
  const at = async (cut) => {
    const q = await p.evaluate((after) => window.surfQA.back(after), cut);
    await painted();
    check();
    return q;
  };
  await painted();
  const still = await frame();
  const pre = await at(false),
    post = await at(true);
  assert(pre.front < post.front && pre.notch === 40 && Math.abs(post.notch) <= 10.5);
  await shot(p, "reflected");
  assert.deepEqual(await at(false), pre);
  assert.deepEqual(await at(true), post);
  assert.equal(still.err, 0);
  assert.deepEqual(await frame(), still);
  await press("F3");
  await p.locator("#stillHud").waitFor({ state: "hidden" });
  // A second crest crosses at a different angle. Recall the first
  // standard and use the free throw on the warning, before opening M.
  // Blocking on a fixed timestamp can miss a crossing near the far bank.
  await p.waitForFunction(() => window.surfQA.v.game.gale.tide?.repeat);
  if ((await frame()).pole) await press("z");
  await press("z");
  await p.waitForFunction(() => {
    const w = window.surfQA.v.game.gale.tide;
    return w?.repeat && w.time > 0.65;
  });
  await press("m");
  await p.locator('#window[data-page="mootField"]').waitFor();
  assert.match(await p.locator("#window").textContent(), /回潮/);
  await shot(p, "return");
  await press("m");
  if (still.low) await press("f");
  await press("Shift");
  await p.waitForFunction(() => {
    const g = window.surfQA.v.game;
    return g.result || !g.gale.tide;
  });
  const end = await frame();
  assert(
    end.t > still.t && end.wave === 2 && end.safe >= 1 && end.split >= end.safe && end.err === 0,
    JSON.stringify(end)
  );
  assert(!end.result, JSON.stringify({ still, end }));
  check();
  console.log("PASS both tides, live F3, split, shelter and return", { pre, post, end });
}
desktop("tidewall", checkTide, { width: 1032, height: 648, timeout: 115000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
