"use strict";
// CPU rigs, including the real rewind event, triangle picker, chip solver
// and offline WebAudio sound effects. No renderer, game art or score stream.
const inspect = require("./hallmark-rigs");

async function sample() {
  await Art.ready();
  const T = THREE, F = FrostFX, S = FrostSpoor;
  const ensure = (v, label) => {
    if (!v) throw Error(label);
  };
  const report = { replay: [], facets: 0, contacts: 0, detached: 0, audio: [] };
  const sound = new Map();
  function scene(game, actor, feedback) {
    const view = {
      game, feedback, units: new Map(), fx: [], t: 0, pc: { numbers: 2, review: 1 },
      scene: new T.Scene(), camera: new T.PerspectiveCamera(), impactId: 0, hold: 0, freeAt: 0,
      timed(o, life, update) {
        this.fx.push({ o, life, update });
      },
      clear() {
        for (const f of this.fx) Art.release(f.o);
        this.fx.length = 0;
      },
      pose(e, dt, target = e) {
        this.t += dt;
        this.units.set(e, actor);
        actor.userData.pose(target, this.t, game);
        actor.updateMatrixWorld(true);
      },
      hit(p) {
        const original = JSON.stringify(p.point), material = p.material;
        this.rewindImpact = null;
        F.contact.event(this, "contact", p);
        ensure(original === JSON.stringify(p.point) && material === p.material, "changed combat point");
        const m = F.contact.measured(p.point);
        const { spot } = actor.userData.hitSurface;
        if (actor.userData.covering) {
          ensure(m?.garment && spot?.joint.visible, "missing surface " + [p.creature, p.source]);
          ensure(!m.edgeHit && m.elastic === FrostPhysics.surfaces[m.material][0], "wrong restitution");
          ensure(spot.world.distanceTo(m) < 1e-5, "detached contact");
          if (m.material !== p.material && !sound.has(m.material)) sound.set(m.material, [p, m]);
        }
        return m;
      },
    };
    return view;
  }

  // Same seed, approach, single buffered press and display rates as the
  // three witness captures. Keep both hits of the last double contact.
  const contacts = [
    [[35, "左肩甲", "bronze", "黄铜", -27.0665, 0.9427, 56.223]],
    [[35, "右腹甲", "bronze", "赤铜", 100.4068, 1.4429, 8.5037]],
    [[35, "右翼甲", "plate", null, -0.5393, 1.7425, -74.8413],
      [19, "胸甲", "plate", null, -0.0521, 0.7342, -74.4708]],
  ];
  for (const id of [0, 1, 2]) {
    const rank = id === 1 ? 1 : 0, dt = 1 / [60, 40, 144][id];
    let seed = 8315, n = 0, v;
    const g = new Frost.World(
      Frost.initial(0),
      (type, p) => {
        if (!v) return;
        if (type === "backswing") return F.surface.windup(v, p);
        if (type !== "contact" || p.defender || p.creature !== id + 1) return;
        const m = v.hit(p), mark = v.rewindImpact;
        const [value, piece, surface, finish, x, y, z] = contacts[id][n++];
        ensure(mark?.garment === piece && mark.material === surface && mark.coating === finish,
          "lost rewind surface " + [id, mark?.garment, mark?.material, mark?.coating]);
        ensure(p.n === value && mark.value === value && mark.garment === m.garment, "replay damage");
        ensure(Math.hypot(x - m.x, y - m.y, z - m.z) < 0.004, "shifted replay contact");
        report.replay.push([piece, finish || surface, p.n].join(" "));
      },
      () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296,
    );
    ensure(g.roam(), "roam");
    const b = g.s.range, l = S.lairs[id];
    for (const p of FrostOutlands.R.sites)
      if (p.kind === "cairn" && p.zone === id) b.done[p.id] = b.seen[p.id] = 1;
    if (rank) b.stars[id] = 1;
    Object.assign(g.h, { x: l.x, z: l.z + 3.9, angle: Math.PI });
    g.range.sun = b.sun = [0.69, 0.25, 0.765][id];
    FrostOutlands.remember(g);
    const actor = Art.contours.actor(() => Art.creature(id + 1));
    v = scene(g, actor, id === 1 ? 0 : 2);
    const hunt = S.begin(g, id, rank);
    ensure(hunt, "challenge");
    let warning = Infinity, gold = Infinity, last = "";
    for (let frame = 0; frame * dt < 3.58; frame++) {
      const t = frame * dt;
      if (hunt.cast) warning = Math.min(t, warning);
      if (S.signing(hunt.cast)) gold = Math.min(t, gold);
      const next = t >= gold + 0.31 ? "tap" : t >= gold + 0.2 ? "dash"
        : t >= warning + 0.2 && t < warning + 0.7 ? "walk" : "";
      if (last !== next) {
        if (next === "walk") g.direction(id === 1 ? 0 : 1, id === 1 ? 1 : 0);
        else if (next === "dash") {
          g.direction(id === 2 ? -1 : 0, id === 2 ? 0 : -1);
          ensure(g.use(4), "dodge");
        } else g.direction(0, 0);
        if (next === "tap") FrostRhythm.strike(g, null, true);
        last = next;
      }
      g.step(dt);
      FrostRhythm.tick(g, dt, dt);
      v.pose(hunt.foe, dt, Art.spoor.pose(hunt.foe, g));
    }
    ensure(hunt.traced === 1 && n === contacts[id].length, "wrong replay hit count");
    v.clear();
    Art.release(actor);
  }

  // Isolate ordinary animals in a neutral pose. Give the real swept cut
  // a short, precise trajectory at each feature, never a preselected part.
  const marks = [
    [
      [0.26, 2.06, 0.98, "枝角", -4000, "bone"],
      [-0.12, 1.14, 1.32, "狼牙", -4000, "bone"],
      [0.32, 0.07, -0.26, "爪尖", -4000, "bone"],
      [0, 1.42, 1.41, "狼首", -5000, "hide"],
      [0.25, 0.94, -1.16, "狼尾", -2000, "hide"],
      [0.18, 1.14, -0.72, "躯干", -2000, "hide"],
    ],
    [
      [0, 1.51, 0.4, "压力表", -4000, "bone"],
      [0.4, 0.59, 1.11, "颚钳", 1000, "plate"],
      [0, 0.39, 0.35, "震锤", 1120, "bronze"],
      [0, 1.21, -0.95, "炉腹", 1000, "plate"],
      [0.21, 1.21, -0.97, "炉腹", 1380, "plate"],
    ],
    [
      [-0.96, 1.45, -0.34, "右翼", -3000, "cloth"],
      [1.2, 1.35, -0.45, "左翼", -3000, "cloth"],
      [0.11, 0.76, -1.14, "尾羽", -3000, "cloth"],
      [0, 1.58, 0.81, "钩喙", -4000, "bone"],
    ],
  ];
  function ordinary(id, feedback) {
    const g = new Frost.World(Frost.initial(0), () => {}, () => 0.42);
    g.roam();
    const actor = Art.contours.actor(() => Art.creature(id));
    const v = scene(g, actor, feedback);
    const e = { x: 0, z: 0, hp: 100, max: 100, walk: 0, angle: 0, kind: 0, creature: id, stun: 0, cool: 0 };
    g.enemies.push(e);
    Object.assign(g.h, { x: 0, z: 1.95, angle: Math.PI, combo: 0 });
    v.pose(e, 0);
    return { v, e, g, actor };
  }

  for (const id of [1, 2, 3]) {
    const { g, v, actor, e } = ordinary(id, 2);
    const base = FrostImpact.blow(g, e, g.h, "blade", 23);
    const data = actor.userData.hitSurface;
    for (const [x, y, z, piece, tag, mat] of marks[id - 1]) {
      const before = data.base.slice();
      const point = { ...base.point, x, y, z, normal: z > -0.5 ? Math.PI : 0, exact: true, pad: 0.275 };
      const m = v.hit({ ...base, local: null, point });
      const t = Math.round(data.geom.attributes.finish.getX(data.spot.match / 3) * 1000);
      ensure(t === tag && m.garment === piece && m.material === mat, [piece, t, m.garment, m.material]);
      if (t === 1380) ensure(m.coating === "珐琅", "enamel");
      const stroke = v.fx.find(({ o }) => o.geometry?.attributes.color?.itemSize === 4)?.o;
      const soft = mat === "bone" || mat === "hide" || mat === "cloth";
      ensure(stroke && (stroke.material.blending === T.NormalBlending) === soft, "wrong spray " + piece);
      if (t === -2000 || t === -3000) {
        const color = new T.Color().fromArray(before, data.spot.match).getHex();
        const chip = v.fx.find(({ o }) => o.userData.chip);
        ensure(m.fibre === color && chip && !chip.o.children.length, "missing strand " + piece);
        const tint = new T.Color().fromBufferAttribute(stroke.geometry.attributes.color, 1);
        ensure(tint.getHex() === color, "wrong strand pigment");
        chip.update(0.21);
        const matrix = chip.o.instanceMatrix.array.slice();
        chip.update(0.21);
        ensure(matrix.every((x, i) => x === chip.o.instanceMatrix.array[i]), "unstable frozen debris");
      }
      v.clear();
      report.facets++;
    }
    e.dents = 3;
    v.pose(e, 0.05);
    for (const { node } of actor.userData.plates.values()) {
      ensure(!node.visible, "plate not released");
      const at = node.getWorldPosition(new T.Vector3());
      for (const outside of [false, true]) for (let a = 0; a < 4; a++) {
        const p = { ...at, exact: true, vertical: 0, normal: Math.PI * a / 2 };
        const spot = F.surface.find(actor, p, null, true, outside);
        ensure(spot?.joint.visible, "re-hit absent plate");
        report.detached++;
      }
    }
    Art.release(actor);
  }

  // A/B the same first blow, quick returns, failed clasps and exposed
  // backing against the previous armour-only feedback at every preset.
  function sequence(id, feedback, control) {
    const { g, v, actor, e } = ordinary(id, feedback);
    if (control) delete actor.userData.covering;
    if (feedback === 0) v.quality = "fast";
    const digest = [];
    function strike(combo, source = "blade") {
      g.h.combo = combo;
      const arrow = {
        ...g.h, arrowSide: 0.1,
        entry: { yaw: Math.PI, bearing: Math.PI, twist: 0, height: [1.08, 1.04, 1.531][id - 1], slope: 0 },
      };
      const from = source === "arrow" ? arrow : g.h;
      const hit = FrostImpact.blow(g, e, from, source, 23, false, source === "spark" ? 1 : 0);
      const m = v.hit(hit);
      if (!control) {
        if (!feedback) {
          ensure(!v.impulse && !v.hold, "camera kick on reduced motion");
          for (const { o } of v.fx) if (o.userData.chip) ensure(o.count <= 2, "excess chips");
        }
        if (hit.part != null)
          ensure(actor.userData.plates.get(hit.part).node.visible, "break skipped original face");
        if (source === "arrow")
          ensure(m.arm === 3 && v.fx.some((f) => f.o.userData.fixedTo === actor), "detached arrow");
        if (source === "spark")
          ensure(m.arm === 4 && v.flare.hot === 0xff4b1a, "lost elemental colour");
        report.contacts++;
      }
      digest.push(JSON.stringify([hit, e, g.h.grip, g.breaks, v.impulse, v.hold, v.freeAt, v.land]));
      v.clear();
      v.hold = 0;
      if (v.impulse) v.impulse.age += 0.075;
      if (v.flare) v.flare.time += 0.075;
      v.pose(e, 0.075);
    }
    strike(0);
    strike(1);
    e.fasteners = [99, 99, 99];
    strike(0);
    strike(2);
    ensure(e.dents === 2, "failed to break fasteners");
    e.dents = 3;
    v.pose(e, 0.05);
    strike(0);
    strike(2);
    strike(0, "arrow");
    strike(0, "spark");
    Art.release(actor);
    return digest;
  }
  for (const id of [1, 2, 3]) for (const feedback of [0, 1, 2]) {
    const original = sequence(id, feedback, true), actual = sequence(id, feedback, false);
    original.forEach((x, i) => ensure(x === actual[i], "changed response " + [id, feedback, i]));
  }

  // Seed only the test noise and compare the real synthesis against an
  // explicit surface hit. A missing selector would replay the old sound.
  async function render(hit, facet) {
    const ctx = new OfflineAudioContext(2, 12000, 24000);
    const saved = Math.random;
    try {
      Math.random = Art.random(8315);
      FrostMusic.create(ctx).impact(hit, 0, 0, facet);
    } finally {
      Math.random = saved;
    }
    return (await ctx.startRendering()).getChannelData(0);
  }
  for (const k of ["bronze", "plate", "bone", "hide", "cloth"]) {
    const [p, m] = sound.get(k);
    const direct = { ...m, garment: null };
    const expected = await render({ ...p, material: k, point: direct }, direct);
    const actual = await render(p, m);
    const old = await render(p, direct);
    let error = 0, changed = 0, level = 0;
    for (let i = 0; i < actual.length; i++) {
      error += (actual[i] - expected[i]) ** 2;
      changed += (actual[i] - old[i]) ** 2;
      level += actual[i] ** 2;
    }
    ensure(level > 0.01 && error < 1e-8 && changed > 0.01, "wrong impact sound " + k);
    report.audio.push(k);
  }
  return report;
}
if (require.main === module)
  inspect(sample, "Verified articulated beast contacts, pressure and sound").catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
module.exports = sample;
