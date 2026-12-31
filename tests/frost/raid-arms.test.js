"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { harbor, beginner, run } = require("./raid-run");
const R = require("../../js/frost/raid-combat");
const { A, D, Q } = R;
const Fence = require("../../js/frost/fencing");
const Brace = require("../../js/frost/brace");
const close = (a, b, margin = 1e-5) => assert(Math.abs(a - b) < margin, a + " ≠ " + b);
function enter(make = run) {
  const g = harbor(make);
  assert(g.enterRaid(Q.stores(g.s)[0]));
  return g;
}
function until(g, fps, seconds, done, act = () => {}) {
  for (let i = 0; i < fps * seconds && !g.result && !done(); i++) {
    act();
    g.step(1 / fps);
  }
  assert(done(), "missing event");
}
function fight(g) {
  if (g.nearest(g.h, 4.6)) g.use(1);
  g.use(3);
  g.use(2);
  g.use(0);
  if (g.h.hp < g.attributes.hp * 0.55 && g.h.pots) g.use(5);
}
test("A swept tip takes the first contact with a moving torso, not its endpoint", () => {
  const g = enter(),
    r = g.raid;
  const a = { x: 0, y: 1, z: -5 },
    b = { x: 0, y: 1, z: -3 };
  Object.assign(g.h, { x: 1, z: -4 });
  assert(!A.trace(g, a, b, 0.1, null, true));
  const hit = A.trace(g, a, b, 0.1, { x: -1, z: -4 }, true);
  assert.equal(hit.to, "hero");
  close(hit.t, (Math.SQRT2 - 0.435) / (2 * Math.SQRT2));
  close(hit.z, -5 + hit.t * 2);
  const w = A.trace(g, a, { x: 4, y: 1, z: -5 }, 0.1, null, true);
  assert.equal(w.to, "wall");
  close(w.x, 1.7);
  const before = A.project(r.door, 2);
  const gate = A.trace(g, { ...before, y: 1 }, { ...A.project(r.door, -1), y: 1 }, 0.047, null, true);
  assert.equal(gate.to, "door");
  close(D.distance(r.door, gate), 0.437);
  assert.equal(
    A.trace(g, { ...before, y: 1 }, { ...A.project(r.door, -1), y: 1 }, 0.047, null, false).to,
    "wall"
  );
});
test("Ship marks alternate and stay fixed after commitment; a shore or an empty wave is safe", () => {
  const g = enter(),
    r = g.raid,
    h = g.h;
  Object.assign(h, { x: 0, z: -2, inv: 0 });
  A.cover(g, 2);
  assert.equal(r.cover, null);
  h.z = -8;
  A.cover(g, 0.01);
  const mark = r.cover;
  assert.equal(mark.side, -1);
  assert.equal(mark.rays.length, 3);
  const target = mark.rays.map((b) => b.z - b.x / Math.tan(b.angle));
  target.forEach((z, i) => close(z, -8 + 1.21 * (i - 1)));
  const hp = h.hp;
  h.z = -3;
  A.cover(g, mark.time);
  assert.equal(r.cover, null);
  assert.equal(r.bolts.length, 3);
  assert(r.bolts.every((e) => e.deck));
  for (let i = 0; i < 90; i++) A.bolts(g, 1 / 60, A.pack(g));
  assert.equal(r.bolts.length, 0);
  assert.equal(h.hp, hp);
  assert.equal(r.door.hp, r.door.max);
  assert.equal(R.incoming(g), null);
  h.z = -8;
  A.cover(g, 3);
  assert.equal(r.cover.side, 1);
  for (const e of g.enemies) e.hp = 0;
  A.cover(g, 0.11);
  assert.equal(r.cover, null);
});
test("A dead bowman's quarrel stays dangerous, with the impact warning timed to its remaining flight", () => {
  const g = enter(),
    r = g.raid,
    h = g.h,
    e = g.enemies[0];
  Object.assign(e, { x: 0, z: -11, angle: 0, plunder: 1, kind: 1 });
  Object.assign(h, { x: 0, z: -4, inv: 0 });
  e.plunderState.action = "bolt";
  assert.equal(A.strike(g, e, null), "loose");
  const b = r.bolts[0],
    timing = R.cue(g, e);
  assert.equal(timing.source, b);
  assert.equal(R.incoming(g), b);
  assert(timing.eta > 0.37 && timing.eta < 0.45);
  const old = h.hp;
  e.hp = 0;
  g.down(e);
  assert.equal(R.incoming(g), b);
  let n = 0;
  while (r.bolts.length && n++ < 180) A.bolts(g, 1 / 120, A.pack(g));
  assert(h.hp < old);
  close(n / 120, timing.eta, 1 / 120);
  assert(!r.bolts.length);
});
test("a quarrel's clock and its warning use the same moving contact and hard range limit", () => {
  for (const side of [-0.383, -0.381, 0, 0.381, 0.383])
    for (const end of side ? [0] : [-0.013, 0.013]) {
      const g = enter(),
        r = g.raid,
        e = g.enemies[0];
      Object.assign(e, { x: 0, z: end ? -14.11 : -11, angle: 0, plunder: 1, kind: 1 });
      e.plunderState.action = "bolt";
      const z = end ? e.z + 1.11 + 0.382 + 12.84 * 1.08 + end : -4;
      Object.assign(g.h, { x: side, z, inv: 0 });
      assert(D.free(r.map, side, z) && D.free(r.map, e.x, e.z));
      assert.equal(A.strike(g, e, null), "loose");
      const shot = r.bolts[0],
        hint = R.cue(g, e);
      const tagged = end <= 0 && Math.abs(side) <= 0.382;
      assert.equal(!!hint, tagged);
      if (tagged) close(hint.eta, (z - shot.z - Math.sqrt(0.382 ** 2 - side ** 2)) / shot.speed, 1e-8);
      const hp = g.h.hp;
      for (let i = 0; r.bolts.length && i < 60; i++) A.bolts(g, 0.025, A.pack(g));
      assert(!r.bolts.length);
      assert.equal(g.h.hp < hp, tagged);
    }
});

test("a launched quarrel honours the last milliseconds of a dodge and a counter", () => {
  for (const hz of [40, 120])
    for (const lead of [0.175, 0.185, 0.415, 0.42]) {
      const g = enter(),
        h = g.h,
        e = g.enemies[0];
      const defend = lead < 0.2;
      Object.assign(e, { x: 0, z: -12.43, angle: 0, plunder: 1, kind: 1, stun: 2 });
      Object.assign(h, { x: 0, z: defend ? -4 : -0.04, inv: 0 });
      e.plunderState.action = "bolt";
      assert.equal(A.strike(g, e, null), "loose");
      const shot = g.raid.bolts[0];
      const input = g.time + (-4 - shot.z - 0.382) / shot.speed - lead;
      while (g.time < input - 1e-8 && !g.result) g.step(Math.min(1 / hz, input - g.time));
      const hp = h.hp;
      if (defend) assert(Fence.guard(g, e));
      else {
        g.direction(0, -1);
        g.use(4);
        g.direction(0, 0);
      }
      until(g, hz, 1, () => !g.raid.bolts.length);
      assert.equal(g.parries, Number(lead === 0.415));
      assert.equal(g.art.parried, Number(lead === 0.175));
      assert.equal(h.hp === hp, !!(g.parries || g.art.parried));
    }
});

test("A port wind-up includes its first moving fraction and each die can contact the hero once", () => {
  const Cadence = require("../../js/frost/cadence"),
    { World } = require("../../js/frost/model");
  const town = harbor(beginner).s;
  const depths = { rush: 7.7, smash: 2.35, thrust: 2.4, bolt: 8 };
  for (const [action, depth] of Object.entries(depths))
    for (const hz of [24, 120])
      for (const lead of [0.18, 0.185, 0.415, 0.42, 0.455, 0.46]) {
        const label = [action, hz, lead].join("/");
        let contacts = 0;
        const record = (key, v) => {
          if (key === "raidClash" && v.to === "hero") contacts++;
        };
        const g = new World(structuredClone(town), record, () => 0.3);
        assert(g.enterRaid(Q.stores(town)[0]));
        const h = g.h,
          hp = h.hp,
          r = g.raid,
          e = g.enemies[0],
          p = e.plunderState;
        // Isolate an attacker on the first straight. Let the simulation
        // commit the weapon and advance both phases at display cadence.
        const kind = action === "thrust" ? 0 : action === "bolt" ? 1 : 2;
        const life = Q.tiers[0].hp[kind];
        Object.assign(p, { progress: 4, rushed: action === "rush" ? -1 : 0 });
        Object.assign(e, {
          kind,
          plunder: kind,
          x: 0,
          z: D.start + p.progress,
          hp: life,
          max: life,
          r: [0.45, 0.415, 1.03][kind],
          cool: 0,
        });
        Object.assign(r, { fireIn: 10, waveAt: 10, ram: kind === 2 ? e : null });
        Object.assign(h, { x: 0, z: e.z + depth, inv: 0 });
        g.intro = 0;
        const view = { game: g, hold: 0 };
        const advance = (dt) => {
          g.step(dt);
          return dt;
        };
        const until = (time) => {
          while (!g.result && g.time < time - 1e-8)
            Cadence.run(view, Math.min(1 / hz, time - g.time), advance);
        };
        until(0.001);
        const cue = R.cue(g, e);
        assert(cue && !cue.clear && p.action === action, label);
        const hit = g.time + cue.eta;
        const dash = lead === 0.415 || lead === 0.42;
        const wire = action === "rush" && lead === 0.415;
        if (wire) {
          r.snaresLeft = 1;
          assert(R.line(g));
        }
        if (dash) h.z += 3.96;
        until(hit - lead);
        if (dash) {
          g.direction(0, -1);
          assert(g.use(4));
          g.direction(0, 0);
        } else assert(Fence.guard(g, e));
        until(hit + 0.27);
        assert.equal(contacts, 1, label);
        assert.equal(g.parries, +(lead === 0.415), label);
        assert.equal(g.art.parried, +(lead === 0.18), label);
        assert.equal(g.tally.blocked, +(!dash && lead < 0.46), label);
        assert.equal(h.hp === hp, !!(g.parries || g.art.parried), label);
        if (wire) assert.equal(r.tripped, 1, label);
      }
});

test("A sidestep clears a point strike only if the torso left before its release", () => {
  for (const action of ["thrust", "bolt"])
    for (const fraction of [0.2, 0.8]) {
      const g = enter(beginner),
        e = g.enemies[0],
        p = e.plunderState,
        dt = 0.025;
      const bolt = action === "bolt",
        duration = A.about[action][1];
      Object.assign(g, { time: dt, intro: 0 });
      Object.assign(e, { kind: +bolt, plunder: +bolt, x: 0, z: -8, angle: 0 });
      Object.assign(p, { phase: "strike", action, duration, age: duration * 0.58 - dt * fraction });
      Object.assign(g.h, { x: bolt ? 0.35 : 0.41, z: bolt ? -6.9 : -6.2, inv: 0 });
      const before = A.pack(g),
        hp = g.h.hp;
      g.h.x += 0.08;
      R.ai(g, e, dt, before);
      assert.equal(g.h.hp < hp, fraction < 0.5, [action, fraction].join("/"));
      if (bolt && fraction > 0.5) close(g.raid.bolts[0].age, dt * (1 - fraction));
    }
});

test("A deck salvo gets only its launch tail and cannot advance a quarrel already aloft twice", () => {
  const g = enter(beginner),
    r = g.raid,
    h = g.h,
    dt = 0.025;
  Object.assign(h, { x: 0, z: -8, inv: 0 });
  r.fireIn = 0;
  A.cover(g, dt);
  r.cover.left = 0.018;
  const old = { x: 0, z: -12, y: 1.36, speed: 12.84, angle: 0, age: 0.3 };
  r.bolts.push(old);
  g.step(dt);
  close(old.age, 0.325);
  assert.equal(r.bolts.length, 4);
  for (const b of r.bolts.slice(1)) {
    assert(b.deck);
    close(b.age, 0.007);
  }
});

test("A ready shield actually intercepts a committed charge, with no protection over the head or behind", () => {
  for (const mode of ["low", "high", "back"]) {
    const g = enter(beginner),
      r = g.raid;
    let defended = false,
      hit = null;
    const dispatch = g.emit.bind(g);
    g.emit = (name, v) => {
      if (name === "raidClash" && v.to === "hero" && v.kind === "rush") hit = v;
      dispatch(name, v);
    };
    until(
      g,
      60,
      30,
      () => g.wave === 2 && r.rest > 0,
      () => fight(g)
    );
    g.click({ x: 0, z: -8 });
    until(
      g,
      60,
      12,
      () => hit,
      () => {
        const e = r.ram,
          warning = e && R.cue(g, e);
        if (!warning || warning.clear || defended) return;
        const aim = mode === "back" ? { x: g.h.x, z: g.h.z + 3 } : e;
        defended = Fence.guard(g, aim, "key");
        if (defended && mode === "high") Brace.adjust(g, true);
      }
    );
    assert(defended);
    assert.equal(!!hit.board, mode === "low");
    assert.equal(g.tally.blocked > 0, mode === "low");
    assert(hit.solid);
    if (mode !== "low") assert(g.h.knockZ > 0);
  }
});
test("An axe-length in front of the wheel: a snare cannot cancel an earlier ram contact in the same tick", () => {
  const g = enter(beginner),
    h = g.h,
    r = g.raid,
    e = g.enemies[0],
    p = e.plunderState;
  // Isolate the ram AI at submillimetre intervals on both sides of the
  // analytic threshold. Integrate the actual charge and pendulum at each rate.
  for (const fps of [40, 60, 120])
    for (const side of [0, 0.12, 0.5])
      for (const offset of [-0.01, -0.0001, 0.0001, 0.01]) {
        Object.assign(p, {
          age: 0,
          clock: 0,
          pace: 0,
          progress: 0,
          leg: 0,
          rushed: -1,
          phase: "march",
          action: "",
          caught: 0,
          snag: false,
          wasBroken: false,
        });
        Object.assign(e, {
          kind: 2,
          plunder: 2,
          x: 0,
          z: D.start,
          hp: 725,
          max: 725,
          r: 1.03,
          angle: 0,
          stun: 0,
          wind: null,
          opening: 0,
          breach: 0,
          cool: 0.62,
        });
        Object.assign(g, { time: 0, intro: 0 });
        Object.assign(r, { snaresLeft: 1, cable: null, ram: e, tripped: 0 });
        Object.assign(h, { hp: g.attributes.hp, x: 0, z: -6.44, inv: 0, knockX: 0, knockZ: 0 });
        assert(R.line(g));
        const chain = r.cable;
        Object.assign(h, {
          x: side,
          z: chain.z + 2.18 - 1.069 - 0.267 + Math.sqrt(0.602 ** 2 - side ** 2) + offset,
        });
        let event;
        g.emit = (name, v) => {
          if (name === "raidSnap" || (name === "raidClash" && v.to === "hero")) event = name;
        };
        for (let i = 0; i < fps * 8 && !event; i++) {
          g.time += 1 / fps;
          chain.age += 1 / fps;
          R.ai(g, e, 1 / fps, A.pack(g));
        }
        assert.equal(event, offset < 0 ? "raidClash" : "raidSnap", [fps, side, offset].join(" / "));
        if (offset > 0) {
          close(e.z + 1.069, chain.z);
          assert.equal(p.phase, "open");
          assert.equal(r.tripped, 1);
          assert.equal(h.hp, g.attributes.hp);
        } else {
          close(Math.hypot(A.head(e).z - 0.267 - h.z, side), 0.602);
          assert.equal(r.cable, chain);
          assert(h.hp < g.attributes.hp);
        }
      }
});
test("Wheel armour rewards circling, a caught axle exposes the front, and blades deal unmodified thrust damage", () => {
  const e = { x: 0, z: 0, angle: 0, plunder: 2, plunderState: { phase: "march" } };
  const attack = (p) => A.damage(null, e, 100, p);
  assert.equal(attack({ x: 0, z: 2 }), 73);
  assert.equal(attack({ x: 1, z: 0 }), 100);
  assert.equal(attack({ x: 0, z: -2 }), 115);
  e.plunderState.phase = "open";
  assert.equal(attack({ x: 0, z: 2 }), 100);
  e.plunderState.phase = "march";
  e.plunder = 0;
  assert.equal(attack({ x: 0, z: 2 }), 100);
});
test("A landing next to the occupied hook appears on the free plank and Home can lock it", () => {
  const g = enter(),
    r = g.raid;
  const shore = { x: r.flank.x, z: r.flank.z - 1.257 };
  until(
    g,
    60,
    18,
    () => g.wave === 1 && r.rest > 0,
    () => fight(g)
  );
  Object.assign(g.h, shore);
  g.direction(0, 0);
  g.target = g.lock = null;
  until(g, 60, 5, () => g.enemies.some((e) => e.plunderState.landing));
  const next = g.enemies.find((e) => e.plunderState.landing);
  assert(D.distance(next, g.h) > next.r + 0.42);
  assert(Math.abs(next.x - shore.x) > 0.8);
  assert(R.rally(g, true));
  assert.equal(g.lock, next);
  assert.equal(g.target, next);
  assert(R.rally(g));
  assert(!g.lock);
});
