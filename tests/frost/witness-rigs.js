"use strict";
// Stage the two discovered stones, then play an actual crossing with one
// press. Run the opt-in recorder through live, historical and solo poses.
const desktop = require("./pc-fixture");

async function exercise({ id, rank, hz, follow }) {
  const $ = (id) => document.getElementById(id);
  const check = (ok, label) => {
    if (!ok) throw Error([id, rank, hz, label].join(" / "));
  };
  await Art.ready();
  localStorage.setItem("frost.quality", "fine");
  for (const k of ["loading", "entryHaven", "hud"]) $(k).hidden = true;
  const S = FrostSpoor,
    O = FrostOutlands,
    R = FrostRewind;
  const captures = [];
  let v;
  function world(callback) {
    let seed = 8315;
    const g = new Frost.World(
      Frost.initial(0),
      callback,
      () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
    );
    check(g.roam(), "roam");
    const b = g.s.range;
    for (const p of O.R.sites) if (p.kind === "cairn" && p.zone === id) b.done[p.id] = b.seen[p.id] = 1;
    if (rank) b.stars[id] = 1;
    const l = S.lairs[id];
    Object.assign(g.h, { x: l.x, z: l.z + 3.9, angle: Math.PI });
    g.range.sun = b.sun = [0.69, 0.25, 0.765][id];
    O.remember(g);
    return g;
  }
  const g = world((name, p) => v?.event(name, p)),
    twin = world(() => {});
  const digest = (g) =>
    JSON.stringify([
      g.h.x,
      g.h.z,
      g.h.hp,
      g.h.cd,
      g.h.pots,
      g.h.angle,
      g.enemies.map((e) => [e.x, e.z, e.hp, e.angle]),
      g.time,
      g.tally,
      g.s,
    ]);
  v = new FrostView(g, $("world"), $("effects"));
  v.pc = FrostPC.fresh();
  if (follow && !v.chase) FrostPursuit.start(v);
  if (!follow && v.chase) FrostPursuit.stop(v);
  v.feedback = id === 1 ? 0 : 2;
  const hunt = S.begin(g, id, rank);
  check(hunt && S.begin(twin, id, rank), "challenge");
  let warning = Infinity,
    gold = Infinity,
    command = "",
    peak = 0,
    steps = 0;
  const dt = 1 / hz;
  const step = () => {
    const t = steps++ * dt;
    if (hunt.cast) warning = Math.min(t, warning);
    if (S.signing(hunt.cast)) gold = Math.min(t, gold);
    const next =
      t >= gold + 0.31
        ? "tap"
        : t >= gold + 0.2
          ? "dash"
          : t >= warning + 0.2 && t < warning + 0.7
            ? "walk"
            : "";
    for (const w of [g, twin]) {
      if (command !== next) {
        if (next === "walk") w.direction(id === 1 ? 0 : 1, id === 1 ? 1 : 0);
        else if (next === "dash") {
          w.direction(id === 2 ? -1 : 0, id === 2 ? 0 : -1);
          check(w.use(4), "dodge");
        } else w.direction(0, 0);
        if (next === "tap") {
          check(w.h.dash > 0, "press during travel");
          FrostRhythm.strike(w, null, true);
        }
      }
      w.step(dt);
      FrostRhythm.tick(w, dt, dt);
    }
    command = next;
    v.draw(dt, true);
    if (v.rewind) peak = Math.max(peak, v.rewind.bytes);
    check(peak <= R.byteLimit, "history budget");
  };
  for (let i = 0; i < 6; i++) step();
  check(!v.rewind && !R.available(v), "off by default");
  check(FrostPC.setting(v.pc, "review", 1), "enable");
  while (steps * dt < 3.58) step();
  check(hunt.traced === 1 && R.available(v), "crossing not recorded " + hunt.traced);
  check(digest(g) === digest(twin), "state diverged");
  const clips = v.rewind.clips;
  const labels = FrostWitness.phases(clips);
  const actor = v.units.get(hunt.foe);
  const row = v.rangeSpoor.userData.spoor[id];
  const before = digest(g);
  const live = {
    fibre: row.fibre,
    volley: row.volley,
    regalia: row.regalia.matrix.clone(),
    body: v.hero.position.clone(),
    foe: actor.position.clone(),
    light: v.light.position.clone(),
    power: v.light.intensity,
  };
  check(v.rewind.enemies.length === 1, "bystanders included");
  check(v.rewind.clips[0].time <= gold + 0.02, "no lead " + v.rewind.clips[0].time);
  const show = async (key) => {
    FrostStill.draw(v);
    check(!v.gl.getContext().getError(), key + " gl");
    const a = $("stillHud").querySelector("header").getBoundingClientRect();
    const b = $("reviewHead").getBoundingClientRect();
    check(
      a.right <= b.left + 8 && b.right <= innerWidth && b.bottom < innerHeight * 0.53,
      "collision " + [a.right, b.left, b.right, b.bottom]
    );
    captures.push(key);
    await window.capture(key);
  };
  const act = (cmd) => FrostStill.act(v, cmd);
  v.cameraStep(0);
  FrostStill.start(v);
  const p = v.frozen,
    ui = p.review;
  check(ui && ui.tape.keeper && !$("reviewWitness").hidden, "no UI");
  const cue = (label) => {
    const i = labels.findIndex((m) => m.label === label);
    check(i >= 0, "missing " + label + " in " + JSON.stringify(labels));
    check($("reviewPhases").children[i].dataset.act === "still:beat" + i, "no marker");
    act("beat" + i);
    check(ui.index === labels[i].i && ui.course && ui.chart.visible, "wrong frame");
  };
  act("course");
  check(ui.active && ui.keeper && !v.rangeSpoor.visible && ui.chart.visible, "no historical cast");
  cue("金纹");
  check(ui.keeper.volley.userData.stages[0].stripe.material.uniforms.gilt.value === 1, "missing gold");
  check(ui.keeper.regalia.visible, "no crest");
  const points = ui.chart.geometry.attributes.position;
  const u = v.rangeGround.userData.highlands;
  check(points.count > 0, "empty path");
  // The original heightfield, the posed character and the trail must
  // agree even at the owl, several metres above sea level.
  const beforeY = points.array.slice();
  Art.hills.render(v, v.camera, () => {
    for (let i = 0; i < points.count; i++) {
      const y = u.altitude(points.getX(i), points.getZ(i));
      check(Math.abs(points.getY(i) - y - 0.082) < 1e-5, "grounded path");
    }
  });
  check(
    beforeY.every((n, j) => n === points.array[j]),
    "accumulated terrain lift"
  );
  await show("gold");
  const edges = ui.keeper.volley;
  cue("踏印");
  check(ui.keeper.fibre.visible && edges === ui.keeper.volley, "footstep or geometry");
  check($("reviewTravel").textContent.includes("踏印"), "no timing");
  await show("turn");
  cue("追斩");
  check($("reviewTravel").textContent.includes("追斩"), "no return");
  await show("cut");
  if (rank) {
    cue("落雷");
    const pulse = ui.keeper.group.userData.tempest;
    check(pulse?.disc.visible && !pulse?.arc.visible, "reduced lightning");
    const again = ui.tape.clips[ui.index].light;
    check(v.light.intensity === again.intensity && v.light.position.equals(again.position), "double flash");
    await show("bolt");
  }
  act("course");
  check(!ui.course && !ui.chart.visible, "course stuck");
  act("subject");
  act("solo");
  check(p.solo, "no isolation");
  act("course");
  check(!p.solo && ui.course, "locked solo");
  act("focus");
  check(!ui.course && ui.focus, "no angle");
  act("course");
  act("landscape");
  check(
    !ui.active && !ui.playing && p.outlook && $("reviewHead").hidden && $("reviewBar").hidden,
    "landscape"
  );
  act("landscape");
  check(!p.outlook && !$("reviewHead").hidden, "return to fight");
  act("first");
  act("play");
  for (let i = 0; i < 90 && ui.playing; i++) FrostReview.advance(v, 0.25);
  check(!ui.playing, "playback end");
  act("latest");
  check(
    v.rangeSpoor.visible && v.hero.position.equals(live.body) && actor.position.equals(live.foe),
    "pose drift"
  );
  check(
    row.volley === live.volley && row.fibre === live.fibre && live.regalia.equals(row.regalia.matrix),
    "live rig was rebuilt"
  );
  check(v.light.position.equals(live.light) && v.light.intensity === live.power, "light drift");
  const chart = ui.chart,
    keeper = ui.keeper,
    chartParent = chart.parent;
  let areas = 0;
  chart.geometry.addEventListener("dispose", () => areas++);
  FrostStill.stop(v);
  check(chartParent && !chart.parent && areas === 1 && !keeper.group.parent, "take retained geometry");
  check(digest(g) === before, "mutated state");
  step();
  check(digest(g) === digest(twin), "resume drift");
  if (id === 0) {
    // Keep fighting at normal power after closing the overlay. Park the
    // fallen creature for the finish, then leave the clearing on foot.
    let n = 0;
    for (; n < 2100 && g.range.spoor; n++) {
      for (const w of [g, twin]) {
        if (w.h.hp < w.attributes.hp * 0.52 && w.h.pots > 0) w.use(5);
        w.use(1);
        w.use(3);
        w.use(2);
        w.use(0);
      }
      step();
    }
    check(!g.range.spoor && hunt.foe.hp <= 0 && g.s.range.stars[id], "natural victory " + n);
    for (let j = 0; j < 100; j++) step();
    check(digest(g) === digest(twin), "win drift");
    check(R.available(v) && v.rewind.fallen.has(actor) && v.rewind.parked.has(actor), "no finish");
    const pending = digest(g);
    FrostStill.start(v);
    const last = v.frozen.review;
    check(last && last.tape.keeper, "missing finish");
    act("first");
    check(last.active && actor.visible && v.frozen.all.includes(hunt.foe), "no historical target");
    act("course");
    act("latest");
    check(!actor.visible && !last.active && !v.frozen.all.includes(hunt.foe), "dead target in live scene");
    FrostStill.stop(v);
    check(digest(g) === pending, "replayed prize");
    for (const w of [g, twin]) w.direction(0, 1);
    for (let j = 0; j < 220 && v.rewind; j++) step();
    check(!v.rewind && !actor.parent && !R.available(v), "stale victory history");
  }
  check(FrostPC.setting(v.pc, "review", 0), "disable");
  R.forget(v);
  step();
  check(!v.rewind && !R.available(v), "disabled");
  return { id, rank, hz, follow, peak, captures, labels, seconds: clips.at(-1).time - clips[0].time };
}
const wide = process.argv.includes("--wide");
const only = process.argv.find((x) => x.startsWith("--only="))?.slice(7);
desktop(
  wide ? "witness-wide" : "witness",
  async ({ context, open, shot, check }) => {
    await context.route("**/play.js", (r) => r.fulfill({ contentType: "text/javascript", body: "" }));
    for (const id of [0, 1, 2]) {
      if (only && only !== String(id)) continue;
      const page = await open();
      await page.exposeFunction("capture", (name) => shot(page, id + "-" + name));
      try {
        const result = await page.evaluate(exercise, {
          id,
          rank: id === 1 ? 1 : 0,
          hz: [60, 40, 144][id],
          follow: id !== 1,
        });
        console.log("Witness", result);
        check();
      } catch (err) {
        await shot(page, "inspect-" + id);
        throw err;
      } finally {
        await page.close();
      }
    }
  },
  { width: wide ? 1536 : 960, height: wide ? 960 : 540, timeout: 245000 }
).catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
