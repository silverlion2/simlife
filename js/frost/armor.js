"use strict";
// Three local fastenings per foe, indexed by the same lateral sign as
// the rig. Damage to a fastening is distinct from the whole body's poise.
const FrostArmor = (() => {
  const { sin, cos, atan2, min, max, abs, round } = Math;
  const standard = (zone, kind) =>
    kind === 2 && zone === 3
      ? "scale"
      : kind === 1
        ? "cloth"
        : zone === 0
          ? "wood"
          : zone === 2
            ? "crystal"
            : "plate";
  // Local wear per hit, and physical bonus on a previously exposed spot.
  // Ordered as the seven equipped grips. Staves deal spell damage.
  const forms = [
    [22, 11],
    [31, 8],
    [39, 5],
    [17, 13],
    [0, 0],
    [19, 15],
    [16, 16],
  ];
  const fatigue = {
    wood: 1.179,
    cloth: 1.162,
    crystal: 1.113,
    leather: 1.091,
    plate: 1,
    scale: 0.872,
    bronze: 0.912,
    bone: 1.086,
    bell: 0.78,
  };
  const direct = (source) =>
    source === "blade" ||
    source === "arrow" ||
    source === "cross" ||
    source === "flurry" ||
    source === "art" ||
    source === "salvo" ||
    source === "riposte";
  const slot = (side) => (abs(side) < 0.204 ? 0 : side > 0 ? -1 : 1);
  const gone = (e, part) =>
    e.dents >= 3 || (part !== 0 && (e.dents >= 2 || (e.dents === 1 && e.firstBreak === part)));
  const left = (e, part) => (gone(e, part) ? 0 : 100 - (e.fasteners?.[part + 1] ?? 0));
  const bonus = (arm, expose = 0) =>
    forms[arm]?.[1] ? forms[arm][1] + min(5, Math.floor(max(0, expose) / 5)) : 0;
  // Use the impact-time bearing. The target may continue turning by
  // the end of a low-frequency tick. An arrow uses its actual offset.
  function frame(g, e, origin, source, stroke, pass, star) {
    const defender = e === g.h;
    const combo = source === "blade" ? g.h.combo : stroke;
    const dx = e.x - origin.x,
      dz = e.z - origin.z;
    const entry = origin.entry;
    const direction =
      entry?.yaw ?? (abs(dx) + abs(dz) < 0.01 ? (defender ? g.h.angle + Math.PI : g.h.angle) : atan2(dx, dz));
    const heavyEdge = defender && source === "claw" && origin.striking?.load > 1;
    const special = pass
      ? !!pass.last
      : heavyEdge ||
        star >= 0 ||
        source === "art" ||
        source === "riposte" ||
        source === "salvo" ||
        source === "collapse" ||
        source === "meteor" ||
        source === "broadside" ||
        source === "beastClaw" ||
        combo === 2;
    const sign = pass ? -pass.hand : combo === 1 ? -1 : combo === 0 ? 1 : cos(direction) > 0 ? 1 : -1;
    const angle = origin.facingAtHit ?? e.angle;
    const arrow = source === "arrow" || source === "salvo";
    const side =
      arrow && origin.arrowSide != null
        ? origin.arrowSide
        : sin(direction - angle) * 0.88 + sign * (special ? 0.17 : 0.32);
    const part = slot(side);
    const arm = defender || !direct(source) ? -1 : arrow ? 3 : g.s?.equip?.[0]?.imprint?.skin || 0;
    return {
      defender,
      combo,
      direction,
      facing: angle,
      special,
      sign,
      side,
      entry,
      forward: cos(direction - angle),
      arm,
      part,
    };
  }
  function opening(e, c, expose) {
    if (c.arm < 0 || e.shield || e.anchor || !gone(e, c.part)) return 0;
    return bonus(c.arm, expose);
  }
  function strain(e, c, force, material, crit, leverage = 0, cutting = 1) {
    if (
      c.arm < 0 ||
      e.anchor ||
      e.shield ||
      !(e.max > 0) ||
      !forms[c.arm]?.[0] ||
      !(force > 0) ||
      gone(e, c.part)
    )
      return null;
    const strength =
      (c.special ? 1.34 : 1) *
      (crit ? 1.278 : 1) *
      (e.kind === 2 || e.deep >= 2 ? 0.746 : e.elite ? 0.892 : 1);
    const load = 0.713 + min(2.537, force) * 0.287;
    const n = min(
      84,
      max(
        1,
        round(forms[c.arm][0] * cutting * load * strength * (fatigue[material] ?? 1) * (1 + leverage * 0.01)),
      ),
    );
    const cells = (e.fasteners ??= [0, 0, 0]);
    // Both shoulders keep the central lock closed. A central blow
    // shares the load between the remaining braces until it opens.
    const shared = !c.part && !(e.dents >= 2);
    const d = shared
      ? e.dents === 1
        ? -e.firstBreak
        : cells[0] === cells[2]
          ? -c.sign
          : cells[0] > cells[2]
            ? -1
            : 1
      : c.part;
    const part = d < 0 ? -1 : d > 0 ? 1 : 0;
    const index = part + 1;
    const split = shared && !e.dents;
    const count = split ? Math.ceil(n / 2) : n;
    if (split) cells[2 - index] = min(99, cells[2 - index] + n - count);
    const wear = min(100 - cells[index], count);
    cells[index] += wear;
    return { part, wear, split, broken: cells[index] >= 100 };
  }
  function facing(previous, e, fraction) {
    if (!previous || previous.angle == null) return e.angle;
    const a = e.angle - previous.angle;
    return previous.angle + atan2(sin(a), cos(a)) * max(0, min(1, fraction));
  }
  const order = (e, m) => (m && cos(e.angle) * m[0] - sin(e.angle) * m[2] < 0 ? [1, 0, -1] : [-1, 0, 1]);
  return { standard, forms, slot, gone, left, bonus, frame, opening, strain, facing, order };
})();
if (typeof module !== "undefined") module.exports = FrostArmor;
