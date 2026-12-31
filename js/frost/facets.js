"use strict";
// One metric for the warning, the active edge, the contact and the preview.
// A copy is anchored to the hero's earlier position, never their next input.
const FrostFacets = (() => {
  const { sin, cos, hypot, min, max, abs, atan2, PI } = Math;
  const clamp = (n, a = 0, b = 1) => min(b, max(a, n));
  const distance = (a, b) => hypot(b.x - a.x, b.z - a.z);
  const bearing = (a, b) => atan2(b.x - a.x, b.z - a.z);
  const wrap = (a) => atan2(sin(a), cos(a));
  const polar = (p, a, r) => ({ x: p.x + sin(a) * r, z: p.z + cos(a) * r });
  const foot = 0.382;
  const arms = ["剑", "斧", "锤", "弓", "杖", "戟", "双刃"];
  const moves = [
    ["斜斩", "回斩", "劈落"],
    ["刃扫", "钩斩", "裂地"],
    ["横锤", "荡锤", "重凿"],
    ["穿弓", "连珠", "贯穿"],
    ["飞星", "辉星", "坠星"],
    ["突刺", "长扫", "破阵"],
    ["左切", "右切", "交剪"],
  ];
  const names = {
    chain: "折雷",
    frost: "雪轮",
    meteor: "陨火",
    bash: "盾击",
    riposte: "架反",
    salvo: "箭雨",
    collapse: "星瀑",
  };
  const sources = new Set([...Object.keys(names), "blade", "cross", "art", "arrow", "spark", "flurry"]);
  const inks = [0xf4cb90, 0xf49459, 0x6fe9ff, 0xc59bff];
  function circle(p, r) {
    return { form: "disk", x: p.x, z: p.z, reach: r, angle: 0, half: PI, r: 0, turn: 1 };
  }
  function line(p, angle, reach, r) {
    return { form: "line", x: p.x, z: p.z, reach, angle, half: 0, r, turn: 1 };
  }
  function fan(p, angle, reach, half, turn = 1) {
    return { form: "fan", x: p.x, z: p.z, angle, reach, half, r: 0.111, turn };
  }
  // Signed distance to an arbitrary segment. The line's radius is part
  // of the *weapon*, the extra foot radius is added by the target test.
  function segment(x, z, dx, dz) {
    const u = clamp((dx * x + dz * z) / (dx * dx + dz * dz || 1));
    return hypot(x - dx * u, z - dz * u);
  }
  function gap(a, p) {
    const x = p.x - a.x,
      z = p.z - a.z,
      d = hypot(x, z);
    if (a.form === "disk") return d - a.reach;
    if (a.form === "ring") return abs(d - a.reach) - a.r;
    if (a.form === "tide") return d - a.reach - a.r;
    if (a.form === "line") return segment(x, z, sin(a.angle) * a.reach, cos(a.angle) * a.reach) - a.r;
    const q = wrap(atan2(x, z) - a.angle);
    if (abs(q) <= a.half) return d - a.reach - a.r;
    const t = a.angle + Math.sign(q) * a.half;
    return segment(x, z, sin(t) * a.reach, cos(t) * a.reach) - a.r;
  }
  function edge(a, u) {
    const t = clamp(u);
    if (a.form === "tide") return { ...a, form: "ring", reach: a.reach * (1 - t) };
    if (a.form === "disk") return circle(a, a.reach * (0.17 + 0.83 * t));
    if (a.form === "line") {
      const w = min(a.reach, 0.72 + a.r),
        v = polar(a, a.angle, (a.reach - w) * t);
      return line(v, a.angle, w, a.r);
    }
    return line(a, a.angle + a.turn * (2 * t - 1) * a.half, a.reach, a.r);
  }
  // Player movement and edge movement are simultaneous. Bound the tip's
  // travel plus hero displacement to at most 53 mm between samples, then
  // bisect the first intersection. One strike can hit a body only once.
  function touch(a, u0, u1, h0, h1, r = foot) {
    const dx = h1.x - h0.x,
      dz = h1.z - h0.z;
    const tip = a.reach * (a.form === "fan" ? 2 * a.half : 1) * abs(u1 - u0);
    const steps = clamp(Math.ceil((tip + hypot(dx, dz)) / 0.053), 1, 512);
    function at(t) {
      const u = u0 + t * (u1 - u0);
      const p = { x: h0.x + t * dx, z: h0.z + t * dz };
      return gap(edge(a, u), p) <= r;
    }
    for (let i = 0; i <= steps; i++) {
      if (!at(i / steps)) continue;
      if (i === 0) return 0;
      let lo = (i - 1) / steps,
        hi = i / steps;
      // A cue can span the full sweep while a live test only spans a
      // tick. Agree at the exact boundary of a timed defence.
      for (let j = 0; j < 26; j++) {
        const mid = (lo + hi) * 0.5;
        if (at(mid)) hi = mid;
        else lo = mid;
      }
      return hi;
    }
    return -1;
  }
  // Uncaught strokes in the later halls can return. A spent disk contracts
  // as a ring, so a shield can meet its leading edge on the way back in.
  function reverse(a) {
    if (a.form === "disk") return { ...a, form: "tide", r: 0.266 };
    if (a.form === "fan") return { ...a, turn: -a.turn };
    const b = polar(a, a.angle, a.reach);
    return line(b, wrap(a.angle + PI), a.reach, a.r);
  }
  function history(p, blade) {
    if (!p || p.lethal || p.defender || !sources.has(p.source) || !(p.n > 0)) return null;
    const s = p.source,
      q = p.point;
    const i = q?.arm >= 0 && q.arm < 7 ? q.arm : clamp(blade, 0, 6);
    const combo = clamp(p.combo | 0, 0, 2);
    const angle = Number.isFinite(p.entry?.yaw) ? p.entry.yaw : p.angle;
    if (!Number.isFinite(angle)) return null;
    const name = names[s] || arms[i] + "·" + moves[i][combo];
    const style =
      s === "meteor" || s === "frost" || s === "collapse" || s === "salvo"
        ? "disk"
        : s === "chain" || s === "spark" || s === "arrow" || s === "bash" || q?.thrust || q?.drop
          ? "line"
          : "fan";
    const d = p.range > 0 ? p.range : hypot(p.fromX - p.x, p.fromZ - p.z);
    const school = p.school | 0;
    return {
      source: s,
      i,
      combo,
      angle,
      school,
      name,
      style,
      ink: inks[school],
      // Reflect the measured blade length, not the new wielder's reach.
      distance: Number.isFinite(d) ? clamp(d, 0.696, 6.8) : 1.82,
      turn: p.yaw > 0 ? 1 : p.yaw < 0 ? -1 : combo === 1 ? -1 : 1,
      weight: clamp(p.force, 0.49, 1.381),
      heavy: !!(q?.drop || p.heavy || combo === 2),
    };
  }
  // The specter stands along the reflected incoming bearing. Rotate the
  // entire replay at the rim instead of dropping its origin off the tower.
  function image(sample, mark, inside) {
    const t = sample;
    const ranged = t.source === "chain" || t.i === 3 || t.i === 4;
    const d = ranged ? clamp(t.distance, 3.04, 5.6) : clamp(t.distance, 1.23, t.i === 5 ? 3.35 : 2.68);
    let angle = wrap(t.angle + PI),
      stand = polar(mark, angle, -d);
    for (let j = 1; !inside(stand.x, stand.z) && j <= 36; j++) {
      angle = wrap(t.angle + PI + (Math.ceil(j / 2) * (j % 2 ? 1 : -1) * PI) / 18);
      stand = polar(mark, angle, -d);
    }
    const shape =
      t.style === "disk"
        ? circle(mark, t.source === "frost" ? 3.32 : t.heavy ? 2.92 : 2.58)
        : t.style === "line"
          ? line(stand, angle, d + (ranged ? 2.376 : 0.931), t.heavy ? 0.693 : ranged ? 0.465 : 0.481)
          : fan(stand, angle, d + (t.heavy ? 1.08 : 0.859), t.i === 6 ? 1.256 : 0.936, t.turn);
    return { stand, angle, shape };
  }
  return {
    clamp,
    distance,
    bearing,
    wrap,
    polar,
    foot,
    arms,
    moves,
    inks,
    circle,
    line,
    fan,
    gap,
    edge,
    touch,
    history,
    image,
    reverse,
  };
})();
if (typeof module !== "undefined") module.exports = FrostFacets;
