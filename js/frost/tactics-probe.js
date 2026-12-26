"use strict";
// Ask the combat solvers about one stationary, unguarded knight in the
// locked demonstration. The aim and cast origins belong to the lesson,
// so moving a marker cannot retarget an attack or write to a live World.
const FrostTacticsProbe = (() => {
  const Core = typeof module !== "undefined" ? require("./model") : Frost;
  const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const Ray = typeof module !== "undefined" ? require("./trajectory") : FrostTrajectory;
  const K = typeof module !== "undefined" ? require("./regalia") : FrostRegalia;
  const R = typeof module !== "undefined" ? require("./roadborn") : FrostRoadborn;
  const M = typeof module !== "undefined" ? require("./marionette") : FrostMarionette;
  const D = typeof module !== "undefined" ? require("./boarding-course") : FrostBoardPath;
  const S = typeof module !== "undefined" ? require("./boarding-steel") : FrostBoardSteel;
  const T = typeof module !== "undefined" ? require("./threat") : FrostThreat;
  const { distance, along } = S;
  const colors = { impact: "#ffac87", clear: "#8dedd1", counter: "#9ed7ff", blocked: "#e6c996" };
  const r = P.knightRadius;
  function stationary(c, p) {
    // The studio has no bystanders. In particular the other officer cannot
    // stand in front of the round using his off-stage spawn position.
    return Object.assign(Object.create(c.g), {
      h: { ...c.g.h, x: p.x, z: p.z },
      enemies: [],
      vigil: null,
    });
  }
  function test(c, point) {
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.z)) return null;
    const p = { x: point.x, z: point.z };
    const { id, origin: o, s, a } = c;
    function verdict(kind, label, time = /** @type {number|null} */ (null)) {
      const lure = id === "loom" && !!a.anvil && distance(a.anvil, p) <= a.anvil.r + 1e-7;
      return { kind, label, time, p, radius: r, color: colors[kind], lure };
    }
    const blocked = (note) => verdict("blocked", note);
    const clear = () => {
      // A lance can miss the marker even when the charging body would
      // displace the knight. Never recommend the space under the animal.
      if (id === "road" || id === "winch") {
        const end = id === "road" ? R.body(a, 1, 1) : a.end;
        if (Ray.capsule(o, end, p, p, P.profile(c.g, c.e)[0] + r) <= 1) return blocked("冲刺会推开");
      }
      return verdict("clear", "避开整招");
    };
    const at = (u) => c.tell + u * c.span;
    const hit = (t) => verdict("impact", t.toFixed(2) + " 秒触身", t);
    if (c.g.boarding && !D.inside(p.x, p.z, r)) {
      return blocked(D.posts.some((q) => distance(p, q) < r + q.r) ? "炮位或桅柱" : "甲板之外");
    }
    if (c.g.caravan && distance(p, c.g.caravan.arena) > c.g.caravan.arena.r - r) return blocked("场地之外");
    if (id === "loom") {
      const d = M.road;
      if (p.x < d.west + r || p.x > d.east - r || p.z < d.north + r || p.z > d.south - r)
        return blocked("街道之外");
    }
    if (
      distance(o, p) < P.profile(c.g, c.e)[0] + r ||
      (c.other && distance(c.other, p) < P.profile(c.g, c.other)[0] + r)
    )
      return blocked("敌人占位");
    if (id === "road") {
      const touch = R.first(a, 0, 1, p, p, r);
      return touch ? hit(at(touch.u)) : clear();
    }
    if (id === "regalia") {
      if (!s.zone) {
        for (let i = 1; i < s.path.length; i++) {
          const t = Ray.capsule(s.path[i - 1], s.path[i], p, p, r + K.rim);
          if (t <= 1) return hit(at((i - 1 + t) / (s.path.length - 1)));
        }
        return clear();
      }
      if (s.zone === 1) {
        const touch = K.press(s, p, p, 0, 1);
        return touch ? hit(at(touch.at)) : clear();
      }
      const wave = K.mirror(s, p, p, 0, 1);
      if (!wave) return clear();
      return wave.gap ? verdict("counter", "破镜缺口", at(wave.at)) : hit(at(wave.at));
    }
    if (id === "steel") {
      const w = { ...c.w, t: c.span, x: p.x - o.x, z: p.z - o.z };
      const touch = T.trace(stationary(c, p), o, w, c.span);
      return touch ? hit(c.tell + touch.time) : clear();
    }
    if (id === "loom") {
      let first = Infinity;
      for (const t of a.tracks) {
        const touch = a.id === 2 ? M.moonContact(a, t, 0, 1, p, p) : R.trace(t, 0, 1, p, p, r);
        if (touch) first = Math.min(first, at(touch.u));
      }
      for (const f of a.falls) if (M.fallHit(a, f, p)) first = Math.min(first, f.land);
      if (Number.isFinite(first)) return hit(first);
      if (a.anvil && distance(a.anvil, p) <= a.anvil.r + 1e-7) {
        // When a live lamp follows the knight, leave at lock. The red
        // circles remain the fixed landings of this demonstration.
        return verdict("counter", "引灯后离开", a.falls[0].lock);
      }
      return clear();
    }
    if (id === "toll") {
      for (const [i, ring] of c.g.danger.entries()) if (Core.dangerAt(ring, p)) return hit(c.impacts[i]);
      return clear();
    }
    if (id === "echo") {
      // Match the continuous 0.626 m spell corridor used for low bolts
      // by World.step during the watch. Keep the whole crossing in play.
      let crossing = Infinity;
      for (const caster of [o, c.other]) {
        const end = along(caster, caster.angle, 5.5 * c.span);
        crossing = Math.min(crossing, Ray.capsule(caster, end, p, p, 0.626));
      }
      return crossing <= 1 ? hit(at(crossing)) : clear();
    }
    if (id === "load") {
      const g = stationary(c, p);
      const round = { ...c.ball, elapsed: 0 };
      const touch = S.trace(g, round, c.span, Ray.snap(g));
      return touch?.kind === "body" ? hit(c.tell + touch.age) : clear();
    }
    const touch = S.touch(a, 0, a.until, p, p, D.reach);
    return touch ? hit(c.tell + touch.u * a.span) : clear();
  }
  return { test };
})();
if (typeof module !== "undefined") module.exports = FrostTacticsProbe;
