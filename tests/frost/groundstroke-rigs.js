"use strict";
// Real geometry, texture bindings, soil map, player step and rewind
// buffer. No rendering backend or account state is required.
const run = require("./hallmark-rigs");

async function inspect() {
  const { groundstroke: A } = FrostFX,
    F = Frost,
    T = THREE;
  await Art.ready();
  Art.configure(false);
  const check = (v, why) => {
    if (!v) throw Error(why);
  };
  const close = (a, b) => Math.abs(a - b) < 0.000001;
  const stats = { beds: [], shots: 0, frames: 0, facets: 0, drops: 0, walls: 0, replay: 0 };
  const g = new F.World(
    F.initial(0),
    () => {},
    () => 0.52,
  );
  g.s.wins.fill(4);
  g.s.best = 6;
  g.enter(0, 1, -1, true);
  const v = Object.assign(Object.create(FrostView.prototype), {
    game: g,
    camera: new T.PerspectiveCamera(46, 1.6, 0.1, 600),
    scene: new T.Scene(),
    t: 1,
    feedback: 1,
    units: new Map(),
    items: new Map(),
    fx: [],
    elapsed: 0,
    quality: "fine",
  });
  v.camera.position.set(0, 2, 5);
  v.camera.lookAt(0, 0.6, 0);
  v.camera.updateMatrixWorld(true);
  const hit = {
    source: "blade",
    angle: 0.24,
    force: 1.356,
    x: 0,
    z: 0,
    broken: true,
    heavy: true,
    point: { push: 0.824, drop: true },
    star: -1,
    school: 0,
  };
  const gen = (id, p = hit) => A.plan(v, p, 0xfad78b, 0xfff3bf, Art.random(id));
  const distance = (p) => Math.hypot(p.x, p.z);
  const tmp = {};
  const hash = (batch) => {
    const { color, position } = batch.mesh.geometry.attributes;
    return [position.array.slice(), color.array.slice()];
  };
  const same = (a, b) => a.every((v, i) => v.length === b[i].length && v.every((x, j) => x === b[i][j]));
  function verify(o, p, bed) {
    check(o && o.o.floor === bed, "wrong surface " + [bed, o?.o.floor]);
    const wet = bed === "water" || bed === "deck";
    check(o.o.wet === wet, "wet map");
    const { mesh, spray, waves, span } = o,
      { attributes, index } = mesh.geometry;
    const { position, color, uv } = attributes;
    check(
      mesh.material.map === FrostFX.treads.atlasMap() && mesh.material.depthTest && !mesh.material.depthWrite,
      "atlas or depth",
    );
    check(
      index.array.every((i) => i < position.count) &&
        index.count % 3 === 0 &&
        uv.count === position.count &&
        color.count === position.count,
      "inconsistent buffers",
    );
    check(position.count <= 398 && mesh.material.userData.sharedMap, "effect too expensive");
    check(position.count * 28 < 13000, "replay cost");
    check(
      uv.array.every((n) => n >= 0 && n <= 1),
      "atlas outside",
    );
    check(waves.length && spray.length, "empty " + bed);
    let direction = 0,
      peak = 0;
    const small = [];
    for (const q of spray) {
      stats.facets++;
      direction += q.dx * Math.sin(p.point.push) + q.dz * Math.cos(p.point.push);
      A.sample(q, q.flight / 2, tmp);
      check(close(tmp.y, (q.lift * q.lift) / (2 * 9.80665)), "gravity");
      A.sample(q, q.flight, tmp);
      check(close(distance(tmp), q.landing) && close(tmp.y, 0), "first contact");
      A.sample(q, q.end, tmp);
      check(q.end + q.delay <= span && close(tmp.y, 0), "flight outlived the effect");
      check(wet || !q.ripple, "ring on dry ground");
      if (q.ripple != null) {
        check(!q.rebound, "liquid rebounded");
        o.tick(q.flight + q.delay + 0.038);
        const i = q.ripple;
        check(
          color.getW(i) > 0.15 &&
            close((position.getX(i) + position.getX(i + 3)) * 0.5, q.landing * q.dx) &&
            close((position.getZ(i) + position.getZ(i + 3)) * 0.5, q.landing * q.dz),
          "ripple detached",
        );
        stats.drops++;
      }
    }
    check(direction > 0, "opposite the force " + [bed, direction]);
    for (let frame = 0; frame <= 43; frame++) {
      const t = (span * frame) / 43;
      o.tick(t);
      check(position.array.every(Number.isFinite), "invalid vertex");
      for (let j = 0; j < position.count; j++) {
        const alpha = color.getW(j);
        peak = Math.max(peak, alpha);
        check(alpha >= 0 && alpha <= 1, "invalid alpha");
        check(position.getY(j) > 0, "floor leak");
        check(frame < 43 || alpha < 1e-6, "clipped fade");
      }
      if (frame === 14) small.push(hash(o));
      stats.frames++;
    }
    check(peak > 0.39, "no visible strike");
    // A camera orbit, repeated frame and backwards seek cannot reroll
    // the falling debris or rotate mist out of the impact plane.
    v.camera.position.set(-4, 7, 0.103);
    v.camera.lookAt(0, 0, 0);
    v.camera.updateMatrixWorld(true);
    o.tick((span * 14) / 43);
    check(same(small[0], hash(o)), "camera affected live particles");
    stats.shots++;
    return position.count;
  }
  function tryBed(bed, x, z) {
    stats.beds.push(bed);
    for (const pose of [{ drop: true }, { thrust: true }, { across: true }]) {
      const p = { ...hit, x, z, point: { push: 1.417, ...pose }, school: pose.across ? 1 : 0 };
      const id = 26 + 17 * stats.beds.length;
      v.quality = "fine";
      const full = gen(id, p);
      const high = verify(full, p, bed);
      const other = gen(id, p);
      full.tick(0.173);
      other.tick(0.173);
      check(same(hash(full), hash(other)), "not reproducible");
      Art.release(other.mesh);
      v.quality = "fast";
      const quick = gen(id, p);
      const low = verify(quick, p, bed);
      check(low < high, "fast quality");
      Art.release(full.mesh);
      Art.release(quick.mesh);
    }
  }
  const dry = ["stone", "earth", "ash", "ice", "snow"];
  for (let zone = 0; zone < 3; zone++) {
    g.zone = zone;
    for (let x = -8; x <= 8; x += 0.22) {
      const bed = FrostFootwork.paving(g, x, 0);
      if (dry.includes(bed) && !stats.beds.includes(bed)) tryBed(bed, x, 0);
    }
  }
  g.zone = 4;
  tryBed("bronze", 0, 0);
  g.zone = 0;
  g.wreck = {};
  tryBed("deck", 0, 0);
  g.wreck = null;
  v.paving = { depth: () => 0.63 };
  tryBed("water", 0, 0);
  v.paving = null;
  const map = FrostCatacomb.make(0, 37);
  g.delve = { map };
  const timber = FrostCatacomb.point(map.tiles.findIndex((n, i) => n === 2 && FrostCatacomb.free(map, i)));
  tryBed("wood", timber.x, timber.z);
  g.delve = null;
  check(new Set(stats.beds).size === 9, "missing materials");
  check(stats.drops > 0, "missing water rings");

  const feet = [
    { down: true, locked: true, stampX: -0.172, stampZ: -0.05 },
    { down: true, locked: true, stampX: 0.207, stampZ: 0.013 },
  ];
  const enemy = { x: 0, z: 0 };
  const e = { userData: { footsteps: { state: { feet } } } };
  v.units.set(enemy, e);
  const planted = gen(548);
  check(planted.o.x === feet[1].stampX && planted.o.z === feet[1].stampZ, "missed supporting foot");
  Art.release(planted.mesh);
  for (const f of feet) Object.assign(f, { down: false, locked: false, clearance: 0.102 });
  check(!gen(548), "airborne foot hit floor");
  v.units.clear();
  v.quality = "fine";
  const floor = g.combatFloor;
  // A low parapet beside the boot intercepts a sideways cut. Check
  // particle centres throughout the flight, including after the skip.
  for (let j = 0; j < 24; j++) {
    const a = (j * Math.PI) / 12,
      dx = Math.sin(a),
      dz = Math.cos(a);
    const open = (g.combatFloor = (x, z) => x * dx + z * dz < 0.273);
    const p = gen(7713 + j, { ...hit, point: { push: a, across: true } });
    for (const q of p.spray)
      for (let k = 0; k <= 24; k++) {
        A.sample(q, (q.end * k) / 24, tmp);
        check(open(tmp.x, tmp.z), "grit passed wall");
        stats.walls++;
      }
    Art.release(p.mesh);
  }
  g.combatFloor = floor;
  const practice = new F.World(
    F.initial(0),
    () => {},
    () => 0.52,
  );
  check(FrostFencing.practice(practice, 0, 0), "training");
  const stage = Object.assign(Object.create(FrostView.prototype), v, {
    game: practice,
    gl: { shadowMap: {} },
    light: new T.PointLight(),
    scene: new T.Scene(),
    hero: Art.warrior(-1, -1, practice.s.equip),
    items: new Map(),
    units: new Map(),
    fx: [],
    elapsed: 0,
  });
  stage.scene.add(stage.hero);
  stage.hero.userData.pose(practice.h, 0, practice);
  A.burst(stage, hit, 0xffb454, 0xffefd8, Art.random(509));
  check(stage.fx.length === 1, "extra draw calls");
  const live = stage.fx[0],
    frames = [];
  for (let i = 0; i <= 10; i++) {
    stage.t = 0.041 * i;
    live.tick(stage.t / live.life);
    FrostRewind.record(stage);
    frames.push({ t: stage.t, data: hash({ mesh: live.o }) });
  }
  stage.frozen = { dirty: true };
  const replay = FrostRewind.open(stage);
  check(replay && replay.tape.clips.length > 4, "no clips");
  for (let i = replay.tape.clips.length - 2; i >= 0; i--) {
    const shown = FrostRewind.seek(stage, replay, i);
    const restored = replay.group.children.find((o) => o.visible && o.material.map === live.o.material.map);
    const entry = frames.find((c) => close(c.t, shown.time));
    check(entry && restored && same(entry.data, hash({ mesh: restored })), "different impact in F3");
    stats.replay++;
  }
  FrostRewind.close(stage, replay);
  check(live.o.visible && same(frames.at(-1).data, hash({ mesh: live.o })), "replay mutated live grains");
  Art.release(stage.scene);
  return stats;
}
run(inspect, "Verified directional ground response, landing sites and F3").catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
