"use strict";
// A sprung harness sits inside the cuirass. A shoulder yoke takes the
// axial component of a falling blow. Flank straps, the breast bridge and
// spine carry lateral loads independently. Only a committed enemy edge
// has a contact normal. Never infer one from a spell or bare life loss.
const FrostLining = (() => {
  const { min, max, abs, cos, sin, sqrt, round, exp } = Math;
  const cost = [0, 8, 1, 0, 18];
  const zones = ["左肋", "右肋", "胸前", "肩领", "背脊"];
  const moves = ["横扫", "下劈", "突刺"];
  // Integers are the percentages taken off the remaining damage of a
  // centred strike at full travel. Recoil is a separate impulse response.
  const patterns = [
    { name: "原装", rates: [0, 0, 0], stroke: 0, seconds: 0, note: "保留原甲，直接承受穿过防守的冲击。" },
    {
      name: "束肋带",
      rates: [37, 9, 14],
      stroke: 0.36,
      seconds: 2.6,
      note: "交叠皮钢带收住横扫，左右两肋各自回弹。",
    },
    {
      name: "承锤领",
      rates: [14, 42, 6],
      stroke: 0.52,
      seconds: 3.2,
      note: "加厚肩领托住盔底，分散自上而下的重击。",
    },
    {
      name: "叠鳞片",
      rates: [12, 8, 39],
      stroke: 0.28,
      seconds: 2.1,
      note: "胸骨前层层垫片将直刺的力道分给两肩。",
    },
    {
      name: "弓簧架",
      rates: [18, 19, 16],
      stroke: 0.72,
      seconds: 1.4,
      note: "薄簧回弹快，抵住推力，适合接连受击。",
    },
  ];
  const valid = (id) => Number.isInteger(id) && id >= 0 && id < patterns.length;
  const worn = (g) => g.s?.equip?.[1]?.imprint?.lining ?? 0;
  const state = () => ({
    stroke: zones.map(() => 0),
    last: /** @type {null|ReturnType<typeof load>} */ (null),
    age: 0,
  });
  // normal points from the blade towards the body. A sword coming in
  // head-on has normal = facing + pi. A glancing descent loads the
  // relevant side rather than the entire collar.
  function locate(strike, facing) {
    const bearing = strike.normal - facing;
    const front = -cos(bearing),
      side = -sin(bearing);
    const down = strike.id === 1 ? min(1, max(0, strike.landing?.down ?? 1)) : 0;
    if (down >= 0.55) return 3;
    if (abs(side) > 0.603) return side > 0 ? 0 : 1;
    return front >= 0 ? 2 : 4;
  }
  const clamp = (n) => min(1, max(0, n));
  // Independent of the renderer and camera. Plates have limited stroke.
  // Heavy heads bottom them out sooner. Rear coverage comes from straps.
  function load(id, attack, zone, angle, mass, compression, damage) {
    const p = patterns[id];
    const capacity = (1 - 0.81 * clamp(compression)) / sqrt(max(1, mass));
    const strength = clamp(angle) * (zone === 4 ? 0.56 : 1) * capacity;
    const rate = p.rates[attack] * strength;
    const travel = (0.37 + p.rates[attack] * 0.013) * strength * p.stroke;
    const saved = min(damage - 1, round(damage * rate * 0.01));
    const press = clamp(compression + (0.49 + 0.29 * angle) * mass * (attack === 1 ? 1.1 : 1));
    return { id, attack, zone, rate, saved, travel, press, left: damage - saved };
  }
  function engage(g, origin, source, manual, passive, damage) {
    const id = worn(g);
    const edge = origin?.striking;
    if (
      !id ||
      !valid(id) ||
      source !== "claw" ||
      manual !== 1 ||
      passive ||
      !edge ||
      edge.bite ||
      edge.board ||
      !Number.isFinite(edge.normal) ||
      !Number.isFinite(edge.angle) ||
      !moves[edge.id]
    )
      return damage;
    const pad = (g.h.padding ??= state());
    const zone = locate(edge, g.h.angle);
    const axis = edge.angle + (edge.id === 0 ? 1.068 : 0);
    const depth = edge.id === 1 ? clamp(edge.landing?.down ?? 1) : abs(cos(axis - edge.normal));
    const angle = 0.62 + depth * 0.38;
    const hit = load(id, edge.id, zone, angle, edge.load ?? 1, pad.stroke[zone], damage);
    pad.stroke[zone] = hit.press;
    pad.last = hit;
    pad.age = 0;
    edge.padding = hit;
    g.tally.cushioned += hit.saved;
    g.emit("padding", hit);
    return hit.left;
  }
  function tick(h, dt) {
    const pad = h.padding;
    if (!pad?.last) return;
    pad.age += dt;
    const step = dt / patterns[pad.last.id].seconds;
    let live = false;
    for (let k = 0; k < zones.length; k++) {
      pad.stroke[k] = max(0, pad.stroke[k] - step);
      live ||= pad.stroke[k] > 0;
    }
    if (!live && pad.age >= 2.3) h.padding = null;
  }
  const flex = (pad, k) => {
    if (!pad) return 0;
    // Very short elastic overshoot, then a slower return under the straps.
    const shock = pad.last?.zone === k ? 0.18 * exp(-13 * pad.age) * sin(54 * pad.age) : 0;
    return clamp(pad.stroke[k] + shock);
  };
  // Workbench compression test. Strike twice at the same normal after
  // mitigation and before wards, with no effect on the active world.
  const delay = 0.55;
  function proof(id, attack) {
    const zone = [0, 3, 2][attack];
    const first = load(id, attack, zone, 1, 1, 0, 30);
    const next = max(0, first.press - delay / (patterns[id].seconds || 1));
    return [first, load(id, attack, zone, 1, 1, next, 30)];
  }
  function sample(hits, t) {
    const pad = state();
    if (t < 0 || !hits[0].id) return pad;
    const i = t >= delay ? 1 : 0;
    const hit = hits[i];
    pad.last = hit;
    pad.stroke[hit.zone] = hit.press;
    tick({ padding: pad }, t - delay * i);
    return pad;
  }
  const label = (hit) => patterns[hit.id].name + " · " + zones[hit.zone] + " 缓冲 " + hit.saved;
  return {
    delay,
    proof,
    sample,
    cost,
    moves,
    zones,
    patterns,
    valid,
    worn,
    state,
    locate,
    load,
    engage,
    tick,
    flex,
    label,
  };
})();
if (typeof module !== "undefined") module.exports = FrostLining;
