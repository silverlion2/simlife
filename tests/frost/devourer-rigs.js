"use strict";
// Save the ordinary campaign progress up to the cape in a private PC
// profile. From the title screen on, use the shipped UI, input, camera,
// renderer and combat clock. The probe only observes completed frames.
const assert = require("node:assert/strict");
const desktop = require("./pc-fixture");
const PC = require("../../js/frost/desktop");
const { route } = require("./lightkeeper");
const { hunt, roundTrip } = require("./hunt-fixture");

function observe() {
  const clips = new WeakMap();
  const record = FrostRewind.record;
  const state = (window.rayStudy = {});
  function sample(ray) {
    const d = ray.userData,
      skin = d.hitSurface;
    const position = skin.geom.attributes.position.array;
    const samples = [];
    for (const { joint, offset, p } of skin.parts) {
      if (!["Pectoral membrane", "Split gunwale", "Lightning hook", "Torn ensign"].includes(joint.name))
        continue;
      // Measure the final skinned vertices, not just the solver's targets.
      const step = 3 * Math.max(1, Math.round(p.length / 96));
      for (let j = offset; j < offset + p.length; j += step)
        samples.push(position[j], position[j + 1], position[j + 2]);
    }
    for (const n of [...d.hooks, ...d.wingTips, d.tailTip, d.mouth])
      samples.push(...n.getWorldPosition(new Art.T.Vector3()).toArray());
    return {
      samples,
      energy: skin.draw.material.uniforms.surge.value.toArray(),
      lamps: d.hooks.map((h) => {
        const o = h.getObjectByName("Charge");
        return o.visible ? o.material.opacity : 0;
      }),
    };
  }
  FrostRewind.record = (v) => {
    record(v);
    if (!v.game.gale || !v.rewind) return;
    const e = v.game.gale.owner;
    if (!v.units.has(e)) return;
    state.v = v;
    const clip = v.rewind.lead.at(-1) || v.rewind.clips.at(-1);
    if (!clip || clips.has(clip)) return;
    const { motion, beat, u, side } = e;
    const cue = v.galeFx.group;
    const warning = cue?.visible ? cue.children[0]?.geometry : null;
    clips.set(clip, { motion, beat, u, side, warning, ...sample(v.units.get(e)) });
  };
  state.afterHit = (name) => {
    const g = state.v?.game;
    return (
      !!g &&
      (g.result ||
        (g.gale.owner.motion === name && g.gale.owner.beat === "recover" && g.gale.owner.u > 0.48))
    );
  };
  state.visit = (motion, beat, u) => {
    const v = state.v,
      r = v.frozen.review,
      frames = r.tape.clips;
    const check = (x, why) => {
      if (!x) throw new Error(motion + " " + beat + " " + why);
    };
    const ray = v.units.get(v.game.gale.owner);
    let target,
      dist = Infinity;
    for (const f of frames) {
      const p = clips.get(f);
      if (!p || p.motion !== motion || p.beat !== beat) continue;
      if (Math.abs(p.u - u) < dist) {
        target = f;
        dist = Math.abs(p.u - u);
      }
    }
    check(target && dist < 0.36, "no recorded sample near " + u);
    const before = clips.get(target);
    const rail = document.getElementById("reviewSeek");
    rail.value = Math.round(1000 * (target.time - frames[0].time));
    rail.dispatchEvent(new Event("input", { bubbles: true }));
    check(frames[r.index] === target && r.active, "rail did not restore the requested frame");
    check(!v.galeFx.group?.visible, "live warning overlapped replay");
    if (before.warning)
      check(
        target.effects.entries.some((f) => f.source.geometry === before.warning),
        "lost warning"
      );
    const after = sample(ray);
    check(after.samples.length > 1000, "missing membrane or armoured vertices");
    const delta = (k) => Math.max(...before[k].map((v, i) => Math.abs(v - after[k][i])));
    const geometry = delta("samples"),
      intensity = Math.max(delta("energy"), delta("lamps"));
    check(geometry < 0.00015, "wing, sail or hook drift " + geometry);
    check(intensity < 0.00001, "light drift " + intensity);
    check(ray.userData.hitSurface.draw.material.uniforms.knight.value.w === 0, "dither in portrait");
    return {
      u: +before.u.toFixed(3),
      charge: +after.energy[0].toFixed(3),
      lamp: after.lamps[before.side < 0 ? 0 : 1],
      geometry,
      intensity,
      samples: after.samples.length / 3,
      bytes: r.tape.bytes,
      warning: !!before.warning,
    };
  };
}

async function run({ open, key, check, context, ready, origin, act, shot }) {
  const { g } = route();
  g.home();
  for (let zone = 0; zone < 3; zone++) hunt(g, { zone, standard: zone });
  const s = g.s;
  s.sound = false;
  s.time = Date.now();
  roundTrip(s);
  const preferences = PC.fresh();
  assert.equal(preferences.review, 0);
  assert(PC.setting(preferences, "review", 1));
  const p = await open(context, "empty");
  await p.evaluate(
    ({ key, s, preferences }) => {
      localStorage.setItem(key, JSON.stringify(s));
      localStorage.setItem("frost.pc.v1", JSON.stringify(preferences));
      localStorage.setItem("frost.quality", "fast");
      localStorage.setItem("frost.tutorial", "true");
    },
    { key, s, preferences }
  );
  await p.goto(origin);
  await ready(p);
  await p.evaluate(observe);
  const press = (key) => p.keyboard.press(key);
  await press("Shift+t");
  await act(p, "gale");
  await act(p, "glStart");
  await p.locator("#mootOrders").waitFor();
  check();
  const when = (name) => p.waitForFunction((n) => window.rayStudy.afterHit(n), name);
  const painted = () => p.waitForFunction(() => window.rayStudy.v.frozen?.dirty === false);
  const clock = () =>
    p.evaluate(() => {
      const { game, gl } = window.rayStudy.v;
      const { h, gale, time } = game;
      return [time, h.hp, h.x, h.z, gale.owner.hp, gl.getContext().getError()];
    });
  for (const motion of ["vortex", "bolt"]) {
    await when(motion);
    assert.equal(await p.evaluate(() => window.rayStudy.v.game.result), null);
    await press("F3");
    await p.locator("#reviewBar").waitFor();
    await press("Tab");
    await painted();
    await press("v");
    await painted();
    assert.match(await p.textContent("#stillTitle"), /吞帆鳐/);
    assert.match(await p.textContent("#stillSite"), /沉帆海岬/);
    const start = await clock();
    const study = async (beat, u) => {
      const q = await p.evaluate((a) => window.rayStudy.visit(...a), [motion, beat, u]);
      await painted();
      check();
      return q;
    };
    // The four-second rolling record keeps at most 1.72 s of lead-in
    // before impact. A long vortex may lose its earliest wind-up.
    const spent = await study("recover", 0.12);
    const active = await study("strike", motion === "bolt" ? 0.26 : 0.41);
    await shot(p, motion);
    const before = await study("wind", 0.87);
    const again = await study("strike", motion === "bolt" ? 0.26 : 0.41);
    assert.deepEqual(active, again, "second visit to the same instant");
    assert(!spent.warning && before.warning);
    assert(spent.charge === 0 && before.charge > 0.55 && active.charge > 0.52);
    if (motion === "bolt") assert(before.lamp > 0.54 && active.lamp > 0.32);
    assert.equal(start.at(-1), 0);
    assert.deepEqual(await clock(), start, "combat advanced or WebGL failed during review");
    console.log("PASS headland F3", motion, { spent: spent.charge, before: before.charge, active });
    await press("F3");
    await p.locator("#stillHud").waitFor({ state: "hidden" });
    check();
  }
}

desktop("devourer", run, { source: true, width: 1136, height: 706, timeout: 240000 }).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
