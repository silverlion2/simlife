"use strict";
// Use seconds for the whole cut. Zero of "phase" is the instant that the
// cutting edge crosses the centre line. The renderer also samples between
// frames, so a slow PC still sees the entire motion of the blade.
const FrostMelee = (() => {
  const B = typeof module !== "undefined" ? require("./ballistics") : FrostBallistics;
  const T = typeof module !== "undefined" ? require("./techniques") : FrostTechniques;
  const clamp = (n, a = 0, b = 1) => Math.max(a, Math.min(b, n));
  const smooth = (n) => clamp(n) ** 2 * (3 - 2 * clamp(n));
  const halfArc = Math.acos(-0.18);
  const windups = [0.087, 0.112, 0.146];
  const follow = [0.228, 0.269, 0.294];
  const lengths = [1.633, 1.667, 1.581];
  function timeline(id, combo, cooldown = 1, wide = false) {
    if (T.uses(id)) return T.timeline(id, combo, cooldown, wide);
    // Haste shortens the preparation and recovery together. The active
    // interval still fits entirely inside even a fully hastened attack.
    const overhead = combo === 2;
    const wind = windups[id] * (overhead ? 1.36 : combo === 1 ? 0.927 : 1);
    const half = wind * (overhead ? 0.42 : 0.585);
    const tail = follow[id] * (overhead ? 1.186 : 1);
    const speed = Math.min(1, (cooldown * 0.966) / (wind + tail));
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
  function start(g, id, power) {
    const h = g.h;
    const branch = g.s.discipline.path[0];
    const motion = timeline(id, h.combo, h.cd[0], branch === 2);
    const cut = {
      ...motion,
      angle: h.angle,
      branch,
      power: power * (motion.wide ? 0.9 : 1),
      taken: new Set(),
      crossed: false,
    };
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
  function sample(c, age = c.age) {
    const phase = clamp((age - c.wind) / c.half, -1, 1);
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
    const x = across * radial;
    const z = forward * radial + drive;
    const clear = drop ? 0 : smooth((across - 0.177) / 0.757);
    const y = 1.324 + Math.sin(tilt) * (drop ? 1.86 : 1.64) - dip + 0.593 * clear;
    return { blend, phase, arc, yaw, tilt, turn, dip, shift: drive, drop, x, y, z, clear };
  }
  function strike(g, c, e, ratio = 1, force = 1, second = false, pass = /** @type {{hand:number,last:boolean}|null} */ (null)) {
    const h = g.h,
      stat = g.attributes;
    c.taken.add(e);
    if (!second) h.mp = Math.min(100, h.mp + 6 + stat.m.drain);
    const execute = c.branch === 3 && (e.hp / e.max < 0.35 || e.breach > 0);
    g.hit(
      e,
      c.power * ratio * (execute ? 1.4 : 1),
      second ? "cross" : "blade",
      h,
      force * (c.id === T.pair ? ratio : 1),
      second ? 1 : -1,
      pass,
    );
    if (second) return;
    if (execute) g.heal(Math.ceil(stat.hp * 0.02));
    if (e.stun > 0 && g.canShatter) {
      g.canShatter = false;
      g.triggerSigil(2, e);
    }
  }
  function step(g, dt) {
    const c = g.art.cut;
    if (!c) return;
    const h = g.h,
      from = c.age;
    c.age += dt;
    if (c.age < c.wind + c.half) h.angle = c.angle;
    if (T.uses(c.id)) T.basic(g, c, from, strike);
    else if (from < c.wind + c.half && c.age >= c.wind - c.half) {
      const reach = c.wide ? 3.6 : 3.15;
      const over = c.overhead && !c.wide;
      const hit = [];
      for (const e of g.enemies) {
        if (e.hp <= 0 || e.shield || c.taken.has(e)) continue;
        const x = e.x - h.x,
          z = e.z - h.z,
          d = Math.hypot(x, z);
        if (d > reach + ((g.zone === 3 || g.siege || g.wreck) && e.kind === 2 ? 1.15 : 0)) continue;
        const diff = Math.atan2(x, z) - c.angle;
        const a = d < 0.025 ? 0 : Math.atan2(Math.sin(diff), Math.cos(diff)) * c.sign;
        if (!c.wide && Math.abs(a) > halfArc) continue;
        // An overhead stroke spreads outwards from the landing point.
        const time =
          c.wind + c.half * (over ? (Math.abs(a) / halfArc) * 0.586 : a / (c.wide ? Math.PI : halfArc));
        if (time + 1e-8 < from || time > c.age + 1e-8 || !B.line(g, h, e)) continue;
        hit.push({ e, time });
      }
      // Several bodies can fall into one substep. Use the same order as
      // the blade, independent of their insertion order in the room.
      hit.sort((a, b) => a.time - b.time);
      for (const { e } of hit) if (e.hp > 0 && !e.shield) strike(g, c, e);
    }
    if (!c.crossed && c.age + 1e-8 >= c.wind) {
      c.crossed = true;
      if (c.wide) g.emit("sweep", { x: h.x, z: h.z, r: c.parts?.[0].reach ?? 3.6, angle: c.angle });
      const tide = g.s.tide;
      if (c.overhead && tide.crest) {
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
  return { timeline, start, interrupt, sample, step };
})();
if (typeof module !== "undefined") module.exports = FrostMelee;
