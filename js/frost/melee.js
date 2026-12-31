"use strict";
// Use seconds for the whole cut. Zero of "phase" is the instant that the
// cutting edge crosses the centre line. The renderer also samples between
// frames, so a slow PC still sees the entire motion of the blade.
const FrostMelee = (() => {
  const S = typeof module !== "undefined" ? require("./sweep") : FrostSweep;
  const D = typeof module !== "undefined" ? require("./duel") : FrostDuel;
  const conditions = typeof module !== "undefined" ? require("./conditions") : FrostConditions;
  const P = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const feet = typeof module !== "undefined" ? require("./footwork") : FrostFootwork;
  const B = typeof module !== "undefined" ? require("./ballistics") : FrostBallistics;
  const T = typeof module !== "undefined" ? require("./techniques") : FrostTechniques;
  const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
  const smooth = (n) => clamp(n) ** 2 * (3 - 2 * clamp(n));
  const halfArc = Math.acos(-0.18);
  const windups = [0.087, 0.112, 0.146];
  const follow = [0.228, 0.269, 0.294];
  const lengths = [1.633, 1.667, 1.581];
  // Measured at the first floor contact of each fitted profile. Keep
  // the paving sample on the same side of the waterline even without
  // the live renderer (e.g. a skipped frame on the final downswing).
  const groundEdge = {
    0: [[0.422, 2.519], [0.454, 2.596]],
    1: [[0.288, 2.124], [0.306, 2.178]],
    2: [[0.311, 2.058], [0.335, 2.165]],
    [T.pole]: [[-0.033, 3.839], [-0.035, 3.862]],
  };
  function timeline(id, combo, cooldown = 1, wide = false, beat = 1) {
    if (T.uses(id)) return T.timeline(id, combo, cooldown, wide, beat);
    // Haste shortens the preparation and recovery together. The active
    // interval still fits entirely inside even a fully hastened attack.
    const overhead = combo === 2;
    const wind = windups[id] * (overhead ? 1.36 : combo === 1 ? 0.927 : 1);
    const half = wind * (overhead ? 0.42 : 0.585);
    const tail = follow[id] * (overhead ? 1.186 : 1);
    const speed = Math.min(beat, (cooldown * 0.966) / (wind + tail));
    return {
      id,
      combo,
      overhead,
      wide,
      sign: combo === 1 ? -1 : 1,
      wind: wind * speed,
      half: half * speed,
      life: (wind + tail) * speed,
      length: lengths[id],
      age: 0,
    };
  }
  function start(g, id, power, fixture = /** @type {{x:number,z:number}|null} */ (null)) {
    const h = g.h;
    const branch = g.s.discipline.path[0];
    const balance = g.attributes?.balance;
    const motion = timeline(id, h.combo, h.cd[0], branch === 2, balance?.beat);
    const cut = {
      ...motion,
      inertia: balance?.inertia ?? 1,
      fixture,
      angle: h.angle,
      branch,
      power: power * (motion.wide ? 0.9 : 1),
      taken: new Set(),
      crossed: false,
      crossing: /** @type {any} */ (null),
    };
    cut.crossing = D.predict(g, cut);
    g.art.cut = cut;
    h.swing = cut.life;
    g.emit("backswing", cut);
    return cut;
  }
  function interrupt(g) {
    T.cancel(g);
    const c = g.art.cut;
    if (!c) return;
    if (!c.crossed && !c.taken.size) g.combo = 0;
    g.art.cut = null;
    g.h.swing = 0;
  }
  function sample(c, age = c.age, mark = c.bite) {
    let phase = clamp((age - c.wind) / c.half, -1, 1);
    let press = 0;
    if (c.landed && age > c.landed.at) phase -= feet.bounce(c.landed, age);
    if (mark && age >= mark.at) {
      const t = age - mark.at;
      const returning = mark.drop || mark.solid;
      press = 1 - smooth((t - (returning ? 0.049 : 0.012)) / (returning ? 0.145 : 0.054));
      // A heavy tool checks its downswing at the surface instead of
      // passing through the floor. Release along a small return curve.
      if (returning) {
        const stop = clamp((mark.at - c.wind) / c.half, -1, 0.213);
        const recovery = smooth(t / 0.154);
        phase = stop * (1 - recovery) - (0.278 + 0.429 * mark.elastic) * recovery;
      }
    }
    const load = smooth(age / (c.wind - c.half));
    const linger = smooth((age - c.wind - c.half) / (c.life - c.wind - c.half));
    const blend = load * (1 - linger);
    const sign = c.sign;
    const middle = 1 - Math.abs(phase);
    const width = c.wide ? Math.PI : halfArc;
    const arc = phase * width * sign;
    // The centre of mass follows the wrists, with more commitment for
    // the hammer. Off-axis strikes end with the shoulders wound past centre.
    const drop = c.overhead && !c.wide;
    const shift = (c.overhead ? 0.185 : 0.127) + c.id * 0.042;
    const yaw = drop ? 0.138 * phase : arc;
    const tilt = drop
      ? phase < 0
        ? -phase * 1.438
        : -phase * 0.582
      : (0.138 - 0.29 * (phase + 1) * 0.5) * sign * (1 + c.id * 0.49) + 0.031;
    const turn = drop ? 0.229 * phase : phase * sign * (c.wide ? 1.44 : 0.684);
    const dip = drop ? 0.084 + 0.173 * (phase + 1) * 0.5 : 0.084 + 0.045 * c.id;
    const drive = shift * (0.367 + middle * 0.633);
    // A handle and edge in the actor frame. Aim the wrist from the final,
    // constrained grip towards this edge and sample it again for trails.
    const forward = Math.cos(yaw),
      across = Math.sin(yaw);
    const power = drop ? Math.cos(tilt) : 1;
    const radial = (0.764 + c.length) * power;
    let x = across * radial;
    let z = forward * radial + drive;
    const clear = drop ? 0 : smooth((across - 0.177) / 0.757);
    let y = 1.324 + Math.sin(tilt) * (drop ? 1.86 : 1.64) - dip + 0.593 * clear;
    if (mark && press) {
      const weight = press * (drop || mark.solid ? 1 : 0.724);
      x += (mark.x - x) * weight;
      y += (mark.y - y) * weight;
      z += (mark.z - z) * weight;
    }
    return { blend, phase, arc, yaw, tilt, turn, dip, shift: drive, drop, x, y, z, clear, press };
  }
  function strike(
    g,
    c,
    e,
    ratio = 1,
    force = 1,
    second = false,
    pass = /** @type {{hand:number,last:boolean}|null} */ (null),
    origin = g.h,
    edge = -1,
  ) {
    const h = g.h,
      stat = g.attributes;
    c.taken.add(e);

    const execute = c.branch === 3 && (e.hp / e.max < 0.35 || e.breach > 0);
    const stopped = g.hit(
      e,
      c.power * ratio * (execute ? 1.4 : 1),
      second ? "cross" : "blade",
      origin,
      force * (c.id === T.pair ? ratio : 1),
      second ? 1 : -1,
      pass,
      edge,
    );
    if (second || stopped) return;
    h.mp = Math.min(100, h.mp + 6 + stat.m.drain);
    if (execute) g.heal(Math.ceil(stat.hp * 0.02));
    if (conditions.ice(e) > 0 && g.canShatter) {
      g.canShatter = false;
      g.triggerSigil(2, e);
    }
  }
  // Sweep the full length of the edge between the previous simulation
  // time and this one. Ignore a glancing obstacle behind a clear target.
  // The range check and actor motion remain deterministic at low fps.
  function obstruction(g, c, from) {
    if ((!g.range && !g.raid && !g.vigil && !g.boarding && !g.delve && !P.training(g)) || c.wall) return;
    if (c.fixture) {
      if (c.age >= c.wind) {
        // A shove or a side-step during the wind-up may put a clicked
        // fixture out of reach. Never extend the weapon to its target.
        const block = P.obstacle(g, g.h, c.fixture);
        if (
          !block ||
          Math.hypot(block.x - g.h.x, block.z - g.h.z) > (c.reach ?? 2.12) ||
          (block.x - g.h.x) * Math.sin(c.angle) + (block.z - g.h.z) * Math.cos(c.angle) < 0
        )
          return;
        c.wall = c.wind;
        P.clash(g, block, c.angle, c.id, c.overhead, false, c);
      }
      return;
    }
    if (c.wide || c.taken.size) return;
    const limit = c.parts?.[0] ?? c;
    const begin = Math.max(from, limit.wind - limit.half);
    const end = Math.min(c.age, limit.wind + limit.half);
    if (begin > end) return;
    const tx = Math.sin(c.angle),
      tz = Math.cos(c.angle),
      h = g.h;
    const steps = Math.max(1, Math.ceil(((end - begin) / limit.half) * 23));
    for (let j = 0; j <= steps; j++) {
      const age = begin + ((end - begin) * j) / steps;
      const tip = T.uses(c.id) ? T.sample(c, 0, age) : sample(c, age);
      if (tip.y > 2.62) continue;
      const to = { x: h.x + tx * tip.z + tz * tip.x, z: h.z + tz * tip.z - tx * tip.x };
      const block = P.obstacle(g, h, to);
      if (!block || block.height + 0.231 < tip.y) continue;
      c.wall = age || 0.001;
      P.clash(g, block, c.angle + tip.yaw, c.id, c.overhead, false, c);
      return;
    }
  }
  // Only the committed final downswing reaches the paving. A blocked
  // stroke or one that buried itself in an enemy cannot strike it again.
  // Detect the crossing in simulation time, even when no frame is drawn.
  function land(g, c, from) {
    if (
      !c.overhead ||
      c.wide ||
      c.landed ||
      c.taken.size ||
      c.bite ||
      c.wall ||
      c.fixture ||
      g.result ||
      (T.uses(c.id) && c.parts[0].mode !== "cleave")
    )
      return;
    const at = c.wind + c.half;
    if (from >= at || c.age < at) return;
    const pole = c.id === T.pole;
    const [dx, dz] = groundEdge[c.id][g.h.walk ? 1 : 0];
    const sn = Math.sin(c.angle),
      cs = Math.cos(c.angle);
    const x = g.h.x + dx * cs + dz * sn,
      z = g.h.z - dx * sn + dz * cs;
    if (!g.combatFloor(x, z) || !B.line(g, g.h, { x, z })) return;
    const paving = feet.paving(g, x, z);
    if (!paving) return;
    const hard = !(paving === "snow" || paving === "earth" || paving === "ash");
    const material =
      paving === "ice" || paving === "snow"
        ? "crystal"
        : paving === "deck" || paving === "wood"
          ? "wood"
          : paving === "bronze"
            ? "bronze"
            : "stone";
    const elastic = P.surfaces[material][0] * (hard ? 1 : 0.193);
    const strength = (pole ? 1.11 : [0.609, 0.849, 1.196][c.id]) * (hard ? 1 : 0.723);
    c.landed = { at, elastic };
    const point = {
      x,
      y: 0.036,
      z,
      arm: c.id,
      drop: true,
      normal: c.angle,
      edge: c.angle,
      material,
      elastic,
      speed: strength * 1.46,
    };
    const hit = {
      x,
      y: point.y,
      z,
      material,
      point,
      angle: c.angle,
      force: strength,
      speed: strength * 4.53,
      heavy: true,
      yaw: c.sign,
      ground: paving,
      soft: !hard,
    };
    P.grip(g, hit);
    g.emit("groundStrike", hit);
  }
  function lane(c) {
    return {
      wind: c.wind,
      half: c.half,
      mode: c.overhead && !c.wide ? "drop" : "sweep",
      span: c.wide ? Math.PI : halfArc,
      hand: -c.sign,
      reach: c.wide ? 3.6 : 3.15,
    };
  }
  // A stationary estimate is used only to shape the visible windup.
  // The live sweep tests motion and obstructions again at impact.
  function anticipate(g, c, p = /** @type {ReturnType<typeof lane>|null} */ (null)) {
    if (!c || c.fixture || c.wide || c.crossing || c.special) return null;
    if (p ? !T.uses(c.id) || !c.parts?.includes(p) : !(c.id >= 0 && c.id <= 2)) return null;
    p ??= lane(c);
    const preview = { ...c, age: p.wind + p.half };
    /** @type {(NonNullable<ReturnType<typeof S.trace>> & {e:any})|null} */
    let first = null;
    for (const e of g.enemies) {
      if (e.hp <= 0 || e.shield) continue;
      const contact = S.trace(g, preview, p, 0, e, null);
      if (
        contact &&
        (!first || contact.at < first.at || (contact.at === first.at && contact.edge < first.edge))
      )
        first = { ...contact, e };
    }
    return first;
  }
  function step(g, dt, previous = null) {
    const c = g.art.cut;
    if (!c) return;
    const h = g.h,
      from = c.age;
    c.age += dt;
    if (D.step(g, c, from, dt)) return;
    if (c.age < c.wind + c.half) h.angle = c.angle;
    const free = !c.fixture && !c.stopped && !c.blockedByCargo;
    if (free && T.uses(c.id)) T.basic(g, c, from, strike, previous);
    else if (free && from < c.wind + c.half && c.age >= c.wind - c.half) {
      const p = lane(c);
      const hit = [];
      for (const e of g.enemies) {
        if (e.hp <= 0 || e.shield || c.taken.has(e)) continue;
        const contact = S.trace(g, c, p, from, e, previous);
        if (contact) hit.push({ e, ...contact });
      }
      // Time then distance along the same edge, never render order.
      hit.sort((a, b) => a.at - b.at || a.edge - b.edge);
      for (const { e, origin, edge } of hit) {
        if (c.stopped || g.result) break;
        if (e.hp > 0 && !e.shield) strike(g, c, e, 1, 1, false, null, origin, edge);
      }
    }
    obstruction(g, c, from);
    land(g, c, from);
    if (!c.crossed && c.age + 1e-8 >= c.wind) {
      c.crossed = true;
      if (c.wide) g.emit("sweep", { x: h.x, z: h.z, r: c.parts?.[0].reach ?? 3.6, angle: c.angle });
      const tide = g.s.tide;
      if (c.overhead && tide.crest && free && !c.stopped && !c.blockedByCargo) {
        const radius = 4.8 + tide.crest * 0.55;
        g.emit("tidalCut", { x: h.x, z: h.z, angle: c.angle, r: radius, style: tide.style });
        for (const e of g.enemies) {
          if (e.hp > 0 && !e.shield && Math.hypot(h.x - e.x, h.z - e.z) <= radius && B.line(g, h, e))
            g.hit(e, c.power * 0.35 * tide.crest, "echo");
        }
      }
    }
    if (c.age >= c.life) g.art.cut = null;
  }
  return { timeline, start, interrupt, sample, anticipate, step, obstruction, capture: S.capture };
})();
if (typeof module !== "undefined") module.exports = FrostMelee;
