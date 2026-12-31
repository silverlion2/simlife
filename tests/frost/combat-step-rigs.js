"use strict";
// Use the production combat clock and contact callbacks. Measure the
// actual rolled edge of the boot, independently of the gait's footprint.
const rig = require("./hallmark-rigs");
async function inspect() {
  await Art.ready();
  Art.configure(true);
  Art.detail = "fast";
  const T = THREE, F = FrostFencing, S = FrostFX.surface;
  const v = new T.Vector3();
  const stats = {
    drills: 0, frames: 0, stamps: 0, held: 0, seeks: 0, hits: 0,
    knee: 1, drift: 0, error: 0, hang: 0, stride: 0, flight: 0, turn: 0, low: 1,
  };
  let where;
  function check(ok, ...args) {
    if (!ok) throw Error([where, ...args].join(" "));
  }
  function contact(actor, sole, f) {
    const matrix = sole.leg.ankle.matrixWorld;
    const m = matrix.elements, rim = sole.rim;
    const grade = actor.userData.altitude;
    const dx = grade ? grade(actor.position.x, actor.position.z) : 0;
    let gap = Infinity, x, z;
    for (let i = 0; i < rim.length; i += 2) {
      v.set(0, rim[i + 1], rim[i]).applyMatrix4(matrix);
      const air = v.y - (grade ? grade(v.x, v.z) - dx : 0);
      if (air >= gap) continue;
      gap = air;
      // Undo only the known local toe offset. A heel roll can move
      // the ankle even though the supporting tread remains stationary.
      x = v.x + m[2] * rim[i];
      z = v.z - m[0] * rim[i];
    }
    stats.low = Math.min(stats.low, gap);
    check(gap > 0.006, "buried toe", gap);
    if (f.down) check(gap < 0.016, "hovering stance", gap);
    if (f.strike > 0) {
      check(f.down, "airborne strike");
      stats.stamps++;
      if (!grade) {
        const off = Math.hypot(x - f.stampX, z - f.stampZ);
        stats.error = Math.max(stats.error, off);
        check(off < 0.00002, "footfall misses the sole", off);
      }
    }
    const knee = new T.Vector3().setFromMatrixPosition(sole.leg.shin.matrixWorld);
    return { x, z, gap, down: f.down, knee };
  }
  const foe = Art.contours.actor(() => Art.warrior(0, 0));
  function drill(hero, id, name, hz, s) {
    stats.drills++;
    const view = {
      units: new Map(), hero, t: 0, impactId: 0, quality: Art.detail, scene: new T.Scene(),
      timed() {}, fx: [], text: [], elapsed: 0, feedback: 0,
    };
    const game = new Frost.World(structuredClone(s), (type, event) => {
      if (type === "backswing" && !event.crossing) S.windup(view, event);
      if (type === "contact") {
        S.resolve(view, event);
        stats.hits++;
      }
    }, () => 0.38);
    const clock = { game, feedback: 1, hold: 0 };
    check(F.practice(game, 0, 0), "missing sparring partner");
    const e = game.enemies[0];
    view.game = game;
    view.units.set(e, foe);
    const { pose, footsteps: { state, soles } } = hero.userData;
    const film = hz === 60 && (name === "turn" || name === "drive");
    const clips = new Map(), joints = [hero.userData.hilt, ...soles.map((p) => p.leg.ankle)];
    if (film) {
      view.scene.add(hero, foe);
      Object.assign(view, { items: new Map(), light: new T.DirectionalLight(), gl: { shadowMap: {} } });
    }
    const start = game.h.z;
    const rush = ["charge", "turn", "block", "follow"].includes(name);
    if (name === "turn") game.sight = e;
    if (name === "block") game.combatFloor = (x, z) => z > start - 0.72;
    hero.userData.altitude = name === "slope" ? (x, z) => 0.063 * x - 0.077 * z : null;
    let prev, air = 0, high = 0, strikes = 0, stop = 0;
    const until = name === "cut" || name === "drive" ? 2.66 : 2.07;
    for (let i = 0; i < until * hz; i++) {
      const t = i / hz;
      if (game.intro <= 0) {
        if (rush) {
          if (t < 1.04) F.wind(game, e);
          else if (game.art.held) F.release(game, e);
          else if (name === "follow" && t > 1.4) game.use(0, e);
        } else if (name === "guard") {
          if (t < 0.78) game.use(0, e);
          else if (t < 0.81) F.guard(game, e, "Shift");
        } else {
          game.use(0, e);
          if (name === "drive") game.direction(0, -1);
          if (name === "cross") game.direction(t > 1.61 ? -1 : 1, 0);
        }
      }
      game.advance(Math.round((i + 1) * 1000 / hz));
      FrostCadence.run(clock, 1 / hz, (dt) => {
        game.step(dt);
        return dt;
      });
      if (game.time <= 0.54) continue;
      where = [id, name, hz, game.time.toFixed(4)].join("/");
      view.t = game.time;
      foe.userData.pose(e, game.time, game);
      foe.updateMatrixWorld(true);
      const u = F.pose(game);
      pose(u, game.time, game);
      hero.updateMatrixWorld(true);
      stats.frames++;
      const fresh = soles.map((sole, j) => contact(hero, sole, state.feet[j]));
      const gap = fresh[0].knee.distanceTo(fresh[1].knee);
      stats.knee = Math.min(stats.knee, gap);
      check(gap > 0.29, "knees intersect", gap);
      high = Math.max(high, fresh[0].gap, fresh[1].gap);
      air = fresh.every((f) => !f.down) ? air + 1 / hz : 0;
      stats.hang = Math.max(stats.hang, air);
      check(air < 0.245, "unloaded too long", air);
      const landing = state.feet.some((f) => f.strike > 0);
      if (landing) strikes++;
      for (let j = 0; j < 2 && prev; j++) {
        const a = prev[j], b = fresh[j];
        const d = Math.hypot(b.x - a.x, b.z - a.z);
        if (a.down && b.down && !hero.userData.altitude) {
          stats.drift = Math.max(stats.drift, d);
          check(d < 0.00002, "weight-bearing slide", d);
        }
        if (rush) stats.flight = Math.max(stats.flight, d * hz);
        else stats.stride = Math.max(stats.stride, d * hz);
        if (name === "turn" && t > 1.4) stats.turn = Math.max(stats.turn, d * hz);
      }
      if (i % 21 === 0 || landing) {
        const held = soles.map((p) => p.leg.ankle.matrixWorld.clone());
        const prior = state.steps;
        pose(u, game.time, game);
        hero.updateMatrixWorld(true);
        stats.held++;
        check(state.freeze && state.steps === prior && !state.feet.some((f) => f.strike), "repeated footfall");
        for (const [j, frame] of held.entries()) {
          const actual = soles[j].leg.ankle.matrixWorld.elements;
          const error = Math.max(...frame.elements.map((p, k) => Math.abs(p - actual[k])));
          check(error < 0.00001, "freeze moved a boot", error);
        }
      }
      if (film) {
        FrostRewind.record(view);
        clips.set(view.t, joints.map((o) => o.matrixWorld.clone()));
      }
      stop = Math.max(stop, start - game.h.z);
      prev = fresh;
    }
    if (name === "cut") check(strikes >= 4 && high > 0.061, "no lunge", strikes, high);
    if (name === "charge") check(stop > 3 && high > 0.148, "missing bound", stop, high);
    if (name === "block") check(stop > 0.55 && stop <= 0.72 && high > 0.09, "blocked lunge", stop, high);
    if (name === "turn") check(strikes >= 4 && Math.cos(hero.rotation.y) > 0.96, "no turn", strikes);
    if (film) {
      const ui = FrostRewind.open(view);
      check(ui && ui.tape.clips.length > 20, "missing combat replay");
      view.frozen = {};
      // Scrub through toe-off, the crossing step and touchdown in
      // both directions. Closing must restore the exact live joints.
      const steps = state.steps;
      for (const t of [1.531, 1.212, 1.474, 1.266, 0.768, 1.761, 1.372, 0.655]) {
        const k = ui.tape.clips.findIndex((c) => c.time >= t);
        check(k >= 0 && ui.tape.clips[k].time - t < 0.017, "lost recorded step", t);
        const clip = FrostRewind.seek(view, ui, k);
        const saved = clips.get(clip.time);
        for (const [j, joint] of joints.entries()) {
          const actual = joint.matrixWorld.elements;
          const diff = Math.max(...saved[j].elements.map((q, i) => Math.abs(q - actual[i])));
          check(diff < 0.00001, "seek moved boot/weapon", j, diff);
        }
        stats.seeks++;
      }
      FrostRewind.close(view, ui);
      const live = clips.get(view.t);
      check(state.steps === steps && live.every((m, j) => m.equals(joints[j].matrixWorld)), "altered live pose");
      view.scene.remove(hero, foe);
    }
    Art.release(view.scene);
  }
  for (const id of [0, 5, 6]) {
    const s = Frost.initial(0);
    s.wins.fill(1);
    s.equip[0] = FrostArsenal.styled(s.equip[0], id, 1, 2);
    const hero = Art.contours.actor(() => Art.warrior(-1, -1, s.equip, false, s.tide));
    for (const hz of [24, 60, 120]) {
      const actions = id === 5 ? ["cut", "charge", "turn", "block", "follow"]
        : id ? ["cut"] : ["cut", "drive", "guard", "cross", "slope"];
      for (const name of actions) drill(hero, id, name, hz, s);
    }
    Art.release(hero);
  }
  Art.release(foe);
  check(stats.stride < 20 && stats.flight < 21.3 && stats.turn < 10.1, "abrupt airborne transfer", JSON.stringify(stats));
  check(stats.hits >= 30 && stats.stamps >= 90, "missing live contacts");
  return stats;
}
if (require.main === module)
  rig(inspect, "Combat boots at load, release and recovery").catch((e) => {
    console.error(e);
    process.exitCode = 1;
  });
