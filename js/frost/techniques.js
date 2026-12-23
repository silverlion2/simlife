"use strict";
// Paired blades and halberds use distinct windows for each active edge.
// Distances, arcs and times are in world units, radians and seconds. The
// model, floor projection, trails and combat consume the same coordinates.
const FrostTechniques = (() => {
  const B = typeof module !== "undefined" ? require("./ballistics") : FrostBallistics;
  const pole = 5,
    pair = 6,
    pi = Math.PI;
  const uses = (id) => id === pole || id === pair;
  const lock = (id) => (id === pole ? 4.13 : id === pair ? 2.35 : 2.85);
  const tip = 2.81,
    reach = 4.41,
    short = 2.58,
    fan = 1.64;
  const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
  const ease = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t));
  const wrap = (t) => Math.atan2(Math.sin(t), Math.cos(t));
  const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const large = (g, e) => (g.zone === 3 || g.siege || g.wreck || g.delve) && e.kind === 2;
  const edge = (g, e) => Math.max(0, dist(g.h, e) - (large(g, e) ? 1.15 : 0));
  const pass = (c, i) =>
    c.parts.length > 1 ? { hand: c.parts[i].hand, last: i === c.parts.length - 1 } : null;
  function stroke(hand, wind, half, mode, span, reach, ratio = 1) {
    return { hand, wind, half, mode, span, reach, ratio };
  }
  function timeline(id, combo, cooldown, wide = false, beat = 1) {
    const twin = id === pair;
    const final = combo === 2;
    const swing = twin || wide || combo === 1;
    const part = twin ? (combo === 1 ? 1 : -1) : -1;
    const pose = swing ? "sweep" : final ? "cleave" : "jab";
    const base = twin ? (final ? 0.337 : 0.246) : final ? 0.481 : 0.397;
    const scale = Math.min(beat, (0.966 * cooldown) / base);
    const wind = (twin ? 0.093 : final ? 0.202 : 0.151) * scale;
    const half = (twin ? 0.043 : swing ? 0.089 : 0.058) * scale;
    const blade = twin ? 1.189 : 3.246;
    const r = twin ? short + (wide ? 0.362 : 0) : reach;
    const span = wide ? pi : twin ? fan : 1.81;
    const parts = [stroke(part, wind, half, pose, span, r, twin && final ? 0.475 : 1)];
    if (twin && final) parts.push(stroke(1, 0.195 * scale, half, "sweep", span, r, 0.525));
    return {
      id,
      combo,
      overhead: final,
      wide,
      sign: -part,
      wind,
      half: parts[parts.length - 1].wind + half - wind,
      life: base * scale,
      blade,
      age: 0,
      parts,
    };
  }
  // Use the radius of the body, not the centre of a large creature behind
  // the far edge of the weapon. No bonus for being inside an enemy model.
  function basic(g, c, from, hit) {
    const h = g.h,
      contacts = [];
    c.hands ??= c.parts.map(() => new Set());
    for (const [i, p] of c.parts.entries()) {
      if (from > p.wind + p.half || c.age + 1e-8 < p.wind - p.half) continue;
      const struck = c.hands[i];
      for (const e of g.enemies) {
        if (e.hp <= 0 || e.shield || struck.has(e)) continue;
        const d = dist(h, e),
          big = large(g, e);
        const radial = edge(g, e);
        if (radial > p.reach) continue;
        const a = d < 0.025 ? 0 : wrap(Math.atan2(e.x - h.x, e.z - h.z) - c.angle);
        let phase;
        if (p.mode === "sweep") {
          if (Math.abs(a) > p.span) continue;
          phase = (-p.hand * a) / p.span;
        } else {
          const projection = Math.cos(a) * d;
          const band = (p.mode === "jab" ? 0.68 : 1.02) + radial * 0.121 + (big ? 0.891 : 0);
          if (projection < -0.126 || Math.abs(Math.sin(a) * d) > band) continue;
          phase =
            p.mode === "jab"
              ? clamp((radial - 1.69) / 2.47, -0.76, 0.94)
              : clamp((radial - 3.12) * -0.23, -0.572, 0.336);
        }
        const at = p.wind + p.half * phase;
        if (at < from - 1e-8 || at > c.age + 1e-8 || !B.line(g, h, e)) continue;
        struck.add(e);
        contacts.push({ i, at, e, p, edge: radial });
      }
    }
    contacts.sort((a, b) => a.at - b.at || a.edge - b.edge || a.i - b.i);
    for (const { e, p, edge, i } of contacts) {
      if (e.hp <= 0 || e.shield || g.result) continue;
      const keen = c.id === pole && edge >= tip;
      const seen = c.taken.has(e);
      const ratio = p.ratio * (keen ? 1.22 : 1);
      hit(g, c, e, ratio, keen ? 1.5 : 1, seen, pass(c, i));
      if (keen) g.emit("halberdTip", { x: e.x, z: e.z, angle: c.angle, part: i });
    }
  }
  // Clip the charge as one straight segment. Normal WASD movement may
  // slide around a wall. A player who committed to a thrust may not.
  function shape(g, id, charge) {
    const h = g.h;
    const { x, z, angle } = h;
    if (id === pair)
      return {
        x,
        z,
        angle,
        id,
        charge,
        r: 2.73 + 0.69 * charge,
        count: 3 + Number(charge >= 0.499) + Number(charge >= 0.999),
      };
    const dx = Math.sin(angle),
      dz = Math.cos(angle);
    let travel = 2.17 + 3.38 * charge;
    const r = 0.842 + 0.57 * charge;
    for (const e of g.enemies) {
      if (e.hp <= 0 || !(e.kind === 2 || e.deep >= 2 || e.anchor)) continue;
      const along = (e.x - x) * dx + (e.z - z) * dz;
      if (along <= 0 || Math.abs((e.x - x) * dz - (e.z - z) * dx) > r + (large(g, e) ? 0.92 : 0)) continue;
      travel = Math.min(travel, Math.max(0, along - (large(g, e) ? 3.61 : 2.51)));
    }
    let clear = 0;
    const requested = travel + 3.95;
    const steps = Math.ceil(requested / 0.09);
    for (let i = 1; i <= steps; i++) {
      const d = (requested * i) / steps;
      if (!g.combatFloor(x + dx * d, z + dz * d)) break;
      clear = d;
    }
    travel = Math.min(travel, clear);
    return { x, z, angle, id, charge, travel, r, length: clear };
  }
  function covers(p, e, pad = 0) {
    if (p.id === pair) return dist(e, p) <= p.r + pad;
    const dx = Math.sin(p.angle),
      dz = Math.cos(p.angle);
    const x = e.x - p.x,
      z = e.z - p.z,
      d = x * dx + z * dz;
    return d >= -0.18 && d <= p.length + pad && Math.abs(x * dz - z * dx) <= p.r + pad * 0.61;
  }
  function begin(g, p, dmg, force) {
    const twin = p.id === pair;
    const n = twin ? p.count : 1;
    const d = twin ? 0.137 : 0.326;
    const parts = Array.from({ length: n }, (_, i) =>
      twin
        ? stroke(
            i % 2 ? 1 : -1,
            0.109 + i * d,
            0.061,
            "sweep",
            i === n - 1 ? pi : 1.971,
            p.r,
            i === n - 1 ? 0.41 : 0.59 / (n - 1),
          )
        : stroke(-1, 0.18, 0.16, "couch", 0.106, 3.95),
    );
    const life = parts[parts.length - 1].wind + (twin ? 0.227 : 0.355);
    const c = {
      ...p,
      parts,
      dmg,
      force,
      combo: 2,
      age: 0,
      life,
      taken: new Set(),
      hands: parts.map(() => new Set()),
      advanced: 0,
      special: true,
      blade: twin ? 1.189 : 3.246,
    };
    g.art.assault = c;
    g.lock = g.target = null;
    g.h.angle = p.angle;
    g.h.swing = life;
    g.h.cd[0] = Math.max(g.h.cd[0], life * 0.894);
    g.art.released = 0;
    g.emit("technique", c);
    return c;
  }
  const extend = (t) => ease((t - 0.054) / 0.128);
  const advance = (c, t) => ease((t - 0.066) / 0.275) * c.travel;
  function step(g, dt) {
    const c = g.art.assault;
    if (!c) return;
    if (g.result || g.town) return cancel(g);
    const h = g.h,
      from = c.age,
      contacts = [];
    c.age += dt;
    h.angle = c.angle;
    const twin = c.id === pair;
    const sn = Math.sin(c.angle),
      cs = Math.cos(c.angle);
    if (!twin) {
      const progress = advance(c, c.age);
      h.x = c.x + sn * progress;
      h.z = c.z + cs * progress;
      c.advanced = progress;
    }
    for (const [i, p] of c.parts.entries()) {
      const start = p.wind - p.half,
        end = p.wind + p.half;
      if (twin ? from > end || c.age < start : from > 0.371 || c.age < 0.054) continue;
      if (!p.swing) {
        p.swing = true;
        g.emit("techPass", { i, p, c });
      }
      for (const e of g.enemies) {
        if (
          e.hp <= 0 ||
          e.shield ||
          c.hands[i].has(e) ||
          !covers(c, e, large(g, e) ? 1.15 : 0) ||
          !B.line(g, h, e)
        )
          continue;
        let at;
        if (twin) {
          const dx = e.x - c.x,
            dz = e.z - c.z;
          const a = Math.abs(dx) + Math.abs(dz) < 0.018 ? 0 : wrap(Math.atan2(dx, dz) - c.angle);
          if (Math.abs(a) > p.span) continue;
          at = p.wind - ((p.hand * a) / p.span) * p.half;
          if (at < from - 1e-8 || at > c.age + 1e-8) continue;
        } else {
          const along = (e.x - c.x) * sn + (e.z - c.z) * cs;
          // Sweep the entire extension even across a long frame.
          const exposed = 1.231 + 2.719 * extend(c.age) + c.advanced;
          if (along > exposed + (large(g, e) ? 1.15 : 0)) continue;
          at = along;
        }
        c.hands[i].add(e);
        contacts.push({ i, e, at, p });
      }
    }
    contacts.sort((a, b) => a.at - b.at || a.i - b.i);
    for (const { p, e, i } of contacts) {
      if (e.hp <= 0 || e.shield || g.result) continue;
      const seen = c.taken.has(e);
      const force = c.force * p.ratio;
      c.taken.add(e);
      g.hit(
        e,
        c.dmg * p.ratio,
        seen ? "flurry" : "art",
        twin ? h : c,
        force,
        i === c.parts.length - 1 ? 2 : i % 2,
        pass(c, i),
      );
      if (!twin) g.emit("halberdTip", { x: e.x, z: e.z, angle: c.angle, part: i });
    }
    if (c.age >= c.life) g.art.assault = null;
  }
  function cancel(g) {
    if (!g.art.assault) return;
    g.art.assault = null;
    g.h.swing = 0;
  }
  // Endpoints are defined in actor space. A hand-specific curve drives
  // the wrists, weapon meshes and both edges of each trail.
  function sample(c, index = 0, age = c.age) {
    const p = c.parts[index],
      twin = c.id === pair;
    let phase = clamp((age - p.wind) / p.half, -1, 1);
    if (c.landed && p.mode === "cleave") {
      const feet = typeof module !== "undefined" ? require("./footwork") : FrostFootwork;
      phase -= feet.bounce(c.landed, age);
    }
    const hand = p.hand;
    const start = p.wind - p.half,
      end = p.wind + p.half;
    const before = Math.min(start, c.special ? 0.109 : 0.113);
    const after = Math.min(c.life - end, c.special ? 0.154 : 0.199);
    const blend =
      ease((age - start + before) / Math.max(0.01, before)) * (1 - ease((age - end) / Math.max(0.01, after)));
    const full = phase * 0.5 + 0.5;
    const side = -hand;
    const sweep = p.mode === "sweep";
    let yaw, tilt, turn, shift, dip;
    if (sweep) {
      yaw = side * phase * p.span;
      tilt = (twin ? 0.292 : 0.199) * (1 - 2 * full) + 0.055;
      turn = side * phase * (p.span > pi - 0.01 ? 2.519 : twin ? 0.779 : 0.933);
      shift = (twin ? 0.207 : 0.183) * (1 - Math.abs(phase) * 0.67);
      dip = (twin ? 0.072 : 0.096) + 0.056 * full;
    } else if (p.mode === "cleave") {
      yaw = -0.073 - 0.037 * full;
      tilt = phase < 0 ? -phase * 1.462 : -phase * 0.139;
      turn = 0.524 * phase;
      shift = 0.263 * full;
      dip = 0.088 + 0.219 * full;
    } else {
      const push = p.mode === "couch" ? ease((age - 0.05) / 0.12) : ease(full);
      yaw = -0.184 + 0.145 * push;
      tilt = p.mode === "couch" ? 0.087 - 0.131 * push : 0.231 - 0.293 * push;
      turn = -0.692 + 0.852 * push;
      shift = -0.19 + 0.527 * push;
      dip = 0.086 + 0.142 * push;
    }
    const length = c.blade + (twin ? 0.829 : 0.679);
    const radial = Math.cos(tilt) * length;
    const x = Math.sin(yaw) * radial;
    const z = Math.cos(yaw) * radial + shift;
    const y = 1.367 - dip + Math.sin(tilt) * length;
    return { x, y, z, blend, phase, hand, tilt, turn, dip, shift, yaw, mode: p.mode };
  }
  return {
    pole,
    pair,
    uses,
    lock,
    edge,
    tip,
    reach,
    short,
    timeline,
    basic,
    shape,
    covers,
    begin,
    step,
    cancel,
    sample,
    extend,
    advance,
  };
})();
if (typeof module !== "undefined") module.exports = FrostTechniques;
