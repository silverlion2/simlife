"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { world } = require("./hunt-fixture");
const A = require("../../js/frost/arsenal");
const C = require("../../js/frost/chase");
const F = require("../../js/frost/fencing");
const K = require("../../js/frost/kits");
const O = require("../../js/frost/outlands");
const S = require("../../js/frost/spoor");
const Channel = require("../../js/frost/channel");
const Cadence = require("../../js/frost/cadence");
const Rhythm = require("../../js/frost/rhythm");
const Shots = require("../../js/frost/ballistics");
const context = vm.createContext({ AbortController });
for (const filename of [require.resolve("../../vendor/three-180.min"), require.resolve("../../js/frost/momentum")]) {
  vm.runInContext(fs.readFileSync(filename, "utf8"), context, { filename });
  if (!context.Art) context.Art = { T: context.THREE };
}
const { T, momentum } = context.Art;
const angle = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

function turnRig(id) {
  const arms = [0, 1].map(() => ({ upper: new T.Group(), lower: new T.Group(), weapon: new T.Group() }));
  return momentum.bind(new T.Group(), { hero: true }, id, new T.Group(), new T.Group(), new T.Group(), arms);
}

function drill(id) {
  const w = world();
  assert(K.save(w.g, 0, "剑盾"));
  if (id) assert(A.refit(w.g, 0, id, 1));
  assert(F.practice(w.g, 0, 0));
  // Leave room to retreat for two full shots, including their recovery.
  w.g.intro = 0;
  w.g.h.z = 0;
  w.g.enemies[0].z = -2.2;
  return w;
}

test("backpedalling keeps the body on the shot line through each release and turns after the last shot", () => {
  for (const id of [3, 4]) {
    for (const hz of [40, 60, 120]) {
      const { g, events } = drill(id);
      const h = g.h;
      const dt = 1 / hz;
      const motion = turnRig(id);
      let yaw = motion.face(F.pose(g), g.time, g);
      g.direction(0, 1);
      for (let shot = 0; shot < 2; shot++) {
        g.use(0);
        const line = g.art.volley.draw.yaw;
        for (let n = 0; n < hz && h.cd[0] > 0; n++) {
          g.step(dt);
          const pose = F.pose(g);
          yaw = motion.face(pose, g.time, g);
          assert.equal(motion.face(pose, g.time, g), yaw);
          assert(angle(yaw, line) < 0.05, "spun away from the firing line");
          if (pose.bowSnap) assert(angle(yaw + pose.bowSnap.line.yaw, line) < 1e-6);
        }
        assert.equal(h.cd[0], 0);
      }
      assert.equal(events.filter(([name]) => name === "loose").length, 2);
      assert.equal(g.tally.hits, 2);
      assert(h.z > 4);
      for (let i = 0; i < Math.ceil(hz * 0.33); i++) {
        g.step(dt);
        const turn = motion.face(F.pose(g), g.time, g);
        assert(angle(turn, yaw) < 27 / hz);
        yaw = turn;
      }
      assert(angle(yaw, 0) < 0.06);
    }
  }
});

test("a dodge, guard or queued weapon exchange can take over a ranged follow-through", () => {
  for (const id of [3, 4]) {
    for (const action of ["dodge", "guard", "swap"]) {
      const { g } = drill(id);
      const h = g.h;
      g.use(0);
      for (let n = 0; n < 7; n++) g.step(0.025);
      assert(!g.art.volley.draw && h.cd[0] > 0);
      g.direction(1, 0);
      if (action === "dodge") {
        g.use(4);
        assert(h.dash > 0);
        for (let i = 0; i < 8; i++) g.step(0.025);
        assert(h.x > 3.8 && h.cd[0] > 0);
        g.direction(0, 1);
        g.step(0.025);
        assert.equal(h.angle, 0);
      } else if (action === "guard") {
        assert(F.guard(g));
        g.step(0.025);
        assert(angle(h.angle, Math.PI / 2) < 1e-6);
      } else {
        assert(K.draw(g, 0));
        for (let i = 0; i < 40; i++) g.step(0.025);
        assert.equal(F.weapon(g.s), 0);
        assert(!g.art.change);
        assert(angle(h.angle, Math.PI / 2) < 1e-6);
      }
    }
  }
});

test("the first draw after a weapon art keeps its own line through release while retreating", () => {
  for (const id of [3, 4]) {
    for (const pace of [[1 / 30], [1 / 60], [1 / 120], [0.014, 0.064, 0.01, 0.048]]) {
      const { g, events } = drill(id);
      const view = { game: g, hold: 0 };
      const read = observe(g, id);
      let frame = 0;
      const tick = () => {
        assert(frame < 210, "shot recovery stalled");
        const span = Cadence.run(view, pace[frame++ % pace.length], (dt) => {
          g.step(dt);
          return dt;
        });
        // Compare turn rate, and exclude even a quarter turn in one slow frame.
        return read(Math.min(Math.PI / 2, span * 35));
      };
      g.direction(0, 1);
      assert(F.wind(g, g.enemies[0]));
      while (g.time < 0.42) tick();
      assert(F.release(g));
      while (g.h.cd[0] > 0) tick();
      g.use(0);
      const line = g.art.volley.draw.yaw;
      assert(g.art.released > 0, "the previous stroke must still be recovering");
      const z = g.h.z;
      while (g.h.cd[0] > 0) {
        const yaw = tick();
        // A slow display frame can also include the next free step.
        if (!g.h.cd[0]) break;
        assert(angle(g.h.angle, line) < 1e-6);
        if (!g.art.volley.draw) assert(angle(yaw, line) < 1e-6);
      }
      assert(g.h.z > z + 1);
      const shots = events.filter(([name, p]) => name === "loose" && !p.charged);
      assert.equal(shots.length, 1);
      assert.equal(shots[0][1].angle, line);
    }
  }
});

test("circling the owl keeps aim on the visible guardian without stealing an explicit target", () => {
  const l = S.lairs[2];
  for (const id of [3, 4, 5]) {
    const { g, s } = world();
    assert(A.refit(g, 0, id, 1));
    assert(g.roam());
    for (const site of O.R.sites) {
      if (site.kind !== "cairn" || site.zone !== l.id) continue;
      s.range.done[site.id] = s.range.seen[site.id] = 1;
    }
    Object.assign(g.h, O.R.point(l.x, l.z + 2.85));
    const { foe } = S.begin(g, l.id);
    g.direction(0, 1);
    for (let n = 0; n < 45 && g.nearest(g.h) === foe; n++) g.step(0.025);
    const other = g.nearest(g.h);
    assert(other && other !== foe && other.nest != null && !other.awake);
    assert.equal(g.opponent, foe);
    O.stir(g, other);
    assert(O.active(other));
    const pursuit = C.state();
    assert.equal(C.track(g, pursuit, 0), foe);
    assert.equal(C.cycle(g, null), other);
    assert.equal(g.opponent, other);
    assert.equal(C.track(g, pursuit, 0.025), other);
    g.click(foe);
    assert.equal(g.opponent, foe);
    g.click(other);
    assert.equal(g.opponent, other);
    g.direction(1, 0);
    assert.equal(g.opponent, foe);
    assert.equal(C.track(g, pursuit, 0.025), foe);
    C.orbit(pursuit, 92, -11);
    const yaw = pursuit.yaw;
    C.track(g, pursuit, 0.025);
    assert.equal(pursuit.yaw, yaw);
    g.use(0);
    if (id === 5) assert.equal(g.lock, foe);
    else assert.equal(g.art.volley.draw.target, foe);
  }
});

function patrol(id) {
  const { g } = world(71031);
  if (id) assert(A.refit(g, 0, id, 1));
  assert(g.roam());
  g.direction(0, -1);
  for (let i = 0; g.h.z > 45 && i < 200; i++) g.step(1 / 60);
  g.direction(0, 0);
  const e = g.nearest(g.h);
  assert(e && !e.awake && O.R.gap(g.h, e) > 18);
  return { g, h: g.h, e };
}

test("an open-road swing or held shot stays local until a distant patrol is deliberately selected", () => {
  for (const id of [0, 3, 4]) {
    const { g, h } = patrol(id);
    const start = { ...h };
    assert.equal(g.opponent, null);
    assert(Math.abs(O.R.gap(h, Channel.marker(g, { id: 2 })) - 4) < 1e-6);
    Rhythm.strike(g, null, true);
    assert(g.art.cut || g.art.volley.draw);
    assert(!g.art.volley.draw?.target);
    for (let frame = 0; frame < 180; frame++) {
      if (frame < 120) Rhythm.strike(g, null, false);
      g.step(1 / 60);
      Rhythm.tick(g, 1 / 60, 1 / 60);
      assert(!g.lock && !g.target && !g.range.anger);
    }
    assert.equal(h.angle, start.angle);
    assert.equal(O.R.gap(h, start), 0);
  }
});

test("Tab and an explicit click still pursue the visible patrol at long range", () => {
  for (const id of [0, 3, 4]) {
    const { g, e } = patrol(id);
    const selected = C.cycle(g, null);
    assert.equal(selected, e);
    g.use(0);
    assert.equal(g.lock, selected);
    g.direction(0, 0, true);
    g.click(selected);
    assert.equal(g.lock, selected);
    assert.equal(g.target, selected);
  }
});

test("wild aim respects weapon range, prioritizes real threats and releases a returning sentry", () => {
  for (const id of [0, 3, 4]) {
    const { g, h, e } = patrol(id);
    const limit = Shots.reach(id) || 6.5;
    g.enemies = [e];
    Object.assign(e, { x: h.x + limit + 0.001, z: h.z });
    assert.equal(g.opponent, null);
    e.x = h.x + limit;
    assert.equal(g.opponent, e);
    const active = { ...e, x: h.x - 13, nest: 1, awake: true };
    g.enemies.push(active);
    assert.equal(g.opponent, active);
    g.use(0);
    assert.equal(g.lock, active);
    // The player has left this pack's leash. It can still be close
    // enough to tempt a new attack as it turns back to its own camp.
    active.x = h.x - 5.8;
    O.rally(g);
    assert(active.returning && !g.lock && !g.target);
    assert.equal(g.opponent, e);
    e.x += 0.01;
    assert.equal(g.opponent, null);
  }
});

test("holding attack after a nest clear cannot start a march to the next nest", () => {
  const { g } = world(71031);
  assert(g.roam() && O.travel(g, { type: "camp", id: 1 }));
  for (let i = 0; i < 1800 && g.range.active; i++) g.step(1 / 60);
  assert(!g.range.active);
  const hold = () => {
    Rhythm.strike(g, null, false);
    g.step(1 / 60);
    Rhythm.tick(g, 1 / 60, 1 / 60);
  };
  for (let i = 0; i < 900 && !g.s.range.wins[1]; i++) hold();
  assert(g.s.range.wins[1]);
  const next = g.nearest(g.h);
  assert(next && next.nest !== 1 && !next.awake);
  for (let i = 0; i < 90; i++) {
    hold();
    assert(!g.lock && !g.target && !next.awake);
  }
});

test("all seven weapons pivot out of a roll during the opening and align before a spell commits", () => {
  for (let id = 0; id < 7; id++) {
    for (const key of [1, 2, 3]) {
      const { g, events } = drill(id);
      const h = g.h;
      const dt = 1 / 60;
      const rig = turnRig(id);
      const read = () => rig.face(F.pose(g), g.time, g);
      let yaw = read();
      g.hurt(16, g.enemies[0], "claw", g.enemies[0]);
      g.direction(1, 0);
      g.use(4);
      g.direction(0, 0);
      for (let i = 0; i < 17; i++) {
        g.step(dt);
        const next = read();
        assert(angle(next, yaw) < 0.55, "a glancing hit snapped the dodge");
        yaw = next;
      }
      assert(Channel.begin(g, key));
      const aim = h.angle;
      assert(angle(aim, yaw) > 2);
      assert(angle(yaw, read()) < 1e-6, "snapped to the target on keydown");
      for (let i = 0; i < 20 && Channel.active(g); i++) {
        g.step(dt);
        const next = read();
        assert.equal(read(), next, "advanced during a frozen frame");
        assert(angle(yaw, next) < 0.76);
        yaw = next;
      }
      assert.equal(h.cast, key);
      assert(angle(h.angle, yaw) < 1e-6);
      assert.equal(events.filter(([n, p]) => n === "cast" && p.i === key).length, 1);
      assert(g.tally.hits > 0);
    }
  }
});

// Keep the display at 60 Hz and report the change between two actual
// poses. A repeated pose may come from a frozen frame or a second camera.
function observe(g, id) {
  const rig = turnRig(id);
  let yaw = rig.face(F.pose(g), g.time, g);
  return (limit) => {
    const p = F.pose(g);
    const next = rig.face(p, g.time, g);
    assert.equal(rig.face(p, g.time, g), next);
    assert(angle(next, yaw) < limit, `weapon ${id} snapped through ${angle(next, yaw)} rad at ${g.time}`);
    yaw = next;
    return yaw;
  };
}

test("pressing into the timber rail allows a planted reversal, sidestep or attack", () => {
  for (const id of [0, 3, 5]) {
    for (const move of ["retreat", "sidestep", "cast"]) {
      const { g } = world();
      if (id) assert(A.refit(g, 0, id, 1));
      assert(F.practice(g, 0, 5));
      const read = observe(g, id);
      g.direction(0, -1);
      for (let i = 0; i < 45; i++) {
        g.step(1 / 60);
        read(0.5);
      }
      assert(g.h.resistance?.z < -0.9);
      if (move === "sidestep") g.direction(1, 0);
      else g.direction(0, 1);
      if (move === "cast") assert(Channel.begin(g, 1));
      // Stop before reaching the bronze post on the right of the yard.
      const frames = move === "sidestep" ? 21 : 40;
      let yaw;
      for (let i = 0; i < frames; i++) {
        g.step(1 / 60);
        yaw = read(0.55);
        if (F.pose(g).spell?.age === 0) assert(angle(yaw, g.h.angle) < 1e-6);
      }
      assert(!g.h.resistance);
      assert(angle(yaw, move === "sidestep" ? Math.PI / 2 : 0) < 0.02);
      if (move === "cast") assert(g.tally.hits > 0);
    }
  }
});

test("retreating during a spell or held weapon art preserves the release and eases into recovery", () => {
  for (let id = 0; id < 7; id++) {
    for (const key of [1, 2, 3, "held"]) {
      const { g } = drill(id);
      const read = observe(g, id);
      g.direction(0, 1);
      for (let i = 0; i < 18; i++) {
        g.step(1 / 60);
        read(0.45);
      }
      const charged = key === "held";
      if (charged) assert(F.wind(g, g.enemies[0]));
      else assert(Channel.begin(g, key));
      const aim = g.h.angle;
      assert(angle(aim, read(0.01)) > 2.9);
      for (let i = 0; i < 12 && (charged || Channel.active(g)); i++) {
        g.step(1 / 60);
        read(0.77);
      }
      if (charged) assert(F.release(g));
      else assert.equal(g.h.cast, key);
      assert(angle(read(0.01), aim) < 1e-6);
      // The halberd and paired swords have their own committed travel.
      if (charged && id >= 5) continue;
      let yaw;
      for (let i = 0; i < 33; i++) {
        g.step(1 / 60);
        yaw = read(0.48);
      }
      assert(angle(yaw, 0) < 0.062);
    }
  }
});

test("a selected target draws the bow back around only after a manually aimed arrow leaves", () => {
  const { g } = drill(3);
  assert(C.cycle(g, null));
  const read = observe(g, 3);
  g.direction(1, 0);
  g.use(0, { x: 0, z: 5 });
  const aim = g.art.volley.draw.yaw;
  assert(angle(aim, g.h.angle) < 1e-6);
  let yaw, left = false;
  for (let i = 0; i < 42; i++) {
    g.step(1 / 60);
    yaw = read(left ? 0.48 : 0.81);
    const snap = F.pose(g).bowSnap;
    if (snap) {
      left = true;
      if (snap.age < 0.15) assert(angle(yaw + snap.line.yaw, aim) < 1e-6);
    }
  }
  assert(left);
  assert(angle(yaw, g.h.angle) < 0.15);
  assert(angle(yaw, aim) > 1.8);
});

test("an order issued during a held strafe or backstep settles at the weapon boundary without shuttling", () => {
  for (const [id, hz] of [
    [0, 40],
    [4, 60],
    [5, 60],
    [6, 120],
  ]) {
    for (const side of [0, 1]) {
      const { g } = drill(id);
      const h = g.h,
        foe = g.enemies[0];
      foe.z = -1.4;
      g.direction(side, 1 - side);
      g.click(foe);
      let dx = 0,
        dz = 0;
      for (let i = 0; i < hz * 2; i++) {
        const { x, z } = h;
        g.step(1 / hz);
        const vx = h.x - x,
          vz = h.z - z;
        assert(dx * vx + dz * vz > -0.0001, "stepped out of reach and immediately back in");
        dx = vx;
        dz = vz;
      }
      assert.equal(g.lock, foe);
      assert(g.tally.hits >= 2);
      if (side) assert(h.x > 1);
      else assert(h.z > 0.12);
    }
  }
});

test("a fresh retreat cancels pursuit even with attack held, and resumes it on key up", () => {
  for (let id = 0; id < 7; id++) {
    const { g } = drill(id);
    const foe = g.enemies[0];
    g.click(foe);
    for (let i = 0; i < 14; i++) g.step(1 / 60);
    assert.equal(g.lock, foe);
    g.direction(0, 1);
    const start = g.h.z;
    for (let i = 0; i < 78; i++) {
      const before = g.h.z;
      g.use(0);
      g.step(1 / 60);
      assert(!g.target && !g.lock);
      assert(g.h.z >= before, "held attack pulled the hero back into range");
    }
    assert(g.h.z > start + 5);
    if (id === 3 || id === 4) {
      assert(g.tally.hits >= 2, "the retreat interrupted ranged fire");
    } else {
      g.direction(0, 0);
      g.use(0);
      assert.equal(g.lock, foe);
      const end = g.h.z;
      g.step(1 / 60);
      assert(g.h.z < end);
    }
  }
});

test("the guard stays planted until lowered, then releases into the requested retreat", () => {
  const { g } = drill(0);
  const foe = g.enemies[0];
  g.click(foe);
  g.step(1 / 60);
  assert(F.guard(g, foe, "ShiftLeft"));
  g.direction(0, 1);
  const z = g.h.z;
  for (let i = 0; i < 40; i++) g.step(1 / 60);
  assert.equal(g.h.z, z);
  assert(g.art.brace.raised);
  const read = observe(g, 0);
  F.lower(g, "ShiftLeft");
  let yaw;
  for (let i = 0; i < 30; i++) {
    g.step(1 / 60);
    yaw = read(0.48);
  }
  assert(!g.lock && !g.target);
  assert(g.h.z > z + 1.5);
  assert(angle(yaw, 0) < 0.05);
});

test("a killing spell holds its direction on impact and eases into the next wave", () => {
  const { g } = world();
  assert(g.enter(0));
  for (const e of g.enemies.slice(1)) g.hit(e, 1e6);
  Object.assign(g.enemies[0], { x: 0, z: g.h.z - 2, hp: 1 });
  const read = observe(g, 0);
  assert(Channel.begin(g, 1));
  let yaw;
  for (let i = 0; i < 30 && g.wave === 1; i++) {
    g.step(1 / 60);
    yaw = read(0.48);
  }
  assert.equal(g.wave, 2);
  assert(g.h.swing > 0 && !F.pose(g).spell);
  assert(angle(yaw, Math.PI) < 1e-6);
  g.direction(0, 1);
  for (let i = 0; i < 30; i++) {
    g.step(1 / 60);
    yaw = read(0.48);
  }
  assert(angle(yaw, 0) < 0.05);
});

test("successive sidesteps can steer an approach, while a new direction after clicking breaks it off", () => {
  const { g } = drill(5);
  const foe = g.enemies[0];
  foe.z = -5.6;
  g.direction(1, 0);
  g.direction(1, 1);
  g.use(0);
  assert.equal(g.lock, foe);
  g.step(1 / 60);
  assert(g.h.z < 0);
  g.click(foe);
  g.direction(0, 1);
  for (let i = 0; i < 20; i++) {
    g.use(0);
    g.step(1 / 60);
    assert(!g.lock && !g.target);
  }
  assert(g.h.z > 1);
});

test("camera-relative backsteps stay free as the shoulder camera follows a selected foe", () => {
  const { g } = drill(0);
  const camera = C.state();
  const foe = C.cycle(g, camera);
  C.track(g, camera, 0);
  const gap = () => Math.hypot(g.h.x - foe.x, g.h.z - foe.z);
  const start = gap();
  for (let i = 0; i < 78; i++) {
    const before = gap();
    const d = C.movement(camera, 0, 1);
    g.direction(d.x, d.z);
    g.use(0);
    g.step(1 / 60);
    C.track(g, camera, 1 / 60);
    assert.equal(g.sight, foe);
    assert(!g.lock && !g.target);
    assert(gap() >= before);
  }
  assert(gap() > start + 5);
});
