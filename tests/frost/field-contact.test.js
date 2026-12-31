"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { world } = require("./hunt-fixture");
const R = require("../../js/frost/reach");
const O = require("../../js/frost/outlands");
const A = require("../../js/frost/ballistics");
const M = require("../../js/frost/melee");
const P = require("../../js/frost/physics");
const I = require("../../js/frost/impact");
const Orb = require("../../js/frost/missiles");
const Wild = require("../../js/frost/wild");
const Fencing = require("../../js/frost/fencing");
const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, a + " / " + b);
const fresh = () => {
  const w = world(39485);
  assert.ok(w.g.roam());
  return w;
};
const tree = R.trees.find((b) => R.free(b.x, b.z - b.r - 1.32, 0.42));
const rock = R.rocks.find((b) => R.rockProfile(b).height > 1.27 && R.free(b.x, b.z - b.r - 1.32, 0.42));

test("every pine and boulder uses its real position, normal and material at shallow and direct contacts", () => {
  let probes = 0;
  for (const [items, kind] of [
    [R.trees, "wood"],
    [R.rocks, "stone"],
  ])
    for (const body of items) {
      for (const skew of [0, 0.99994]) {
        const pad = 0.067;
        const r = body.r + pad;
        const a = { x: body.x + skew * r, z: body.z - r - 0.26 };
        const b = { x: a.x, z: body.z + 0.02 };
        const p = R.obstacle(a, b, pad);
        assert.ok(p, JSON.stringify(body));
        assert.equal(p.material, kind);
        near(p.at, r + 0.26 - r * Math.sqrt(1 - skew * skew));
        near(Math.hypot(p.nx, p.nz), 1);
        near(R.gap(body, p), body.r);
        near(p.x - pad * p.nx, a.x);
        near(p.z - pad * p.nz, a.z + p.at);
        if (kind === "stone") near(p.height, R.rockProfile(body).height);
        probes++;
      }
    }
  assert.equal(probes, 1260);
  assert.equal(R.obstacle({ x: 0, z: 0 }, { x: Infinity, z: 0 }), null);
  assert.equal(R.obstacle(tree, tree).at, 0);
});
test("the nearest blocker is invariant to segment length and draw rate, even across hash buckets", () => {
  const from = { x: -104, z: 47 },
    to = { x: 86, z: -41 };
  const hit = R.obstacle(from, to, 0.079);
  assert.ok(hit);
  const dist = R.gap(from, to);
  const pos = (t) => ({ x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t });
  for (const n of [3, 7, 31, 50, 220, 997]) {
    let count = 0;
    for (let i = 0; i < n; i++) {
      const h = R.obstacle(pos(i / n), pos((i + 1) / n), 0.079);
      if (!h) continue;
      near((dist * i) / n + h.at, hit.at);
      near(hit.x, h.x);
      near(hit.z, h.z);
      assert.equal(hit.material, h.material);
      count++;
      break;
    }
    assert.equal(count, 1);
  }
});
test("swords, staff and bow contact the same bark or stone once, including a nocked point-blank arrow", () => {
  for (const [b, material] of [
    [tree, "wood"],
    [rock, "stone"],
  ]) {
    for (const id of [0, A.bow, A.staff])
      for (const hz of [12, 60, 165]) {
        const { g, events } = fresh();
        Object.assign(g.h, { x: b.x, z: b.z - b.r - (id ? 1.3 : 1.05), angle: 0, combo: 0 });
        if (id) A.loose(g, { id, yaw: 0, combo: 0, power: 10, kind: 0, serial: 1 });
        else {
          g.h.cd[0] = 0.46;
          M.start(g, 0, 10);
        }
        for (let i = 0; i < hz; i++)
          if (id) A.step(g, 1 / hz);
          else M.step(g, 1 / hz);
        const hits = events.filter(([k]) => k === "obstacle");
        assert.equal(hits.length, 1, [material, id, hz].join("/"));
        const point = hits[0][1].point;
        assert.equal(point.material, material);
        assert.equal(point.elastic, P.surfaces[material][0]);
        near(R.gap(point, b), b.r);
        assert.ok(point.y > 0 && point.y < (b === tree ? 5 : R.rockProfile(b).height));
        assert.equal(g.art.volley.flying.length, 0);
      }
  }
});
test("all twelve camps retain their home strike or casting school, with the same baseline health", () => {
  const counters = [0, 0, 0],
    magi = [0, 0, 0];
  for (const c of R.camps) {
    const { g } = fresh();
    Object.assign(g.h, { x: c.x, z: c.z + 3.82 });
    g.step(0.025);
    const band = g.enemies.filter((e) => e.nest === c.id);
    assert.equal(band.length, O.members(c));
    for (const e of band) {
      assert.equal(e.province, c.zone);
      if (e.creature) continue;
      I.prepare(g, e);
      assert.equal(e.max, e.kind ? 50 : 71);
      assert.equal(I.armour(g, e), e.kind ? "cloth" : ["wood", "plate", "crystal"][c.zone]);
      if (e.kind) {
        assert.equal(e.wind.orb.zone, c.zone);
        e.wind.t = 0;
        Orb.loose(g, e, e.wind);
        const ball = g.shots.at(-1);
        assert.equal(ball?.comet.zone, c.zone);
        near(Math.hypot(ball.vx, ball.vz), 5.5);
        magi[c.zone]++;
      } else {
        assert.equal(e.wind.id, c.zone);
        assert.equal(e.wind.move.name, ["斧扫", "劈斩", "突刺"][c.zone]);
        counters[c.zone]++;
      }
    }
  }
  assert.deepEqual(counters, [3, 2, 2]);
  assert.deepEqual(magi, [2, 3, 3]);
});

function ambush(id, b = { x: 0, z: 50, r: 0 }) {
  const w = fresh();
  const { g } = w;
  const c = R.camps[[1, 5, 11][id]];
  Object.assign(g.h, { x: c.x, z: c.z + 3.2 });
  g.step(0.025);
  const owner = g.enemies.find((e) => e.nest === c.id && e.kind === 1);
  Object.assign(g.h, { x: b.x, z: b.z + 3, inv: 0 });
  Object.assign(owner, { x: b.x, z: b.z - b.r - 2.55, angle: 0, awake: true });
  const guard = g.enemies.find((e) => e.nest === c.id && e.creature);
  g.enemies = [owner];
  return { ...w, owner, guard };
}
function release(g, owner) {
  I.prepare(g, owner);
  const wind = owner.wind;
  wind.t = 0;
  owner.wind = null;
  Orb.loose(g, owner, wind);
  return g.shots.at(-1);
}
function untilStop(g, shot, hz) {
  for (let i = 0; i < 5 * hz; i++) if (!Orb.fly(g, shot, 1 / hz)) return;
  assert.fail("a wild orb failed to expire");
}
test("caster schools use armour, fire or ice resistance without increasing the zone multiplier", () => {
  for (const hz of [12, 30, 120])
    for (const id of [0, 1, 2]) {
      const { g, events, owner } = ambush(id);
      Object.defineProperty(g, "attributes", {
        value: { ...g.attributes, armor: 80, resistances: [0, 62, 15, 9] },
      });
      const hp = g.h.hp;
      const shot = release(g, owner);
      untilStop(g, shot, hz);
      assert.equal(hp - g.h.hp, [9, 5, 11][id]);
      assert.equal(events.filter(([k]) => k === "hurt").length, 1);
      assert.equal(events.find(([k]) => k === "orbStop")[1].zone, id);
    }
});
test("caster bolts strike cover on their own curved flight, including an obstructed release socket", () => {
  for (const b of [rock, tree])
    for (const hz of [12, 60, 165])
      for (const close of [false, true]) {
        const { g, events, owner } = ambush(1, b);
        const hp = g.h.hp;
        if (close) owner.z = b.z - b.r - 0.78;
        const shot = release(g, owner);
        if (close) assert.equal(shot, undefined);
        else untilStop(g, shot, hz);
        const found = events.filter(([k]) => k === "obstacle");
        assert.equal(found.length, 1);
        assert.equal(found[0][1].material, b === tree ? "wood" : "stone");
        near(R.gap(found[0][1], b), b.r);
        const ends = events.filter(([k]) => k === "orbStop");
        assert.equal(ends.length, 1);
        assert.equal(ends[0][1].zone, 1);
        assert.equal(g.h.hp, hp);
      }
});
test("a caster can clip an active pack mate, never an unrelated, sleeping or returning enemy", () => {
  for (const mode of ["same", "dormant", "stranger", "returning", "legend"]) {
    const { g, owner, guard } = ambush(1);
    Object.assign(guard, {
      x: 0,
      z: 50,
      kind: 0,
      creature: 0,
      awake: mode !== "dormant",
      returning: mode === "returning",
    });
    if (mode === "stranger") guard.nest = 0;
    if (mode === "legend") {
      delete guard.nest;
      guard.legend = 0;
    }
    g.enemies.push(guard);
    const hp = g.h.hp,
      before = guard.hp;
    untilStop(g, release(g, owner), 60);
    assert.equal(g.h.hp === hp, mode === "same", mode);
    assert.equal(guard.hp < before, mode === "same", mode);
  }
});

test("sidestepping behind real timber catches a committed axe on the haft before the player", () => {
  const C = require("../../js/frost/cadence");
  const camp = R.camps[3];
  const pine = R.trees.find((t) => R.gap(t, camp) < 12 && t.r < 0.31);
  for (const hz of [24, 40, 120])
    for (const place of ["crossing", "open", "behind"]) {
      const { g, events } = fresh();
      const h = g.h;
      Object.assign(h, { x: camp.x, z: camp.z + 3.22 });
      g.step(0.025);
      const e = g.enemies.find((u) => u.nest === camp.id && !u.kind && !u.creature);
      const x = pine.x - (place === "behind" ? 0 : pine.r + (place === "open" ? 1.85 : 0.135));
      const z = pine.z + (place === "behind" ? -pine.r - 0.419 : pine.r + 0.41);
      Object.assign(h, { x, z, angle: Math.PI, inv: 0 });
      Object.assign(e, { x, z: z - (place === "behind" ? 0.901 : 1.311), angle: 0, awake: true, cool: 0 });
      assert(R.free(x, z, R.bodyRadius) && R.free(x, e.z, R.bodyRadius) && g.clearSight(e, h));
      g.range.inv = g.intro = 0;
      g.enemies = [e];
      const hp = h.hp;
      const view = { game: g, hold: 0 };
      const tick = (dt) =>
        C.run(view, dt, (t) => {
          g.step(t);
          return t;
        });
      tick(0.01);
      assert.equal(e.wind.id, 0);
      tick(0.079);
      const dodged = place === "crossing";
      if (dodged) g.direction(1, 0);
      for (let i = 0; e.wind && i < hz; i++) {
        if (h.x >= pine.x + 0.32) g.direction(0, 0);
        tick(1 / hz);
      }
      const counter = events.find(([k]) => k === "counter")[1];
      assert.equal(counter.blocked, dodged);
      assert.equal(counter.struck, !dodged);
      assert.equal(h.hp === hp, dodged);
      const contact = events.filter(([k]) => k === "obstacle");
      assert.equal(contact.length, dodged ? 1 : 0);
      if (dodged) {
        assert(!g.clearSight(e, h));
        assert(counter.mark.q > 0.5 && counter.mark.q < 0.55);
        assert.equal(contact[0][1].material, "wood");
        near(R.gap(contact[0][1], pine), pine.r);
      }
    }
});

test("grazing ice feathers use their own width and shatter on the visible firing line", () => {
  const { g, events } = fresh();
  const pine = R.trees[0];
  const r = pine.r + Wild.plume.radius;
  for (const side of [-1, 1])
    for (const clearance of [-1e-4, 1e-4]) {
      const x = pine.x + side * (r + clearance);
      const e = { x, z: pine.z - 5, hp: 160, turn: 0, creature: 3 };
      Object.assign(g.h, { x, z: pine.z + 2, inv: 0 });
      assert(Wild.begin(g, e));
      const p = e.hunt;
      const clip = clearance < 0;
      const limit = clip ? 5 - Math.sqrt(r ** 2 - (r + clearance) ** 2) : 10.93;
      near(p.flights[1].length, limit, 2e-6);
      Wild.plume.release(g, e, p, 0);
      const shot = g.shots[1];
      const hp = g.h.hp;
      assert.equal(!!Wild.plume.incoming(g), !clip);
      assert.equal(Wild.plume.fly(g, shot, 2), false);
      const shatters = events.filter(([k]) => k === "iceBreak");
      assert.equal(shatters.length, clip ? 1 : 0);
      if (clip) {
        const mark = shatters[0][1];
        near(R.gap(mark, pine), r, 2e-6);
        near(mark.nx, (mark.x - pine.x) / r, 3e-6);
        assert.equal(mark.material, "wood");
      }
      assert.equal(hp - g.h.hp, clip ? 0 : 13);
      g.shots.length = events.length = 0;
    }
});

test("cover between the bill and the launch socket stops a feather on the first tick", () => {
  for (const body of [tree, rock]) {
    const { g, events } = fresh();
    const e = { x: body.x, z: body.z - body.r - 0.42, hp: 160, turn: 0, creature: 3 };
    Object.assign(g.h, { x: body.x, z: body.z + body.r + 0.84, inv: 0 });
    assert(Wild.begin(g, e));
    Wild.plume.release(g, e, e.hunt, 0);
    const shot = g.shots[1];
    near(shot.flight.left, 0);
    assert.equal(Wild.plume.fly(g, shot, 1 / 60), false);
    const mark = events.find(([k]) => k === "iceBreak")[1];
    const profile = R.rockProfile(body);
    assert.equal(mark.material, profile.material);
    assert(mark.y > 0 && mark.y < profile.height);
    near(mark.nz, -1);
    near(R.gap(mark, body), body.r + Wild.plume.radius, 2e-6);
  }
});

test("a shield's reflected feather can reach its owner but cannot travel through the tree beyond it", () => {
  const { g, events } = fresh();
  const pine = R.trees[0];
  const e = { x: pine.x, z: pine.z - 2, hp: 160, turn: 0, creature: 3 };
  Object.assign(g.h, { x: pine.x, z: pine.z - 7, angle: 0, inv: 0 });
  assert(Wild.begin(g, e));
  Wild.plume.release(g, e, e.hunt, 0);
  const shot = g.shots[1];
  assert(Fencing.guard(g, e, "Shift"));
  for (let i = 0; !shot.plume.outbound && i < 70; i++) assert(Wild.plume.fly(g, shot, 1 / 60));
  assert(shot.plume.outbound);
  assert(shot.flight.left > R.gap(shot, e));
  near(shot.z + shot.flight.left, pine.z - pine.r - Wild.plume.radius, 2e-6);
  assert.equal(Wild.plume.fly(g, shot, 2), false);
  const hits = events.filter(([k]) => k === "iceBreak");
  assert.equal(hits.length, 1);
  assert(hits[0][1].outbound);
  near(R.gap(hits[0][1], pine), pine.r + Wild.plume.radius, 2e-6);
});
