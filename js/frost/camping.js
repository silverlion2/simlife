"use strict";
// A single travelling shelter, not another settlement. Pitch it within
// sight on a clear patch of land. The choice is provisional until applied.
const FrostCamping = (() => {
  const R = typeof module !== "undefined" ? require("./reach") : FrostReach;
  const { sin, cos, round, PI, abs, min, floor, ceil } = Math;
  const id = R.sites.length;
  const styles = ["风帆帐", "松枝棚", "行商篷"];
  const dyes = ["绛红", "苔绿", "琥珀", "霜蓝"];
  const coats = ["赤麋", "苔影", "铜焰", "霜华"];
  const tones = ["#bd5940", "#75aa6c", "#d0933e", "#69b6c9"];
  const whole = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
  const bearing = (k) => (k * PI) / 4;
  const turn = (a) => ((round((a * 4) / PI) % 8) + 8) % 8;
  const name = (t) => (t ? dyes[t.dye] + "·" + styles[t.style] : "行营");
  function spot(t) {
    if (!t) return null;
    return { id, kind: "tent", name: name(t), x: t.x, z: t.z, r: 1.48, angle: t.angle, zone: 0 };
  }
  const mouth = (t) => R.point(t.x + sin(t.angle) * 2.26, t.z + cos(t.angle) * 2.26);
  function clear(p) {
    if (
      !p ||
      !Number.isFinite(p.x) ||
      !Number.isFinite(p.z) ||
      R.water(p.x, p.z) < 3.95 ||
      R.road(p.x, p.z) < 4.1
    )
      return false;
    // Every facing, the bed, the front step and the fire must stay dry.
    for (const q of R.sites) if (R.gap(q, p) < q.r + 5.84) return false;
    for (const q of R.clearings) if (R.gap(q, p) < 12.38) return false;
    for (const q of R.camps) if (R.gap(q, p) < 11.5) return false;
    for (const q of R.rocks) if (R.gap(q, p) < q.r + 2.84) return false;
    for (const q of R.trees) if (R.gap(q, p) < q.r + 2.84) return false;
    for (let i = 0; i < 8; i++) {
      const a = bearing(i);
      if (!R.land(p.x + sin(a) * 2.54, p.z + cos(a) * 2.54, 0.42)) return false;
    }
    return true;
  }
  function unlocked(b, i) {
    return whole(i, 3) && (!i || b.stars[i - 1] === 1);
  }
  function valid(t) {
    if (t === null) return true;
    return (
      !!t &&
      Object.keys(t).length === 5 &&
      Number.isInteger(t.x) &&
      Number.isInteger(t.z) &&
      abs(t.x) < R.bounds.x &&
      abs(t.z) < R.bounds.z &&
      Number.isFinite(t.angle) &&
      t.angle === bearing(turn(t.angle)) &&
      whole(t.style, 2) &&
      whole(t.dye, 3) &&
      clear(t)
    );
  }
  function safe(g) {
    return (
      !!g?.range &&
      !g.range.scout &&
      !g.range.skiff &&
      !g.result &&
      !g.range.anger &&
      !g.range.rescue &&
      !g.range.spoor
    );
  }
  const reach = 10;
  const here = (g, t) => !!(t && R.gap(g.h, t) <= reach && R.clear(g.h, t, 0.36));
  // Prefer a small selection of distinct, nearby sites. A second, wider
  // search can advise the player where to walk. It cannot move the tent.
  function plots(g, beyond = false) {
    if (!safe(g)) return [];
    const r = beyond ? 48 : reach,
      origin = g.h;
    const found = [],
      ordered = [];
    const old = g.s.range.tent;
    if (!beyond && here(g, old)) found.push(old);
    for (let i = -r; i <= r; i++)
      for (let j = -r; j <= r; j++) {
        const p = R.point(round(origin.x) + i, round(origin.z) + j);
        const d = R.gap(p, origin);
        if (d > r || !clear(p) || (!beyond && !here(g, p))) continue;
        ordered.push({ p, score: beyond ? d : abs(4.2 - d) + d * 0.195 });
      }
    for (const { p } of ordered.sort((a, b) => a.score - b.score)) {
      if (!found.some((q) => R.gap(p, q) < 3.8)) {
        found.push(p);
        if (found.length >= (beyond ? 1 : 6)) break;
      }
    }
    return found;
  }
  function proposal(g, p) {
    const old = g.s.range.tent;
    const angle =
      old && R.gap(p, old) < 0.01 ? old.angle : bearing(turn(Math.atan2(g.h.x - p.x, g.h.z - p.z)));
    return { x: p.x, z: p.z, angle, style: old?.style ?? 0, dye: old?.dye ?? 0 };
  }
  function pitch(g, t, coat) {
    if (!safe(g) || !t || !valid(t) || !here(g, t) || !unlocked(g.s.range, coat)) return false;
    g.direction(0, 0, true);
    const b = g.s.range;
    b.tent = { ...t };
    b.coat = coat;
    b.hearth = id;
    g.range.pitch = null;
    g.range.pin = { type: "tent", id };
    return true;
  }
  function take(g) {
    if (!safe(g)) return false;
    const s = g.s.range;
    if (!s.tent) return false;
    s.tent = null;
    if (s.hearth === id) s.hearth = 0;
    if (g.range.pin?.type === "tent") g.range.pin = null;
    if (g.range.active?.type === "tent" || g.range.arrival?.type === "tent") g.direction(0, 0, true);
    g.range.pitch = null;
    return true;
  }
  return {
    id,
    styles,
    dyes,
    coats,
    tones,
    unlocked,
    valid,
    clear,
    plots,
    proposal,
    safe,
    here,
    spot,
    mouth,
    pitch,
    take,
    name,
    turn,
    bearing,
  };
})();
if (typeof module !== "undefined") module.exports = FrostCamping;
