"use strict";
// An impact is expressed in the victim's coordinate frame so the same
// strike can bend a guard, a plated commander and the knight differently.
// The simulation owns interrupts, distance and protection windows.
const FrostImpact = (() => {
  const dynamics = typeof module !== "undefined" ? require("./physics") : FrostPhysics;
  const threat = typeof module !== "undefined" ? require("./threat") : FrostThreat;
  const missiles = typeof module !== "undefined" ? require("./missiles") : FrostMissiles;
  const wildlife = typeof module !== "undefined" ? require("./wild") : FrostWild;
  const cap = (n, a, b) => Math.max(a, Math.min(b, n));
  const schools = ["steel", "fire", "ice", "storm"];
  const zones = [
    ["荆藤斧卫", "渡林咒师", "棘冠守门人", "苔甲猎王"],
    ["炉渣重卫", "熔火祭师", "熔心暴君", "铸链监工"],
    ["霜锋守卫", "寒星法师", "无冕的霜王", "霜卷执笔者"],
  ];
  const limit = (e) =>
    e.toughness ||
    (e.anchor
      ? 0
      : e.kind === 2
        ? 430
        : e.elite
          ? 162
          : e.creature
            ? wildlife.beasts[e.creature - 1].force
            : e.kind === 1
              ? 74
              : 94);
  const typeFor = (source, zone) =>
    source === "frost" || source === "iceEcho" || source === "frostGate" || source === "beastFrost"
      ? 2
      : source === "meteor" ||
          source === "afterburn" ||
          source === "starFire" ||
          source === "bombGate" ||
          source === "beastFire"
        ? 1
        : source === "chain" ||
            source === "discharge" ||
            ["spark", "splash", "gravity", "collapse", "starArc", "astral"].includes(source)
          ? 3
          : source === "spell" || source === "missile"
            ? [0, 1, 2, 2, 3, 3, 2][zone]
            : 0;
  // -1 and +1 are the two shoulder plates, 0 protects the core. Once
  // both side plates are gone the central clasp can no longer hold.
  // A breach and a critical on the same strike still tear off one piece.
  function fracture(e, hit) {
    const damage = e.dents || 0;
    if (damage >= 3 || hit.defender || e.anchor || e.shield || !(e.max > 0)) return null;
    const threshold = [0.764, 0.463, 0.219][damage];
    if (!hit.broken && !hit.lethal && (!(hit.heavy || hit.crit) || e.hp / e.max > threshold)) return null;
    const side = hit.side > 0 ? -1 : 1;
    const part = damage === 2 ? 0 : damage === 1 ? -e.firstBreak : side;
    if (!damage) e.firstBreak = part;
    e.dents = damage + 1;
    return part;
  }
  function armour(g, e) {
    const defender = e === g.h,
      boss = e.kind === 2;
    return e.deep != null
      ? e.deep === 4
        ? "bell"
        : e.deep === 0 || (e.deep >= 2 && e.dents >= 2)
          ? "scale"
          : e.deep === 1
            ? "wood"
            : "plate"
      : e.carapace
        ? e.kind === 1
          ? "crystal"
          : "plate"
        : e.creature
          ? ["wood", "plate", "crystal"][e.creature - 1]
          : defender
            ? "plate"
            : e.anchor
              ? "crystal"
              : boss && g.zone === 3
                ? "scale"
                : e.kind === 1
                  ? "cloth"
                  : g.zone === 0
                    ? "wood"
                    : g.zone === 2
                      ? "crystal"
                      : "plate";
  }
  function blow(
    g,
    e,
    origin,
    source,
    n,
    crit = false,
    school = 0,
    force = 1,
    stroke = -1,
    star = -1,
    pass = /** @type {{hand:number,last:boolean}|null} */ (null),
    temper = /** @type {{shock:boolean,power:number,pressure:number,material:string}|null} */ (null),
    pressure = 0,
    momentum = 1,
  ) {
    const defender = e === g.h;
    const combo = source === "blade" ? g.h.combo : stroke;
    const dx = e.x - origin.x,
      dz = e.z - origin.z;
    const direction =
      Math.abs(dx) + Math.abs(dz) < 0.01 ? (defender ? g.h.angle + Math.PI : g.h.angle) : Math.atan2(dx, dz);
    const boss = e.kind === 2;
    const lethal = e.hp <= 0;
    // Alternate shoulders on a cross cut or flurry. Early edges pull
    // across the body so their own recoil cannot push the target out
    // of the next edge. The last pass carries the full outward shove.
    const returning = pass && !pass.last;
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
    const muted =
      source.endsWith("Gate") ||
      source.startsWith("soul") ||
      source === "beastFire" ||
      source === "gravity" ||
      source === "splash" ||
      source === "starArc" ||
      source === "starFire" ||
      source === "echo" ||
      source === "astral" ||
      source === "toll" ||
      source === "sigil" ||
      source === "scorch";
    const weight =
      (returning ? 0.921 : special ? 1.18 : combo === 1 ? 0.75 : combo === 0 ? 0.68 : muted ? 0.32 : 0.73) +
      (crit ? 0.29 : 0);
    const strength = cap(weight * momentum * (lethal ? 1.12 : 1), 0.24, 1.64);
    let broken = false;
    const solid = force > 0 && !defender && !lethal && !e.shield && !e.anchor;
    const canPush = solid && !boss && !(e.deep >= 2);
    if (solid && !(e.breach > 0)) {
      const amount = weight * (special ? 53 : combo >= 0 ? 34 : 23) * force;
      e.strain = Math.min(limit(e), (e.strain || 0) + amount + (temper?.pressure || 0) + pressure);
      e.strainDelay = 1.25;
      if (e.strain >= limit(e)) {
        e.strain = 0;
        broken = true;
        e.breach = boss ? 1.66 : 1.25;
        if (!boss) {
          e.wind = null;
          e.cool = Math.max(e.cool, 0.7);
          e.stun = Math.max(0.51, e.stun);
          e.staggered = 0.51;
        }
        g.breaks++;
      }
    }
    const sign = pass ? -pass.hand : combo === 1 ? -1 : combo === 0 ? 1 : Math.cos(direction) > 0 ? 1 : -1;
    const hit = {
      point: /** @type {ReturnType<typeof dynamics.contact>|null} */ (null),
      x: e.x,
      z: e.z,
      angle: direction,
      side: Math.sin(direction - e.angle) * 0.88 + sign * (special ? 0.17 : 0.32),
      forward: Math.cos(direction - e.angle),
      yaw: sign,
      force: strength,
      star,
      school,
      source,
      combo,
      part: /** @type {null|number} */ (null),
      crit,
      n,
      lethal,
      broken,
      defender,
      fromX: origin.x,
      fromZ: origin.z,
      heavy: special || broken,
      boss,
      creature: e.creature || 0,
      shell: e.carapace ? e.kind + 1 : 0,
      deep: e.deep,
      incoming: defender && source === "claw" ? origin.striking : null,
      material: armour(g, e),
      temper,
    };
    if (!muted && force > 0 && source !== "direct") hit.part = fracture(e, hit);
    const edge = dynamics.respond(g, e, hit, muted);
    if (canPush && (!e.hunt || broken) && (broken || !(e.breach > 0) || pass?.last)) {
      const strength = broken ? 9.156 : special ? 5.131 : crit ? 2.863 : combo >= 0 ? 1.316 : 0.54;
      const speed = returning
        ? Math.min(1.32, strength)
        : (strength * momentum * cap(0.878 + edge.speed * 0.127, 0.887, 1.237)) / Math.sqrt(edge.mass);
      const theta = returning
        ? direction - pass.hand * 1.61
        : direction + (edge.push - direction) * (edge.drop ? 0.287 : 0.477);
      e.knockX = Math.sin(theta) * speed;
      e.knockZ = Math.cos(theta) * speed;
    }
    // A small tick cannot erase the longer motion of a recent heavy blow.
    if (
      lethal ||
      broken ||
      !e.reaction ||
      e.reaction.life <= 0.12 ||
      e.reaction.hit.force <= strength ||
      (pass && !e.reaction.hit.broken)
    ) {
      const span = broken ? 0.43 : special ? 0.316 : crit ? 0.258 : muted ? 0.143 : 0.213;
      e.reaction = { hit, life: span, span };
    }
    if (e.hunt && (e.stun > 0 || broken || lethal)) wildlife.interrupt(g, e);
    g.emit("contact", hit);
    return hit;
  }
  function decay(unit, dt) {
    dynamics.decay(unit, dt);
    if (unit.reaction) {
      unit.reaction.life -= dt;
      if (unit.reaction.life <= 0) unit.reaction = null;
    }
    if (unit.opening > 0) unit.opening = Math.max(0, unit.opening - dt);
    if (unit.turned && !unit.opening) unit.turned = false;
    if (unit.breach > 0) unit.breach = Math.max(0, unit.breach - dt);
    if (unit.strainDelay > 0) unit.strainDelay -= dt;
    else if (unit.strain) unit.strain = Math.max(0, unit.strain - dt * limit(unit) * 0.225);
    if (unit.staggered > 0) unit.staggered = Math.max(0, unit.staggered - dt);
  }
  function step(g, e, dt, integrated = false) {
    decay(e, dt);
    if (!integrated) dynamics.travel(g, e, dt);
    if (!e.wind) return false;
    if (e.stun > 0 || e.hp <= 0) {
      e.wind = null;
      e.cool = 0.42;
      return true;
    }
    if (!e.wind.ranged) return threat.advance(g, e, e.wind, dt);
    if ((e.wind.t -= dt) > 0) return true;
    const w = e.wind;
    e.wind = null;
    if (w.orb) missiles.loose(g, e, w);
    else {
      e.swing = 0.32;
      g.fire(e, w.angle, 5.5);
      e.cool = 1.933;
    }
    return true;
  }
  function prepare(g, e, enraged = false) {
    e.opening = 0;
    e.turned = false;
    e.arcCast = null;
    e.wind =
      e.kind === 2 && g.zone >= 0 && g.zone < 3 && !g.delve && !g.wreck && !g.siege
        ? threat.challenge(g, e, enraged)
        : e.kind !== 1
          ? threat.start(g, e)
          : e.squad
            ? missiles.channel(g, e)
            : { angle: e.angle, t: 0.401, max: 0.401, ranged: true, range: 7.5 };
    g.emit("readyStrike", e);
  }
  return { zones, schools, limit, typeFor, armour, blow, decay, step, prepare };
})();
if (typeof module !== "undefined") module.exports = FrostImpact;
